import models from "../../models";
import { etlConfig } from "../config";
import { connectorFromModel } from "../connectors";
import { assertIdentifier, normalizeName, CoerceOptions } from "../connectors/sql-common";
import { ColumnInfo, Connector, LoadStrategy, Loader, LOAD_STRATEGIES, Row, TableRef, TemplateVars, Window } from "../types";
import { parseDate, startOfDay, isValidDate, formatDate } from "../util/dates";
import { nextRunFor } from "../scheduler/cron";
import { renderPlain, renderSql } from "./template";
import { computeWindow, templateVars } from "./window";
import { buildPlan, columnsFromRows, createRowMapper, MappingPlan, normalizeRules, proposedTargetColumns, RowMapper } from "./mapping";
import { checkPostgresMssqlPlan, comparePostgresNumbers, createPostgresMssqlRowMapper, proposedMssqlColumns } from "./postgres-mssql";
import { LegacyConfig, legacyFailure, legacySuccess, readLegacyLastMoved, writeDataMovementLog } from "./legacy";
import { RunLogger } from "./run-logger";
import { beginRun, CancelledError, describeError, finishRun, RunContext, RunOptions, RunSummary } from "./run-context";

export const WINDOW_DELETE_STRATEGIES: LoadStrategy[] = ["current_day_replace", "previous_day_replace", "catch_up"];

export const coerceOptionsFor = (tc: Record<string, any>): CoerceOptions => ({
  textDateFormat: tc.textDateFormat || "MM/dd/yyyy HH:mm:ss",
  nullToEmptyForText: tc.nullToEmptyForText === true,
  truncateText: tc.truncateText !== false,
});

export const targetRef = (tc: Record<string, any>): TableRef => {
  if (!tc.table) throw new Error("Target table is not configured");
  return {
    schema: tc.schema ? assertIdentifier(String(tc.schema).trim(), "schema") : null,
    table: assertIdentifier(String(tc.table).trim(), "table name"),
  };
};

const findColumn = (cols: ColumnInfo[], name: string | null | undefined) =>
  name ? cols.find((c) => c.name === name) || cols.find((c) => normalizeName(c.name) === normalizeName(name)) || null : null;

// Writes mapped batches; shared by query jobs and CSV jobs.
export class BatchWriter {
  private seen: Set<string> | null;
  public maxValue: any = null;

  constructor(
    private ctx: RunContext,
    private loader: Loader,
    private ref: TableRef,
    private plan: MappingPlan,
    private mapper: RowMapper,
    private strategy: LoadStrategy,
    private keyCols: ColumnInfo[],
    dedupe: boolean,
    private incrementalColumn: string | null,
    private compareWatermark = compare,
  ) {
    this.seen = dedupe ? new Set() : null;
  }

  async write(rows: Row[]) {
    await this.ctx.checkpoint();
    const c = this.ctx.counts;
    c.extracted += rows.length;
    if (this.incrementalColumn) {
      for (const r of rows) {
        const v = r[this.incrementalColumn] ?? findValue(r, this.incrementalColumn);
        if (v === null || v === undefined || v === "") continue;
        if (this.maxValue === null || this.compareWatermark(v, this.maxValue) > 0) this.maxValue = v;
      }
    }
    let mapped = rows.map((r) => this.mapper.map(r));
    if (this.seen) {
      const before = mapped.length;
      mapped = mapped.filter((m) => {
        const k = JSON.stringify(m);
        if (this.seen!.has(k)) return false;
        this.seen!.add(k);
        return true;
      });
      if (before !== mapped.length) this.ctx.log.debug(`${before - mapped.length} duplicate rows dropped`);
    }
    if (!mapped.length) return;
    const targets = this.plan.columns.map((pc) => pc.target);
    if (this.strategy === "upsert") {
      const idx = this.keyCols.map((k) => targets.findIndex((t) => t.name === k.name));
      // last row wins inside a batch
      const byKey = new Map<string, any[]>();
      for (const m of mapped) byKey.set(JSON.stringify(idx.map((i) => m[i])), m);
      mapped = Array.from(byKey.values());
      const keyRows = mapped.map((m) => {
        const o: Row = {};
        this.keyCols.forEach((k, j) => (o[k.name] = m[idx[j]]));
        return o;
      });
      const removed = await this.loader.deleteByKeys(this.ref, this.keyCols, keyRows);
      const updated = Math.min(removed, mapped.length);
      c.updated += updated;
      await this.insert(targets, mapped);
      c.inserted += mapped.length - updated;
      return;
    }
    await this.insert(targets, mapped);
    c.inserted += mapped.length;
  }

