import { ColumnInfo, Loader, Window } from "../types";
import { formatDuration, parseDate, startOfDay } from "../util/dates";
import { normalizeName } from "../connectors/sql-common";
import { RunLogger } from "./run-logger";

/*
 Optional compatibility with the Java/Python scheduler tables in the target DB:
   JobTableData(TableName, SchedulingDate, LastMovedDate[, LastRunDate, NextRunDate, RowsCopied])
   DataMovementLog(LogDateTime, Source, Destination, ExecutionStartTime, ExecutionEndTime,
                   JobRunDuration, Status, Remarks, JobID, count_of_rows)

 Profiles reproduce what each Java job wrote:
   current_day_5min — CustomerJourney 5 min (update only; SchedulingDate = NextRunDate, LastMovedDate = source now)
   interval         — 15-min interval + eCSRStat 5 min (update, insert when missing; dates = today)
   daily            — catch-up jobs (update only; SchedulingDate = today, LastMovedDate = last day loaded)
*/
export interface LegacyConfig {
  enabled?: boolean;
  schema?: string | null;
  jobTableName?: string | null;
  profile?: "current_day_5min" | "interval" | "daily";
  readWatermark?: boolean;
  writeJobTable?: boolean;
  writeDataMovementLog?: boolean;
  dataMovementJobId?: string | null;
}

const columnsCache = new WeakMap<Loader, Map<string, ColumnInfo[]>>();

const jobTableColumns = async (loader: Loader, schema: string | null): Promise<Map<string, ColumnInfo>> => {
  let perLoader = columnsCache.get(loader);
  if (!perLoader) {
    perLoader = new Map();
    columnsCache.set(loader, perLoader);
  }
  const key = schema || "";
  let cols = perLoader.get(key);
  if (!cols) {
    cols = await loader.getColumns({ schema, table: "JobTableData" });
    perLoader.set(key, cols);
  }
  return new Map(cols.map((c) => [normalizeName(c.name), c]));
};

const tableRef = (cfg: LegacyConfig) => ({ schema: cfg.schema || null, table: "JobTableData" });

export const readLegacyLastMoved = async (loader: Loader, cfg: LegacyConfig): Promise<Date | null> => {
  const cols = await jobTableColumns(loader, cfg.schema || null);
  if (!cols.size) throw new Error("JobTableData table not found in the target database");
  const r = await loader.exec(
    `SELECT ${loader.quote(cols.get("lastmoveddate")?.name || "LastMovedDate")} AS lmd FROM ${loader.qualified(tableRef(cfg))} WHERE ${loader.quote(cols.get("tablename")?.name || "TableName")} = ${loader.placeholder(1)}`,
    [cfg.jobTableName],
  );
  return r.rows.length ? parseDate(r.rows[0].lmd) : null;
};

const writeRow = async (loader: Loader, cfg: LegacyConfig, values: Record<string, any>, allowInsert: boolean, log: RunLogger) => {
  const cols = await jobTableColumns(loader, cfg.schema || null);
  if (!cols.size) {
    log.warn("Legacy JobTableData table not found; skipped");
    return;
  }
  const present = Object.keys(values).filter((k) => cols.has(normalizeName(k)));
  if (!present.length) return;
  const nameCol = cols.get("tablename")?.name || "TableName";
  const sets = present.map((k, i) => `${loader.quote(cols.get(normalizeName(k))!.name)} = ${loader.placeholder(i + 1)}`);
  const params = present.map((k) => values[k]);
  params.push(cfg.jobTableName);
  const r = await loader.exec(
    `UPDATE ${loader.qualified(tableRef(cfg))} SET ${sets.join(", ")} WHERE ${loader.quote(nameCol)} = ${loader.placeholder(present.length + 1)}`,
    params,
  );
  if (r.rowsAffected > 0) {
    log.info(`JobTableData '${cfg.jobTableName}' updated`);
    return;
  }
  if (!allowInsert) {
    log.warn(`JobTableData has no row for '${cfg.jobTableName}'; not updated (same as the Java job)`);
    return;
  }
  const insertCols = [nameCol, ...present.map((k) => cols.get(normalizeName(k))!.name)];
  await loader.exec(
    `INSERT INTO ${loader.qualified(tableRef(cfg))} (${insertCols.map((c) => loader.quote(c)).join(", ")}) VALUES (${insertCols.map((_, i) => loader.placeholder(i + 1)).join(", ")})`,
    [cfg.jobTableName, ...present.map((k) => values[k])],
  );
  log.info(`JobTableData row inserted for '${cfg.jobTableName}'`);
};

