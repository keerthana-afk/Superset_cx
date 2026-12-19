import fs from "fs";
import path from "path";
import crypto from "crypto";
import models from "../../models";
import { etlConfig } from "../config";
import { configFromModel, createConnector } from "../connectors";
import { assertAllowedFolder, csvOptions, CsvOptions, listCsvFiles, readCsv } from "../connectors/csv";
import { assertIdentifier, normalizeName } from "../connectors/sql-common";
import { ColumnInfo, LoadStrategy, Loader, TableRef } from "../types";
import { formatDate } from "../util/dates";
import { buildPlan, createRowMapper, normalizeRules, proposedTargetColumns } from "./mapping";
import { LegacyConfig, writeDataMovementLog } from "./legacy";
import { BatchWriter, closeIterator, coerceOptionsFor } from "./runner";
import { CancelledError, describeError, finishRun, RunContext, RunOptions, RunSummary } from "./run-context";

export const CSV_STRATEGIES: LoadStrategy[] = ["append", "upsert", "full_refresh"];

export const fileHash = (file: string) =>
  new Promise<string>((resolve, reject) => {
    const h = crypto.createHash("sha256");
    fs.createReadStream(file)
      .on("data", (c) => h.update(c))
      .on("error", reject)
      .on("end", () => resolve(h.digest("hex")));
  });

// Python AACC.py: table name = file name without "_YYYYMMDD.csv".
export const tableFromFileName = (fileName: string, pattern?: string | null): string => {
  const base = path.basename(fileName).replace(/\.[^.]+$/, "");
  if (pattern) {
    const m = new RegExp(pattern).exec(base);
    if (m) return (m[1] ?? m[0]).trim();
  }
  return base.replace(/_\d{8}$/, "");
};

export const csvFolders = (opts: CsvOptions) => {
  const folder = assertAllowedFolder(opts.folderPath, "CSV folder");
  const processed = opts.processedPath ? assertAllowedFolder(opts.processedPath, "Processed folder") : path.join(folder, "processed");
  const failed = opts.failedPath ? assertAllowedFolder(opts.failedPath, "Failed folder") : path.join(folder, "failed");
  return { folder, processed, failed };
};

export const moveFile = async (file: string, folder: string): Promise<string> => {
  await fs.promises.mkdir(folder, { recursive: true });
  let dest = path.join(folder, path.basename(file));
  if (fs.existsSync(dest)) {
    const ext = path.extname(file);
    dest = path.join(folder, `${path.basename(file, ext)}_${formatDate(new Date(), "yyyyMMddHHmmss")}${ext}`);
  }
  try {
    await fs.promises.rename(file, dest);
  } catch (e: any) {
    if (e?.code !== "EXDEV") throw e;
    await fs.promises.copyFile(file, dest);
    await fs.promises.unlink(file);
  }
  return dest;
};

export const csvJobOptions = (conn: any, job: any): CsvOptions => {
  const sc = job.source_config || {};
  const overrides: Record<string, any> = {};
  for (const k of ["folderPath", "processedPath", "failedPath", "filePattern", "delimiter", "encoding", "hasHeader", "trim", "stableSeconds"]) {
    if (sc[k] !== undefined && sc[k] !== null && sc[k] !== "") overrides[k] = sc[k];
  }
  return csvOptions({ ...(conn ? configFromModel(conn).options : {}), ...overrides });
};