  private async insert(targets: ColumnInfo[], mapped: any[][]) {
    try {
      await this.loader.insertBatch(this.ref, targets, mapped);
    } catch (e) {
      this.ctx.counts.failed += mapped.length;
      throw e;
    }
  }
}

// Ends a source stream early (on error) so the driver cancels the query and frees its connection.
export const closeIterator = async (it: AsyncIterator<any>) => {
  try {
    await it.return?.(undefined);
  } catch {
    /* already closed */
  }
};

const findValue = (row: Row, column: string) => {
  const key = Object.keys(row).find((k) => normalizeName(k) === normalizeName(column));
  return key ? row[key] : null;
};

function compare(a: any, b: any) {
  if (isValidDate(a) || isValidDate(b)) {
    const x = parseDate(a)?.getTime() ?? 0;
    const y = parseDate(b)?.getTime() ?? 0;
    return x - y;
  }
  if (typeof a === "number" && typeof b === "number") return a - b;
  const na = Number(a);
  const nb = Number(b);
  if (Number.isFinite(na) && Number.isFinite(nb) && String(a).trim() !== "" && String(b).trim() !== "") return na - nb;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

const serializeValue = (v: any) => (v === null || v === undefined ? null : isValidDate(v) ? v.toISOString() : String(v));

// Watermark values come back as text; ISO dates are turned into Date objects for the query.
const restoreValue = (v: any) => {
  if (v === null || v === undefined || v === "") return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(String(v))) return new Date(String(v));
  return v;
};

// A procedure parameter: "{{window_start}}" keeps the typed value, other text is rendered.
const paramValue = (value: any, vars: TemplateVars) => {
  if (typeof value !== "string") return value;
  const whole = /^\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}$/.exec(value.trim());
  if (whole) return vars[whole[1]] ?? null;
  return value.includes("{{") ? renderPlain(value, vars) : value;
};

const loadConnections = async (job: any) => {
  const src: any = job.source_connection_id ? await models.etl_connection.findByPk(job.source_connection_id) : null;
  const tgt: any = job.target_connection_id ? await models.etl_connection.findByPk(job.target_connection_id) : null;
  if (job.source_connection_id && !src) throw new Error(`Source connection #${job.source_connection_id} no longer exists`);
  if (!tgt) throw new Error("Target connection is not configured or no longer exists");
  return { src, tgt };
};

export const saveWatermark = async (jobId: number, values: Record<string, any>) => {
  const existing: any = await models.etl_watermark.findOne({ where: { job_id: jobId } });
  if (existing) await existing.update(values);
  else await models.etl_watermark.create({ job_id: jobId, ...values });
};

interface QueryJobState {
  window: Window;
  now: Date;
  runTime: Date;
  vars: TemplateVars;
}