export const legacySuccess = async (
  loader: Loader,
  cfg: LegacyConfig,
  ctx: { now: Date; runTime: Date; nextRun: Date | null; rows: number; window: Window },
  log: RunLogger,
) => {
  if (!cfg.enabled || cfg.writeJobTable === false || !cfg.jobTableName) return;
  const today = startOfDay(ctx.runTime);
  switch (cfg.profile) {
    case "current_day_5min":
      return writeRow(
        loader,
        cfg,
        { SchedulingDate: ctx.nextRun, LastMovedDate: ctx.now, LastRunDate: ctx.runTime, NextRunDate: ctx.nextRun, RowsCopied: ctx.rows },
        false,
        log,
      );
    case "interval":
      return writeRow(
        loader,
        cfg,
        { SchedulingDate: today, LastMovedDate: today, LastRunDate: ctx.runTime, NextRunDate: ctx.nextRun, RowsCopied: ctx.rows },
        true,
        log,
      );
    default:
      return writeRow(loader, cfg, { SchedulingDate: today, LastMovedDate: ctx.window.lastDay || today }, false, log);
  }
};

export const legacyFailure = async (loader: Loader, cfg: LegacyConfig, runTime: Date, log: RunLogger) => {
  if (!cfg.enabled || cfg.writeJobTable === false || !cfg.jobTableName) return;
  if (cfg.profile === "interval") return; // Java only rolled back
  if (cfg.profile === "current_day_5min") return writeRow(loader, cfg, { SchedulingDate: runTime, LastRunDate: runTime }, false, log);
  return writeRow(loader, cfg, { SchedulingDate: startOfDay(runTime) }, false, log);
};

export const writeDataMovementLog = async (
  loader: Loader,
  cfg: LegacyConfig,
  entry: { source?: string | null; destination?: string | null; start: Date; end: Date; status: string; remarks?: string | null; jobId: string; rows: number | null },
) => {
  if (!cfg.enabled || !cfg.writeDataMovementLog) return;
  const cols = new Map(
    (await loader.getColumns({ schema: cfg.schema || null, table: "DataMovementLog" })).map((c) => [normalizeName(c.name), c.name]),
  );
  if (!cols.size) throw new Error("DataMovementLog table not found in the target database");
  const values: [string, any][] = [
    ["logdatetime", new Date()],
    ["source", entry.source ?? null],
    ["destination", entry.destination ?? null],
    ["executionstarttime", entry.start],
    ["executionendtime", entry.end],
    ["jobrunduration", formatDuration(entry.end.getTime() - entry.start.getTime())],
    ["status", entry.status],
    ["remarks", entry.remarks ? String(entry.remarks).slice(0, 4000) : null],
    ["jobid", String(entry.jobId).slice(0, 50)],
    ["countofrows", entry.rows],
  ];
  const present = values.filter(([k, v]) => cols.has(k) && !((k === "source" || k === "destination") && v == null));
  await loader.exec(
    `INSERT INTO ${loader.qualified({ schema: cfg.schema || null, table: "DataMovementLog" })} (${present.map(([k]) => loader.quote(cols.get(k)!)).join(", ")}) VALUES (${present.map((_, i) => loader.placeholder(i + 1)).join(", ")})`,
    present.map(([, v]) => v),
  );
};