export const runCsvJob = async (ctx: RunContext, job: any, opts: RunOptions): Promise<RunSummary> => {
  const log = ctx.log;
  const sc = job.source_config || {};
  const tc = job.target_config || {};
  const stc = job.strategy_config || {};
  const legacy: LegacyConfig = job.legacy_tracking || {};
  const strategy = (job.load_strategy || "append") as LoadStrategy;
  if (!CSV_STRATEGIES.includes(strategy)) throw new Error(`Load strategy '${strategy}' is not available for CSV jobs (use ${CSV_STRATEGIES.join(", ")})`);

  const srcConn: any = job.source_connection_id ? await models.etl_connection.findByPk(job.source_connection_id) : null;
  const tgtConn: any = job.target_connection_id ? await models.etl_connection.findByPk(job.target_connection_id) : null;
  if (!tgtConn) throw new Error("Target connection is not configured");
  const opts2 = csvJobOptions(srcConn, job);
  const dirs = csvFolders(opts2);

  const stableMs = Math.max(0, opts2.stableSeconds) * 1000;
  const all = await listCsvFiles(opts2);
  const ready = all.filter((f) => Date.now() - f.modifiedAt.getTime() >= stableMs);
  if (all.length !== ready.length) log.info(`${all.length - ready.length} file(s) still being written — left for the next run`);

  if (!ready.length) {
    // Do not flood the history with empty polls from the scheduler.
    if (opts.trigger === "schedule") {
      await ctx.log.close();
      await models.etl_run_log.destroy({ where: { run_id: ctx.runId } });
      await ctx.run.destroy();
      await job.update({ next_run_at: (await import("../scheduler/cron")).nextRunFor(job) }).catch(() => undefined);
      return { runId: null, status: "skipped", message: "No new files", error: null, extracted: 0, inserted: 0, updated: 0, deleted: 0, failed: 0 };
    }
    log.info(`No matching files in ${dirs.folder} (${opts2.filePattern})`);
    return finishRun(ctx, "skipped", "No new files", null);
  }

  const target = createConnector(configFromModel(tgtConn));
  if (!target.openLoader) throw new Error(`A ${tgtConn.type} connection cannot be used as a target`);
  const loader = await target.openLoader();
  const rules = normalizeRules(job.mappings);
  const required: string[] = Array.isArray(sc.requiredColumns) ? sc.requiredColumns : String(sc.requiredColumns || "").split(",").map((s) => s.trim()).filter(Boolean);
  const maxFiles = Number(sc.maxFilesPerRun) || 0;
  let ok = 0;
  let bad = 0;
  const now = new Date();

  try {
    for (const f of maxFiles > 0 ? ready.slice(0, maxFiles) : ready) {
      await ctx.checkpoint();
      const fileStart = new Date();
      const before = { ...ctx.counts };
      const hash = await fileHash(f.fullPath);
      const dup: any = await models.etl_processed_file.findOne({ where: { job_id: job.id, file_hash: hash, status: "processed" } });
      if (dup) {
        const moved = await moveFile(f.fullPath, dirs.processed);
        log.warn(`${f.name}: identical content was already loaded (${dup.file_name}) — not loaded again, moved to ${moved}`);
        await models.etl_processed_file.create({ job_id: job.id, run_id: ctx.runId, file_name: f.name, file_hash: hash, file_size: f.size, status: "duplicate", rows_loaded: 0, moved_to: moved, processed_at: new Date() });
        continue;
      }

      let inTx = false;
      let it: AsyncIterator<any> | null = null;
      let table = "";
      try {
        table = tc.tableFromFileName ? `${tc.tablePrefix || ""}${tableFromFileName(f.name, tc.fileNamePattern)}` : String(tc.table || "");
        if (!table) throw new Error("Target table is not configured");
        const ref: TableRef = { schema: tc.schema ? assertIdentifier(String(tc.schema), "schema") : null, table: assertIdentifier(table, "table name") };
        log.info(`${f.name}: loading into ${loader.qualified(ref)}`);

        const reader = readCsv(f.fullPath, opts2, Math.max(1, Number(sc.batchSize) || etlConfig.defaultBatchSize));
        it = reader.batches[Symbol.asyncIterator]();
        const first = await it!.next();
        const firstRows = first.done ? [] : first.value;
        const srcCols = reader.columns();
        if (!srcCols.length) throw new Error("File is empty or has no header");
        const header = new Set(srcCols.map((c) => normalizeName(c.name)));
        const missing = required.filter((r) => !header.has(normalizeName(r)));
        if (missing.length) throw new Error(`Missing required columns: ${missing.join(", ")}`);

        let tgtCols = await loader.getColumns(ref);
        if (!tgtCols.length && loader.dialect !== "mongodb") {
          if (!tc.createIfMissing) throw new Error(`Target table ${loader.qualified(ref)} does not exist`);
          await loader.createTable(ref, proposedTargetColumns(rules, srcCols));
          log.info(`Created table ${loader.qualified(ref)}`);
          tgtCols = await loader.getColumns(ref);
        }
        const plan = buildPlan(rules, srcCols, tgtCols, loader.dialect);
        plan.warnings.forEach((w) => log.warn(`${f.name}: ${w}`));
        if (!plan.columns.length) throw new Error("No column mapping to load");

        let keyCols: ColumnInfo[] = [];
        if (strategy === "upsert") {
          const names: string[] = Array.isArray(stc.keyColumns) ? stc.keyColumns : String(stc.keyColumns || "").split(",").map((s) => s.trim()).filter(Boolean);
          keyCols = names.map((n) => {
            const pc = plan.columns.find((p) => normalizeName(p.target.name) === normalizeName(n));
            if (!pc) throw new Error(`Key column '${n}' is not part of the mapping`);
            return pc.target;
          });
          if (!keyCols.length) throw new Error("Upsert needs at least one key column");
        }

        await loader.begin();
        inTx = true;
        if (strategy === "full_refresh") {
          if (!firstRows.length && stc.emptyResultProtection !== false) log.warn(`${f.name}: file has no rows — existing data kept`);
          else ctx.counts.deleted += await loader.deleteAll(ref);
        }
        const mapper = createRowMapper(plan, coerceOptionsFor(tc), now);
        // Python loader dropped duplicate lines inside a file; on by default for CSV.
        const writer = new BatchWriter(ctx, loader, ref, plan, mapper, strategy, keyCols, stc.dedupeRows !== false, null);
        if (firstRows.length) await writer.write(firstRows);
        while (true) {
          const n = await it.next();
          if (n.done) break;
          await writer.write(n.value);
        }
        await loader.commit();
        inTx = false;

        const rows = ctx.counts.inserted - before.inserted + (ctx.counts.updated - before.updated);
        const moved = await moveFile(f.fullPath, dirs.processed);
        await models.etl_processed_file.create({ job_id: job.id, run_id: ctx.runId, file_name: f.name, file_hash: hash, file_size: f.size, status: "processed", rows_loaded: rows, moved_to: moved, processed_at: new Date() });
        log.info(`${f.name}: ${rows} rows loaded, moved to ${moved}`);
        await csvDataMovement(loader, legacy, f.name, table, fileStart, "Success", null, rows, ctx);
        ok++;
      } catch (e: any) {
        if (it) await closeIterator(it);
        if (inTx) await loader.rollback();
        if (e instanceof CancelledError) throw e;
        const err = describeError(e);
        // rows from the failed file were rolled back
        ctx.counts.inserted = before.inserted;
        ctx.counts.updated = before.updated;
        ctx.counts.deleted = before.deleted;
        ctx.counts.failed += ctx.counts.extracted - before.extracted;
        let moved: string | null = null;
        try {
          moved = await moveFile(f.fullPath, dirs.failed);
        } catch (m: any) {
          log.error(`${f.name}: could not move to the failed folder: ${describeError(m)}`);
        }
        log.error(`${f.name}: ${err}${moved ? ` — moved to ${moved}` : ""}`);
        await models.etl_processed_file.create({ job_id: job.id, run_id: ctx.runId, file_name: f.name, file_hash: hash, file_size: f.size, status: "failed", rows_loaded: 0, error_message: err.slice(0, 4000), moved_to: moved, processed_at: new Date() });
        await csvDataMovement(loader, legacy, f.name, table, fileStart, "Error", err, 0, ctx);
        bad++;
      }
    }
  } catch (e: any) {
    const cancelled = e instanceof CancelledError;
    log.error(describeError(e));
    return finishRun(ctx, cancelled ? "cancelled" : "failed", cancelled ? "Cancelled by user" : "Run failed", describeError(e));
  } finally {
    await loader.release().catch(() => undefined);
    await target.close().catch(() => undefined);
  }

  const msg = `${ok} file(s) loaded, ${bad} failed — ${ctx.counts.inserted} rows inserted`;
  log.info(msg);
  const status = bad === 0 ? "success" : ok === 0 ? "failed" : "partial";
  return finishRun(ctx, status, msg, bad ? `${bad} file(s) failed — see the run log` : null);
};

const csvDataMovement = async (loader: Loader, legacy: LegacyConfig, file: string, table: string, start: Date, status: string, remarks: string | null, rows: number | null, ctx: RunContext) => {
  if (!legacy.enabled || !legacy.writeDataMovementLog) return;
  try {
    await writeDataMovementLog(loader, legacy, { source: file, destination: table, start, end: new Date(), status, remarks, jobId: legacy.dataMovementJobId || ctx.job.name, rows });
  } catch (e) {
    ctx.log.warn(`DataMovementLog not written: ${describeError(e)}`);
  }
};