const runQueryJob = async (ctx: RunContext, job: any, opts: RunOptions): Promise<RunSummary> => {
  const log = ctx.log;
  const sc = job.source_config || {};
  const tc = job.target_config || {};
  const stc = job.strategy_config || {};
  const legacy: LegacyConfig = job.legacy_tracking || {};
  const strategy = job.load_strategy as LoadStrategy;
  if (!LOAD_STRATEGIES.includes(strategy)) throw new Error(`Unknown load strategy '${strategy}'`);

  const { src, tgt } = await loadConnections(job);
  let source: Connector | null = null;
  const target = connectorFromModel(tgt);
  let loader: Loader | null = null;
  let inTx = false;
  let committed = false;
  let state: QueryJobState | null = null;
  const ref = strategy === "stored_procedure" && !tc.table ? null : targetRef(tc);

  try {
    if (!target.openLoader) throw new Error(`A ${tgt.type} connection cannot be used as a target`);
    if (strategy !== "stored_procedure") {
      if (!src) throw new Error("Source connection is not configured");
      source = connectorFromModel(src);
    }
    loader = await target.openLoader();

    const runTime = new Date();
    let now = runTime;
    if (sc.clock === "source" && source?.now) now = await source.now();
    else if (sc.clock === "target" && target.now) now = await target.now();
    if (now !== runTime) log.info(`Clock: ${sc.clock} time ${formatDate(now, "yyyy-MM-dd HH:mm:ss")}`);

    const wm: any = await models.etl_watermark.findOne({ where: { job_id: job.id } });
    let lastMoved: Date | null = wm?.last_moved_date ? parseDate(wm.last_moved_date) : null;
    if (legacy.enabled && legacy.readWatermark && legacy.jobTableName) {
      const l = await readLegacyLastMoved(loader, legacy);
      log.info(`JobTableData '${legacy.jobTableName}' LastMovedDate: ${l ? formatDate(l, "yyyy-MM-dd HH:mm:ss") : "none"}`);
      if (l) lastMoved = l;
    }

    const window = computeWindow({ strategy, cfg: stc, now, lastMovedDate: lastMoved, override: opts.override || null });
    await ctx.run.update({ window_start: window.start, window_end: window.end });
    if (window.skip) {
      log.info(window.skip);
      return finishRun(ctx, "skipped", window.skip, null);
    }
    if (window.start) {
      log.info(`Window ${formatDate(window.start, "yyyy-MM-dd HH:mm:ss")} → ${formatDate(window.end!, "yyyy-MM-dd HH:mm:ss")} (end exclusive)`);
    }
    const vars = templateVars(window, now, { lastValue: restoreValue(wm?.last_value), lastMovedDate: lastMoved, runId: ctx.runId });
    state = { window, now, runTime, vars };

    let maxValue: any = null;
    if (strategy === "stored_procedure") {
      await runProcedures(ctx, loader, stc, vars);
      inTx = false;
    } else {
      const r = await runLoad(ctx, source!, loader, ref!, job, window, vars, now, (v) => (inTx = v));
      maxValue = r.maxValue;
    }

    // Tracking writes happen before commit so the data and the watermark stay in step.
    const nextRun = nextRunFor(job);
    if (inTx) await ctx.checkpoint();
    if (legacy.enabled) await legacySuccess(loader, legacy, { now, runTime, nextRun, rows: ctx.counts.inserted, window }, log);
    if (inTx) {
      await ctx.checkpoint(true);
      await loader.commit();
      inTx = false;
      committed = true;
      log.info("Transaction committed");
    }

    const wmValues: Record<string, any> = {
      scheduling_date: startOfDay(runTime),
      last_run_date: runTime,
      next_run_date: nextRun,
      rows_copied: ctx.counts.inserted,
    };
    if (window.lastDay) wmValues.last_moved_date = window.lastDay;
    if (strategy === "current_day_replace") wmValues.last_moved_date = now;
    if (maxValue !== null) wmValues.last_value = serializeValue(maxValue);
    await saveWatermark(job.id, wmValues);

    const c = ctx.counts;
    const msg = `${c.extracted} extracted, ${c.inserted} inserted, ${c.updated} updated, ${c.deleted} deleted${log.warnings ? `, ${log.warnings} warnings` : ""}`;
    log.info(`Completed: ${msg}`);
    await dataMovement(loader, legacy, job, src, ctx, "Success", null);
    return finishRun(ctx, "success", msg, null);
  } catch (e: any) {
    const cancelled = e instanceof CancelledError;
    const err = describeError(e);
    if (committed) {
      log.error(`Target data committed, but run tracking failed: ${err}`);
      return finishRun(ctx, "partial", "Target data committed; tracking needs attention", err);
    }
    if (loader && inTx) {
      await loader.rollback();
      log.warn("Transaction rolled back — the target is unchanged");
    }
    log.error(err);
    if (loader && legacy.enabled) {
      await legacyFailure(loader, legacy, state?.runTime || new Date(), log).catch((x: any) => log.warn(`JobTableData failure update: ${describeError(x)}`));
    }
    if (loader) await dataMovement(loader, legacy, job, src, ctx, cancelled ? "Cancelled" : "Error", err);
    // nothing was committed
    ctx.counts.inserted = 0;
    ctx.counts.updated = 0;
    ctx.counts.deleted = 0;
    return finishRun(ctx, cancelled ? "cancelled" : "failed", cancelled ? "Cancelled by user" : "Run failed", err);
  } finally {
    if (loader) await loader.release().catch(() => undefined);
    if (source) await source.close().catch(() => undefined);
    await target.close().catch(() => undefined);
  }
};

const dataMovement = async (loader: Loader, legacy: LegacyConfig, job: any, src: any, ctx: RunContext, status: string, remarks: string | null) => {
  if (!legacy.enabled || !legacy.writeDataMovementLog) return;
  try {
    await writeDataMovementLog(loader, legacy, {
      source: null,
      destination: null,
      start: ctx.startedAt,
      end: new Date(),
      status,
      remarks,
      jobId: legacy.dataMovementJobId || job.name,
      rows: status === "Success" ? ctx.counts.inserted : 0,
    });
  } catch (e) {
    ctx.log.warn(`DataMovementLog not written: ${describeError(e)}`);
  }
};

const runProcedures = async (ctx: RunContext, loader: Loader, stc: Record<string, any>, vars: TemplateVars) => {
  const steps: any[] = Array.isArray(stc.procedures) ? stc.procedures.filter((p: any) => p && p.name) : [];
  if (!steps.length) throw new Error("No stored procedure configured");
  for (const step of steps) {
    await ctx.checkpoint();
    const params = (Array.isArray(step.params) ? step.params : []).map((p: any) => ({
      name: p.name ? String(p.name) : undefined,
      value: paramValue(p.value, vars),
    }));
    ctx.log.info(`Executing ${step.name}(${params.map((p: any) => (isValidDate(p.value) ? formatDate(p.value, "yyyy-MM-dd HH:mm:ss") : JSON.stringify(p.value))).join(", ")})`);
    const affected = await loader.callProcedure(String(step.name), params);
    ctx.log.info(`${step.name} finished (${affected} rows affected)`);
  }
  // Optional row counts (e.g. rows in the summary table for the window)
  const queries: any[] = Array.isArray(stc.countQueries) ? stc.countQueries : [];
  for (const q of queries) {
    const text = typeof q === "string" ? q : q?.sql;
    if (!text) continue;
    const r = renderSql(text, vars, (i) => loader.placeholder(i));
    const res = await loader.exec(r.text, r.params);
    const first = res.rows[0] ? Number(Object.values(res.rows[0])[0]) : 0;
    ctx.counts.inserted += Number.isFinite(first) ? first : 0;
    ctx.log.info(`Count query: ${first}`);
  }
};

const runLoad = async (
  ctx: RunContext,
  source: Connector,
  loader: Loader,
  ref: TableRef,
  job: any,
  window: Window,
  vars: TemplateVars,
  now: Date,
  setTx: (v: boolean) => void,
): Promise<{ maxValue: any }> => {
  const log = ctx.log;
  const sc = job.source_config || {};
  const tc = job.target_config || {};
  const stc = job.strategy_config || {};
  const strategy = job.load_strategy as LoadStrategy;
  const rules = normalizeRules(job.mappings);
  const batchSize = Math.max(1, Number(sc.batchSize) || etlConfig.defaultBatchSize);
  const qualified = loader.qualified(ref);
  const postgresMssql = source.type === "postgres" && loader.dialect === "mssql";
  const transactionalDdl = loader.dialect === "mssql" || loader.dialect === "postgres";

  if (WINDOW_DELETE_STRATEGIES.includes(strategy) && (!window.start || !window.end)) {
    throw new Error("This load strategy needs a date window");
  }

  const ex = await source.extract({ query: sc.query, object: sc.object, vars, batchSize, preserveJsonText: postgresMssql });
  const it = ex.batches[Symbol.asyncIterator]();
  try {
    const first = await it.next();
    const firstRows: Row[] = first.done ? [] : first.value;
    let srcCols = ex.columns();
    if (!srcCols.length) srcCols = columnsFromRows(firstRows);
    log.info(firstRows.length ? `Source query started (${srcCols.length} columns)` : "Source returned no rows");

    await ctx.checkpoint();
    if (transactionalDdl) {
      await loader.begin();
      setTx(true);
    }
    let tgtCols = await loader.getColumns(ref);
    if (!tgtCols.length && loader.dialect !== "mongodb") {
      if (!tc.createIfMissing) throw new Error(`Target table ${qualified} does not exist`);
      const cols = postgresMssql ? proposedMssqlColumns(rules, srcCols) : proposedTargetColumns(rules, srcCols);
      if (!cols.length) throw new Error(`Cannot create ${qualified}: no columns known yet (source returned nothing)`);
      await loader.createTable(ref, cols);
      log.info(`Created target table ${qualified} with ${cols.length} columns`);
      tgtCols = await loader.getColumns(ref);
    }

    const plan = buildPlan(rules, srcCols, tgtCols, loader.dialect, postgresMssql);
    if (postgresMssql) checkPostgresMssqlPlan(plan, srcCols, tgtCols, job.mappings, strategy, stc);
    plan.warnings.forEach((w) => log.warn(w));
    if (plan.errors.length) throw new Error(plan.errors.join("; "));
    if (!plan.columns.length) throw new Error("No column mapping to load");
    log.info(`Mapping: ${plan.columns.length} target columns (${plan.mode})`);

    let dateCol: ColumnInfo | null = null;
    if (WINDOW_DELETE_STRATEGIES.includes(strategy)) {
      dateCol = findColumn(tgtCols, stc.dateColumn) || (loader.dialect === "mongodb" && stc.dateColumn ? { name: stc.dateColumn, dataType: "date", kind: "datetime" } : null);
      if (!dateCol) throw new Error(`Date column '${stc.dateColumn || ""}' not found in ${qualified}`);
    }

    let keyCols: ColumnInfo[] = [];
    if (strategy === "upsert") {
      const names: string[] = Array.isArray(stc.keyColumns) ? stc.keyColumns : String(stc.keyColumns || "").split(",").map((s) => s.trim()).filter(Boolean);
      if (!names.length) throw new Error("Upsert needs at least one key column");
      keyCols = names.map((n) => {
        const pc = findColumn(plan.columns.map(({ target }) => target), n);
        if (!pc) throw new Error(`Key column '${n}' is not part of the mapping`);
        return pc;
      });
    }

    const watermarkColumn = strategy === "incremental" ? String(stc.incrementalColumn || "").trim() || null : null;
    const watermarkSource = postgresMssql ? findColumn(srcCols, watermarkColumn) : null;
    const incrementalColumn = watermarkSource?.name ?? watermarkColumn;
    if (strategy === "incremental" && !incrementalColumn) throw new Error("Incremental load needs a watermark column");

    // Empty-result protection: never wipe existing target rows because the source returned nothing.
    const protect = stc.emptyResultProtection !== false;
    const skipDelete = !firstRows.length && protect && (dateCol || strategy === "full_refresh");
    if (skipDelete) log.warn(`Empty-result protection: source returned 0 rows, kept existing rows in ${qualified}`);

    await ctx.checkpoint();
    if (!transactionalDdl) {
      await loader.begin();
      setTx(true);
    }
    if (!skipDelete && dateCol) {
      ctx.counts.deleted += await loader.deleteWindow(ref, dateCol, window.start!, window.end!, stc.textDateStyle);
      log.info(`Deleted ${ctx.counts.deleted} rows of the window from ${qualified}`);
    } else if (!skipDelete && strategy === "full_refresh") {
      ctx.counts.deleted += await loader.deleteAll(ref);
      log.info(`Full refresh: deleted ${ctx.counts.deleted} rows from ${qualified}`);
    }

    const mapper = (postgresMssql ? createPostgresMssqlRowMapper : createRowMapper)(plan, coerceOptionsFor(tc), now);
    const compareWatermark = watermarkSource && ["bigint", "decimal"].includes(watermarkSource.kind)
      ? (a: any, b: any) => comparePostgresNumbers(a, b) ?? compare(a, b)
      : compare;
    const writer = new BatchWriter(ctx, loader, ref, plan, mapper, strategy, keyCols, stc.dedupeRows === true, incrementalColumn, compareWatermark);
    if (firstRows.length) await writer.write(firstRows);
    let batches = firstRows.length ? 1 : 0;
    while (true) {
      const n = await it.next();
      if (n.done) break;
      await writer.write(n.value);
      batches++;
      if (batches % 20 === 0) log.info(`${ctx.counts.extracted} rows processed`);
    }
    if (mapper.stats.truncated) log.warn(`${mapper.stats.truncated} text values truncated to the column size`);
    if (mapper.stats.nonNumeric) log.warn(`${mapper.stats.nonNumeric} non-numeric values written as NULL`);
    if (incrementalColumn && writer.maxValue !== null) log.info(`New watermark ${incrementalColumn} = ${serializeValue(writer.maxValue)}`);
    return { maxValue: writer.maxValue };
  } finally {
    await closeIterator(it);
  }
};

// Entry point for every run (scheduler, Run now, retry). Never throws for job errors: the result says what happened.
export const runJob = async (jobId: number, opts: RunOptions): Promise<RunSummary> => {
  const job: any = await models.etl_job.findByPk(jobId);
  if (!job) throw new Error(`ETL job #${jobId} not found`);
  const { run, overlap } = await beginRun(job, opts);
  if (overlap) {
    return { runId: run.id, status: "skipped", message: run.message, error: null, extracted: 0, inserted: 0, updated: 0, deleted: 0, failed: 0 };
  }
  const log = new RunLogger(run.id, job.name);
  log.info(`Run started (${opts.trigger}${opts.attempt && opts.attempt > 1 ? `, attempt ${opts.attempt}` : ""}) on ${etlConfig.workerId}`);
  const ctx = new RunContext(run, job, log);
  try {
    if (job.job_type === "csv") {
      const { runCsvJob } = await import("./csv-processor");
      return await runCsvJob(ctx, job, opts);
    }
    return await runQueryJob(ctx, job, opts);
  } catch (e: any) {
    log.error(describeError(e));
    return finishRun(ctx, "failed", "Run failed", describeError(e));
  }
};

export { RunLogger };
