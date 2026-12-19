import fs from "fs";
import path from "path";
import { col, fn, ForeignKeyConstraintError, Op, UniqueConstraintError } from "sequelize";
import models from "../models";
import { etlConfig } from "./config";
import { encryptSecret, decryptSecret } from "./crypto";
import { CONNECTOR_TYPES, configFromModel, createConnector } from "./connectors";
import { cacheBridgeHealth } from "./connectors/cache";
import { cacheBridgeProcessInfo } from "./connectors/cache-bridge-process";
import { listCsvFiles, readCsv } from "./connectors/csv";
import { ColumnInfo, ConnectionConfig, ConnectorType, Loader, LOAD_STRATEGIES, Row } from "./types";
import { isValidDate, parseDate, startOfDay, addDays, formatDate } from "./util/dates";
import { TRANSFORM_CATALOG } from "./engine/transforms";
import { TEMPLATE_VARIABLES } from "./engine/template";
import { computeWindow, templateVars } from "./engine/window";
import { buildPlan, columnsFromRows, createRowMapper, normalizeRules } from "./engine/mapping";
import { checkPostgresMssqlPlan, createPostgresMssqlRowMapper, proposedMssqlColumns } from "./engine/postgres-mssql";
import { coerceOptionsFor, targetRef } from "./engine/runner";
import { CSV_STRATEGIES, csvFolders, csvJobOptions, moveFile, tableFromFileName } from "./engine/csv-processor";
import { readLegacyLastMoved } from "./engine/legacy";
import { describeError } from "./engine/run-context";
import { importLegacyRetention, previewRetention, retentionCutoff } from "./engine/retention";
import { SCHEDULE_PRESETS, nextRuns, resolveCron, validateCron } from "./scheduler/cron";
import {
  enqueueRetention,
  enqueueRun,
  removeJobSchedule,
  removeRetentionSchedule,
  requestCancel,
  schedulerStatus,
  syncJobSchedule,
  syncRetentionSchedule,
} from "./scheduler";
import { installPresets, listPresets } from "./presets/moi-presets";

const JOB_STATUSES = ["draft", "active", "paused", "disabled"];

// ---------- helpers ----------
const toJsonValue = (v: any): any => {
  if (v === null || v === undefined) return null;
  if (isValidDate(v)) return formatDate(v, "yyyy-MM-dd HH:mm:ss");
  if (Buffer.isBuffer(v)) return `<binary ${v.length} bytes>`;
  if (typeof v === "bigint") return v.toString();
  if (typeof v === "object") {
    if (v._bsontype === "ObjectId" || v._bsontype === "ObjectID") return String(v);
    try {
      return JSON.parse(JSON.stringify(v));
    } catch {
      return String(v);
    }
  }
  return v;
};

const rowsToJson = (rows: Row[]) =>
  rows.map((r) => {
    const o: Row = {};
    for (const k of Object.keys(r)) o[k] = toJsonValue(r[k]);
    return o;
  });

const columnTypeLabel = (column: ColumnInfo) => {
  if (column.kind === "decimal" && column.precision) return `${column.dataType}(${column.precision}, ${column.scale ?? 0})`;
  if (column.size === -1) return `${column.dataType}(max)`;
  return column.size ? `${column.dataType}(${column.size})` : column.dataType;
};

const columnsToJson = (cols: ColumnInfo[]) =>
  cols.map((c) => ({
    name: c.name, dataType: c.dataType, typeLabel: columnTypeLabel(c), kind: c.kind, size: c.size ?? null, precision: c.precision ?? null,
    scale: c.scale ?? null, nullable: c.nullable ?? true, identity: !!c.identity, generated: !!c.generated, hasDefault: !!c.hasDefault,
  }));

const plain = (m: any) => (m && typeof m.get === "function" ? m.get({ plain: true }) : m);

const withConnector = async <T>(cfg: ConnectionConfig, fn: (c: ReturnType<typeof createConnector>) => Promise<T>): Promise<T> => {
  const c = createConnector(cfg);
  try {
    return await fn(c);
  } finally {
    await c.close().catch(() => undefined);
  }
};

const mustFind = async (model: any, id: number, what: string) => {
  const r = await model.findByPk(id);
  if (!r) throw new Error(`${what} #${id} not found`);
  return r;
};

// ---------- projects ----------
const projectToJson = (project: any) => ({
  id: project.id,
  name: project.name,
  description: project.description,
  color: project.color ?? null,
  updatedAt: project.updatedAt,
});

const PROJECT_COLOR = /^(blue|purple|green|orange|red|cyan|pink|gold|#[0-9a-f]{6})$/i;

const countByProject = async (model: any) => {
  const counts = await model.findAll({
    attributes: ["project_id", [fn("COUNT", col("id")), "resource_count"]],
    where: { project_id: { [Op.ne]: null } },
    group: ["project_id"],
    raw: true,
  });
  return new Map<number, number>(counts.map((row: any) => [row.project_id, Number(row.resource_count)]));
};

export const listProjects = async () => {
  const [projects, jobs, connections] = await Promise.all([
    models.etl_project.findAll({ order: [["name", "ASC"]] }),
    countByProject(models.etl_job),
    countByProject(models.etl_connection),
  ]);
  return projects.map((project: any) => ({
    ...projectToJson(project),
    jobCount: jobs.get(project.id) || 0,
    connectionCount: connections.get(project.id) || 0,
  }));
};

export const saveProject = async (
  input: { id?: number; name: string; description?: string; color?: string | null },
  userId: number | null,
) => {
  const name = input.name.trim();
  const description = input.description?.trim() || null;
  if (!name || name.length > 150) throw new Error("Enter a project name of 1 to 150 characters");
  if (description && description.length > 1000) throw new Error("Project description must be at most 1000 characters");
  const color = input.color?.trim() || null;
  if (color && !PROJECT_COLOR.test(color)) throw new Error("Select a valid folder colour");
  const values: Record<string, unknown> = { name, description, updated_by: userId };
  // Older clients do not send a colour; leave the saved one unchanged in that case.
  if (input.color !== undefined) values.color = color;
  try {
    const project = input.id == null
      ? await models.etl_project.create({ ...values, created_by: userId })
      : await (await mustFind(models.etl_project, input.id, "Project")).update(values);
    return projectToJson(project);
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw new Error(`A project named '${name}' already exists`);
    throw error;
  }
};

export const deleteProject = async (id: number) => {
  const project = await mustFind(models.etl_project, id, "Project");
  try {
    await project.destroy();
    return true;
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError) {
      throw new Error("Move or unassign this project's jobs and connections before deleting it");
    }
    throw error;
  }
};

const resolveProjectId = async (input: unknown, existingId?: number | null) => {
  if (input === undefined) return existingId ?? null;
  if (input === null) return null;
  if (typeof input !== "number" || !Number.isInteger(input) || input < 1 || input > 2147483647) {
    throw new Error("Select a valid project");
  }
  await mustFind(models.etl_project, input, "Project");
  return input;
};

// ---------- connections ----------
export const sanitizeConnection = (m: any) => {
  const p = plain(m);
  const secret = decryptSecretSafe(p.secret_enc);
  return {
    id: p.id,
    name: p.name,
    projectId: p.project_id ?? null,
    type: p.type,
    host: p.host,
    port: p.port,
    databaseName: p.database_name,
    username: p.username,
    hasPassword: !!secret.password,
    hasUri: !!secret.uri,
    options: p.options || {},
    description: p.description,
    lastTestStatus: p.last_test_status,
    lastTestMessage: p.last_test_message,
    lastTestAt: p.last_test_at,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
};

const decryptSecretSafe = (s: string | null) => {
  try {
    return decryptSecret(s);
  } catch {
    return {} as Record<string, any>;
  }
};

export const listConnections = async (projectId?: number | null) => {
  const where = projectId == null ? {} : { project_id: projectId };
  const rows: any[] = await models.etl_connection.findAll({ where, order: [["name", "ASC"]] });
  const jobs: any[] = await models.etl_job.findAll({ attributes: ["id", "source_connection_id", "target_connection_id"] });
  return rows.map((r) => ({
    ...sanitizeConnection(r),
    usedByJobs: jobs.filter((j) => j.source_connection_id === r.id || j.target_connection_id === r.id).length,
  }));
};

const validateConnectionInput = (input: any, uri: string | null | undefined) => {
  if (!input.name || !String(input.name).trim()) throw new Error("Name is required");
  const type = String(input.type || "") as ConnectorType;
  if (!CONNECTOR_TYPES.some((t) => t.type === type)) throw new Error(`Unsupported connection type '${input.type}'`);
  if (type === "csv") {
    if (!input.options?.folderPath) throw new Error("CSV folder path is required");
  } else if (!(type === "mongodb" && uri) && !input.host) {
    throw new Error("Host is required");
  }
  return type;
};

export const saveConnection = async (input: any, userId: number | null) => {
  const existing: any = input.id ? await mustFind(models.etl_connection, Number(input.id), "Connection") : null;
  const secret = existing ? decryptSecret(existing.secret_enc) : {};
  // undefined/null = keep the stored value; "" clears it
  if (input.password !== undefined && input.password !== null) secret.password = input.password || undefined;
  if (input.uri !== undefined && input.uri !== null) secret.uri = input.uri || undefined;
  const type = validateConnectionInput(input, secret.uri);
  const values = {
    name: String(input.name).trim(),
    project_id: await resolveProjectId(input.projectId, existing?.project_id),
    type,
    host: input.host || null,
    port: input.port ? Number(input.port) : null,
    database_name: input.databaseName || null,
    username: input.username || null,
    secret_enc: Object.keys(secret).some((k) => secret[k]) ? encryptSecret(secret) : null,
    options: input.options || {},
    description: input.description || null,
    updated_by: userId,
  };
  const dup: any = await models.etl_connection.findOne({ where: { name: values.name, ...(existing ? { id: { [Op.ne]: existing.id } } : {}) } });
  if (dup) throw new Error(`A connection named '${values.name}' already exists`);
  const saved = existing ? await existing.update(values) : await models.etl_connection.create({ ...values, created_by: userId });
  return sanitizeConnection(saved);
};

export const deleteConnection = async (id: number) => {
  const c: any = await mustFind(models.etl_connection, id, "Connection");
  const jobs = await models.etl_job.count({ where: { [Op.or]: [{ source_connection_id: id }, { target_connection_id: id }] } });
  const policies = await models.etl_retention_policy.count({ where: { connection_id: id } });
  if (jobs || policies) throw new Error(`The connection is used by ${jobs} job(s) and ${policies} retention policy(ies)`);
  await c.destroy();
  return true;
};

// Test a saved connection, or unsaved form values (the stored password is reused when the form leaves it blank).
export const testConnection = async (input: { id?: number | null; draft?: any }) => {
  let cfg: ConnectionConfig;
  let model: any = null;
  if (input.id) model = await mustFind(models.etl_connection, Number(input.id), "Connection");
  if (input.draft) {
    const d = input.draft;
    const stored = model ? configFromModel(model) : null;
    const uri = d.uri ?? stored?.options?.uri;
    const type = validateConnectionInput(d, uri);
    cfg = {
      name: d.name,
      type,
      host: d.host,
      port: d.port ? Number(d.port) : null,
      database: d.databaseName,
      username: d.username,
      password: d.password ?? stored?.password ?? null,
      options: { ...(d.options || {}), ...(uri ? { uri } : {}) },
    };
  } else if (model) cfg = configFromModel(model);
  else throw new Error("Nothing to test");

  const started = Date.now();
  let result: { ok: boolean; message: string; version?: string | null };
  try {
    result = await withConnector(cfg, (c) => c.test());
  } catch (e) {
    result = { ok: false, message: describeError(e) };
  }
  if (model && !input.draft) {
    await model.update({ last_test_status: result.ok ? "ok" : "failed", last_test_message: result.message?.slice(0, 2000), last_test_at: new Date() });
  }
  return { ...result, elapsedMs: Date.now() - started };
};

export const listObjects = async (connectionId: number) => {
  const m = await mustFind(models.etl_connection, connectionId, "Connection");
  return withConnector(configFromModel(m), (c) => c.listObjects());
};

export const describeObject = async (connectionId: number, object: string) => {
  const m = await mustFind(models.etl_connection, connectionId, "Connection");
  return columnsToJson(await withConnector(configFromModel(m), (c) => c.describe(object)));
};

// Ad-hoc preview of a table/collection/file or a query (read-only; limited rows).
export const previewData = async (input: { connectionId: number; object?: string | null; query?: string | null; limit?: number | null }) => {
  const m = await mustFind(models.etl_connection, input.connectionId, "Connection");
  const limit = Math.min(Math.max(1, Number(input.limit) || etlConfig.previewLimit), 1000);
  const now = new Date();
  const today = startOfDay(now);
  const vars = templateVars({ start: today, end: addDays(today, 1), lastDay: today }, now, {});
  return withConnector(configFromModel(m), async (c) => {
    const ex = await c.extract({ query: input.query || null, object: input.object || null, vars, batchSize: limit, limit });
    const rows: Row[] = [];
    for await (const b of ex.batches) {
      rows.push(...b);
      if (rows.length >= limit) break;
    }
    const cols = ex.columns().length ? ex.columns() : columnsFromRows(rows);
    return { columns: columnsToJson(cols), rows: rowsToJson(rows.slice(0, limit)), truncated: rows.length >= limit, note: input.query ? "Placeholders use today's window for preview" : null };
  });
};

// ---------- jobs ----------
const jobToJson = (j: any, conns: Map<number, any>, wm?: any) => {
  const p = plain(j);
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    jobGroup: p.job_group,
    projectId: p.project_id ?? null,
    status: p.status,
    jobType: p.job_type,
    sourceConnectionId: p.source_connection_id,
    sourceConnectionName: conns.get(p.source_connection_id)?.name || null,
    sourceConnectionType: conns.get(p.source_connection_id)?.type || null,
    targetConnectionId: p.target_connection_id,
    targetConnectionName: conns.get(p.target_connection_id)?.name || null,
    targetConnectionType: conns.get(p.target_connection_id)?.type || null,
    sourceConfig: p.source_config || {},
    targetConfig: p.target_config || {},
    mappings: p.mappings || [],
    loadStrategy: p.load_strategy,
    strategyConfig: p.strategy_config || {},
    scheduleType: p.schedule_type,
    cronExpression: p.cron_expression,
    timezone: p.timezone,
    maxRetries: p.max_retries,
    retryDelaySec: p.retry_delay_sec,
    timeoutSec: p.timeout_sec,
    legacyTracking: p.legacy_tracking || {},
    lastRunAt: p.last_run_at,
    lastStatus: p.last_status,
    nextRunAt: p.next_run_at,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    watermark: wm
      ? { lastMovedDate: wm.last_moved_date, lastValue: wm.last_value, lastRunDate: wm.last_run_date, rowsCopied: wm.rows_copied }
      : null,
  };
};

const connectionMap = async () => {
  const conns: any[] = await models.etl_connection.findAll({ attributes: ["id", "name", "type"] });
  return new Map(conns.map((c) => [c.id, c]));
};

export const listJobs = async (filter: { search?: string; status?: string; group?: string; projectId?: number | null } = {}) => {
  const where: any = {};
  if (filter.projectId != null) where.project_id = filter.projectId;
  if (filter.status) where.status = filter.status;
  if (filter.group) where.job_group = filter.group;
  if (filter.search) where.name = { [Op.like]: `%${filter.search}%` };
  const jobs: any[] = await models.etl_job.findAll({ where, order: [["job_group", "ASC"], ["name", "ASC"]] });
  const conns = await connectionMap();
  const wms: any[] = await models.etl_watermark.findAll();
  const wmByJob = new Map(wms.map((w) => [w.job_id, w]));
  return jobs.map((j) => jobToJson(j, conns, wmByJob.get(j.id)));
};

export const getJob = async (id: number) => {
  const j = await mustFind(models.etl_job, id, "Job");
  const wm = await models.etl_watermark.findOne({ where: { job_id: id } });
  return jobToJson(j, await connectionMap(), wm);
};

const validateJobInput = async (input: any) => {
  if (!input.name || !String(input.name).trim()) throw new Error("Job name is required");
  const jobType = input.jobType === "csv" ? "csv" : "query";
  const strategy = String(input.loadStrategy || "append");
  if (!LOAD_STRATEGIES.includes(strategy as any)) throw new Error(`Unknown load strategy '${strategy}'`);
  if (jobType === "csv" && !CSV_STRATEGIES.includes(strategy as any)) throw new Error(`CSV jobs support ${CSV_STRATEGIES.join(", ")}`);
  if (!input.targetConnectionId) throw new Error("Target connection is required");
  const target: any = await mustFind(models.etl_connection, Number(input.targetConnectionId), "Target connection");
  if (!CONNECTOR_TYPES.find((t) => t.type === target.type)?.canTarget) throw new Error(`${target.type} cannot be a target`);
  if (strategy !== "stored_procedure") {
    if (!input.sourceConnectionId) throw new Error("Source connection is required");
    const source: any = await mustFind(models.etl_connection, Number(input.sourceConnectionId), "Source connection");
    if (jobType === "csv" && source.type !== "csv") throw new Error("CSV jobs need a CSV folder connection as source");
    const sc = input.sourceConfig || {};
    if (jobType === "query" && !sc.query && !sc.object) throw new Error("Enter a source query or choose a table");
    const tc = input.targetConfig || {};
    if (!tc.table && !(jobType === "csv" && tc.tableFromFileName)) throw new Error("Target table is required");
  }
  const sc2 = input.strategyConfig || {};
  if (["current_day_replace", "previous_day_replace", "catch_up"].includes(strategy) && !sc2.dateColumn) throw new Error("Choose the target date column used to replace the window");
  if (strategy === "upsert" && !(Array.isArray(sc2.keyColumns) ? sc2.keyColumns.length : sc2.keyColumns)) throw new Error("Upsert needs key columns");
  if (strategy === "incremental" && !sc2.incrementalColumn) throw new Error("Incremental load needs a watermark column");
  const scheduleType = String(input.scheduleType || "manual");
  if (!SCHEDULE_PRESETS.some((p) => p.type === scheduleType)) throw new Error(`Unknown schedule type '${scheduleType}'`);
  if (scheduleType !== "manual") {
    const cron = resolveCron(scheduleType, input.cronExpression);
    if (!cron) throw new Error("A cron expression is required for a custom schedule");
    const v = validateCron(cron, input.timezone);
    if (!v.valid) throw new Error(`Invalid cron expression: ${v.message}`);
  }
  const status = input.status && JOB_STATUSES.includes(input.status) ? input.status : "draft";
  return { jobType, strategy, scheduleType, status };
};

export const saveJob = async (input: any, userId: number | null) => {
  const { jobType, strategy, scheduleType, status } = await validateJobInput(input);
  const existing: any = input.id ? await mustFind(models.etl_job, Number(input.id), "Job") : null;
  const dup: any = await models.etl_job.findOne({ where: { name: String(input.name).trim(), ...(existing ? { id: { [Op.ne]: existing.id } } : {}) } });
  if (dup) throw new Error(`A job named '${input.name}' already exists`);
  const values: any = {
    name: String(input.name).trim(),
    description: input.description || null,
    job_group: input.jobGroup || null,
    project_id: await resolveProjectId(input.projectId, existing?.project_id),
    status,
    job_type: jobType,
    source_connection_id: input.sourceConnectionId ? Number(input.sourceConnectionId) : null,
    target_connection_id: Number(input.targetConnectionId),
    source_config: input.sourceConfig || {},
    target_config: input.targetConfig || {},
    mappings: Array.isArray(input.mappings) ? input.mappings : [],
    load_strategy: strategy,
    strategy_config: input.strategyConfig || {},
    schedule_type: scheduleType,
    cron_expression: scheduleType === "manual" ? null : resolveCron(scheduleType, input.cronExpression),
    timezone: input.timezone || null,
    max_retries: Math.min(10, Math.max(0, Number(input.maxRetries) || 0)),
    retry_delay_sec: Math.max(5, Number(input.retryDelaySec) || 60),
    timeout_sec: Math.max(30, Number(input.timeoutSec) || 3600),
    legacy_tracking: input.legacyTracking || {},
    updated_by: userId,
  };
  const saved: any = existing ? await existing.update(values) : await models.etl_job.create({ ...values, created_by: userId });
  await syncJobSchedule(saved);
  return getJob(saved.id);
};

export const setJobStatus = async (id: number, status: string) => {
  if (!JOB_STATUSES.includes(status)) throw new Error(`Invalid status '${status}'`);
  const job: any = await mustFind(models.etl_job, id, "Job");
  if (status === "active") await validateJobInput(jobToJson(job, await connectionMap()));
  await job.update({ status });
  await syncJobSchedule(job);
  return getJob(id);
};

export const deleteJob = async (id: number) => {
  const job: any = await mustFind(models.etl_job, id, "Job");
  const running = await models.etl_job_run.count({ where: { job_id: id, status: { [Op.in]: ["running", "queued", "cancelling"] } } });
  if (running) throw new Error("The job has a run in progress; cancel it first");
  await removeJobSchedule(id);
  await models.etl_watermark.destroy({ where: { job_id: id } });
  await job.destroy();
  return true;
};

export const runJobNow = async (id: number, range: { start?: string | null; end?: string | null } | null, userId: number | null) => {
  let override: { start: Date; end: Date } | null = null;
  if (range?.start) {
    const s = parseDate(range.start);
    const e = range.end ? parseDate(range.end) : null;
    if (!s) throw new Error("Invalid start date");
    const start = startOfDay(s);
    // end date is inclusive in the UI → exclusive window end
    const end = e ? addDays(startOfDay(e), 1) : addDays(start, 1);
    if (end <= start) throw new Error("End date must be on or after the start date");
    if ((end.getTime() - start.getTime()) / 86400000 > 366) throw new Error("A backfill is limited to 366 days");
    override = { start, end };
  }
  const run = await enqueueRun(id, { trigger: override ? "backfill" : "manual", triggeredBy: userId, override });
  return plain(run);
};

export const resetWatermark = async (id: number, lastMovedDate: string | null, lastValue: string | null) => {
  await mustFind(models.etl_job, id, "Job");
  const values = { last_moved_date: lastMovedDate ? parseDate(lastMovedDate) : null, last_value: lastValue || null };
  const wm: any = await models.etl_watermark.findOne({ where: { job_id: id } });
  if (wm) await wm.update(values);
  else await models.etl_watermark.create({ job_id: id, ...values });
  return getJob(id);
};

// Dry run: window + query + mapping on a sample, nothing written.
export const previewJob = async (input: any, range: { start?: string | null; end?: string | null } | null) => {
  const limit = Math.min(Math.max(1, Number(input.previewLimit) || 20), 200);
  const strategy = String(input.loadStrategy || "append");
  const sc = input.sourceConfig || {};
  const tc = input.targetConfig || {};
  const stc = input.strategyConfig || {};
  const warnings: string[] = [];
  const now = new Date();
  let override: { start: Date; end: Date } | null = null;
  if (range?.start) {
    const s = parseDate(range.start);
    if (s) override = { start: startOfDay(s), end: range.end ? addDays(startOfDay(parseDate(range.end) || s), 1) : addDays(startOfDay(s), 1) };
  }

  const srcModel: any = input.sourceConnectionId ? await mustFind(models.etl_connection, Number(input.sourceConnectionId), "Source connection") : null;
  const tgtModel: any = input.targetConnectionId ? await mustFind(models.etl_connection, Number(input.targetConnectionId), "Target connection") : null;
  const postgresMssql = input.jobType !== "csv" && strategy !== "stored_procedure" && srcModel?.type === "postgres" && tgtModel?.type === "mssql";
  const compatibility = postgresMssql ? { errors: [] as string[], checkedRows: 0 } : null;

  let lastMoved: Date | null = null;
  let lastValue: any = null;
  if (input.id) {
    const wm: any = await models.etl_watermark.findOne({ where: { job_id: Number(input.id) } });
    lastMoved = wm?.last_moved_date ? parseDate(wm.last_moved_date) : null;
    lastValue = wm?.last_value ?? null;
  }
  const target = tgtModel ? createConnector(configFromModel(tgtModel)) : null;
  let loader: Loader | null = null;
  try {
    loader = target?.openLoader ? await target.openLoader() : null;
    const legacy = input.legacyTracking || {};
    if (loader && legacy.enabled && legacy.readWatermark && legacy.jobTableName) {
      try {
        lastMoved = (await readLegacyLastMoved(loader, legacy)) || lastMoved;
      } catch (e) {
        warnings.push(`JobTableData: ${describeError(e)}`);
      }
    }
    const window = input.jobType === "csv" ? { start: null, end: null } : computeWindow({ strategy: strategy as any, cfg: stc, now, lastMovedDate: lastMoved, override });
    if (window.skip) warnings.push(window.skip);
    const vars = templateVars(window.skip ? { start: startOfDay(now), end: addDays(startOfDay(now), 1) } : window, now, { lastValue, lastMovedDate: lastMoved });

    let srcCols: ColumnInfo[] = [];
    let rows: Row[] = [];
    let fileName: string | null = null;
    if (strategy !== "stored_procedure" && srcModel) {
      if (input.jobType === "csv") {
        const opts = csvJobOptions(srcModel, input);
        const files = await listCsvFiles(opts);
        if (!files.length) warnings.push("No matching file in the folder — nothing to preview");
        else {
          fileName = files[0].name;
          const r = readCsv(files[0].fullPath, opts, limit, limit);
          for await (const b of r.batches) rows.push(...b);
          srcCols = r.columns();
        }
      } else {
        await withConnector(configFromModel(srcModel), async (c) => {
          const ex = await c.extract({ query: sc.query, object: sc.object, vars, batchSize: limit, limit, preserveJsonText: postgresMssql });
          for await (const b of ex.batches) {
            rows.push(...b);
            if (rows.length >= limit) break;
          }
          srcCols = ex.columns();
        });
      }
      if (!srcCols.length) srcCols = columnsFromRows(rows);
    }

    let tgtCols: ColumnInfo[] = [];
    let tableExists = true;
    let mapped: Row[] = [];
    let mapping: any[] = [];
    if (loader && strategy !== "stored_procedure") {
      const tableName = input.jobType === "csv" && tc.tableFromFileName && fileName ? `${tc.tablePrefix || ""}${tableFromFileName(fileName, tc.fileNamePattern)}` : tc.table;
      if (tableName) {
        const ref = targetRef({ ...tc, table: tableName });
        tgtCols = await loader.getColumns(ref);
        if (!tgtCols.length && loader.dialect !== "mongodb") {
          tableExists = false;
          warnings.push(tc.createIfMissing ? `Table ${tableName} does not exist — it will be created on the first run` : `Table ${tableName} does not exist`);
          if (compatibility && !tc.createIfMissing) compatibility.errors.push("Choose an existing SQL Server table or enable table creation");
        }
        const rules = normalizeRules(input.mappings);
        const columns = tableExists ? tgtCols : postgresMssql ? proposedMssqlColumns(rules, srcCols) : srcCols.map((c) => ({ ...c, identity: false }));
        if (compatibility && !tableExists && tc.createIfMissing) tgtCols = columns;
        const plan = buildPlan(rules, srcCols, columns, loader.dialect, postgresMssql);
        if (compatibility) {
          checkPostgresMssqlPlan(plan, srcCols, columns, input.mappings, strategy, stc);
          compatibility.errors.push(...plan.errors);
        }
        warnings.push(...plan.warnings);
        const mapper = (postgresMssql ? createPostgresMssqlRowMapper : createRowMapper)(plan, coerceOptionsFor(tc), now);
        if (!compatibility?.errors.length) {
          rows.forEach((row, index) => {
            if (compatibility) compatibility.checkedRows++;
            try {
              mapped.push(Object.fromEntries(mapper.map(row).map((value, i) => [plan.columns[i].target.name, value])));
            } catch (error) {
              if (!compatibility) throw error;
              compatibility.errors.push(`Sample row ${index + 1}: ${describeError(error)}`);
            }
          });
        }
        const sourceTypes = new Map(srcCols.map((column) => [column.name, columnTypeLabel(column)]));
        mapping = plan.columns.map(({ rule, target }) => ({
          source: rule.source || null, sourceType: rule.source ? sourceTypes.get(rule.source) ?? null : null,
          target: target.name, targetType: columnTypeLabel(target), transforms: rule.transforms || [],
        }));
        if (mapper.stats.truncated) warnings.push(`${mapper.stats.truncated} values would be truncated`);
        if (mapper.stats.nonNumeric) warnings.push(`${mapper.stats.nonNumeric} non-numeric values would become NULL`);
      } else if (compatibility) compatibility.errors.push("Choose a SQL Server target table");
    }
    return {
      window: { start: window.start, end: window.end, skip: window.skip || null },
      lastMovedDate: lastMoved,
      fileName,
      sourceColumns: columnsToJson(srcCols),
      targetColumns: columnsToJson(tgtCols),
      tableExists,
      mapping,
      sourceRows: rowsToJson(rows.slice(0, limit)),
      mappedRows: rowsToJson(mapped.slice(0, limit)),
      warnings,
      compatibility,
    };
  } finally {
    if (loader) await loader.release().catch(() => undefined);
    if (target) await target.close().catch(() => undefined);
  }
};

// ---------- runs ----------
export const listRuns = async (f: { jobId?: number; status?: string; from?: string; to?: string; search?: string; limit?: number; offset?: number }) => {
  const where: any = {};
  if (f.jobId) where.job_id = f.jobId;
  if (f.status) where.status = f.status;
  if (f.search) where.job_name = { [Op.like]: `%${f.search}%` };
  if (f.from || f.to) {
    where.created_at = {};
    if (f.from) where.created_at[Op.gte] = startOfDay(parseDate(f.from) || new Date());
    if (f.to) where.created_at[Op.lt] = addDays(startOfDay(parseDate(f.to) || new Date()), 1);
  }
  const limit = Math.min(Math.max(1, Number(f.limit) || 50), 500);
  const { rows, count } = await models.etl_job_run.findAndCountAll({ where, order: [["id", "DESC"]], limit, offset: Math.max(0, Number(f.offset) || 0) });
  return { total: count, rows: rows.map(plain) };
};

export const getRun = async (id: number) => plain(await mustFind(models.etl_job_run, id, "Run"));

export const runLogs = async (runId: number, afterId?: number | null) => {
  const where: any = { run_id: runId };
  if (afterId) where.id = { [Op.gt]: afterId };
  const rows: any[] = await models.etl_run_log.findAll({ where, order: [["id", "ASC"]], limit: 2000 });
  return rows.map(plain);
};

export const cancelRun = async (id: number) => plain(await requestCancel(id));

export const retryRun = async (id: number, userId: number | null) => {
  const run: any = await mustFind(models.etl_job_run, id, "Run");
  const override = run.trigger_type === "backfill" && run.window_start && run.window_end ? { start: new Date(run.window_start), end: new Date(run.window_end) } : null;
  return plain(await enqueueRun(run.job_id, { trigger: override ? "backfill" : "retry", triggeredBy: userId, override }));
};

// ---------- overview / schedules ----------
export const overview = async () => {
  const since = new Date(Date.now() - 86400000);
  const jobs: any[] = await models.etl_job.findAll();
  const runs: any[] = await models.etl_job_run.findAll({ where: { created_at: { [Op.gte]: since } }, attributes: ["status", "rows_inserted", "rows_updated", "duration_ms"] });
  const byStatus = (list: any[], key: string) => list.reduce((acc: Record<string, number>, x) => ((acc[x[key]] = (acc[x[key]] || 0) + 1), acc), {});
  const recentFailures: any[] = await models.etl_job_run.findAll({ where: { status: { [Op.in]: ["failed", "partial"] } }, order: [["id", "DESC"]], limit: 10 });
  const running: any[] = await models.etl_job_run.findAll({ where: { status: { [Op.in]: ["running", "queued", "cancelling"] } }, order: [["id", "DESC"]], limit: 20 });
  const upcoming = jobs
    .filter((j) => j.status === "active" && j.next_run_at)
    .sort((a, b) => new Date(a.next_run_at).getTime() - new Date(b.next_run_at).getTime())
    .slice(0, 10)
    .map((j) => ({ id: j.id, name: j.name, nextRunAt: j.next_run_at, scheduleType: j.schedule_type, cronExpression: j.cron_expression }));
  const durations = runs.filter((r) => r.duration_ms).map((r) => r.duration_ms);
  return {
    jobs: { total: jobs.length, byStatus: byStatus(jobs, "status") },
    connections: await models.etl_connection.count(),
    last24h: {
      runs: runs.length,
      byStatus: byStatus(runs, "status"),
      rowsLoaded: runs.reduce((a, r) => a + (r.rows_inserted || 0) + (r.rows_updated || 0), 0),
      avgDurationMs: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    },
    running: running.map(plain),
    recentFailures: recentFailures.map(plain),
    upcoming,
    scheduler: await schedulerStatus(),
  };
};

export const schedules = async () => {
  const jobs: any[] = await models.etl_job.findAll({ order: [["name", "ASC"]] });
  const status = await schedulerStatus();
  const registered = new Map(status.schedulers.map((s: any) => [s.key, s]));
  return {
    scheduler: status,
    jobs: jobs.map((j) => {
      let cron: string | null = null;
      let upcoming: Date[] = [];
      let error: string | null = null;
      try {
        cron = resolveCron(j.schedule_type, j.cron_expression);
        if (cron) upcoming = nextRuns(cron, j.timezone, 5);
      } catch (e) {
        error = describeError(e);
      }
      return {
        id: j.id,
        name: j.name,
        group: j.job_group,
        status: j.status,
        scheduleType: j.schedule_type,
        cronExpression: cron,
        timezone: j.timezone || etlConfig.timezone,
        nextRunAt: j.status === "active" ? upcoming[0] || null : null,
        upcoming: j.status === "active" ? upcoming : [],
        registered: registered.has(`job:${j.id}`),
        lastRunAt: j.last_run_at,
        lastStatus: j.last_status,
        error,
      };
    }),
  };
};

// ---------- files ----------
export const listProcessedFiles = async (f: { jobId?: number; status?: string; limit?: number; offset?: number }) => {
  const where: any = {};
  if (f.jobId) where.job_id = f.jobId;
  if (f.status) where.status = f.status;
  const { rows, count } = await models.etl_processed_file.findAndCountAll({ where, order: [["id", "DESC"]], limit: Math.min(Number(f.limit) || 50, 500), offset: Number(f.offset) || 0 });
  const jobs = new Map(((await models.etl_job.findAll({ attributes: ["id", "name"] })) as any[]).map((j) => [j.id, j.name]));
  return { total: count, rows: rows.map((r: any) => ({ ...plain(r), job_name: jobs.get(r.job_id) || null })) };
};

export const csvJobFolders = async () => {
  const jobs: any[] = await models.etl_job.findAll({ where: { job_type: "csv" }, order: [["name", "ASC"]] });
  const out = [];
  for (const job of jobs) {
    const conn: any = job.source_connection_id ? await models.etl_connection.findByPk(job.source_connection_id) : null;
    try {
      const opts = csvJobOptions(conn, job);
      const dirs = csvFolders(opts);
      const files = await listCsvFiles(opts);
      out.push({
        jobId: job.id,
        jobName: job.name,
        status: job.status,
        folder: dirs.folder,
        processedFolder: dirs.processed,
        failedFolder: dirs.failed,
        filePattern: opts.filePattern,
        pending: files.map((f) => ({ name: f.name, size: f.size, modifiedAt: f.modifiedAt, stable: Date.now() - f.modifiedAt.getTime() >= opts.stableSeconds * 1000 })),
        error: null,
      });
    } catch (e) {
      out.push({ jobId: job.id, jobName: job.name, status: job.status, folder: null, processedFolder: null, failedFolder: null, filePattern: null, pending: [], error: describeError(e) });
    }
  }
  return out;
};

// Moves a failed file back to the inbox folder so the next run picks it up.
export const reprocessFile = async (id: number) => {
  const rec: any = await mustFind(models.etl_processed_file, id, "File record");
  if (rec.status !== "failed") throw new Error("Only failed files can be reprocessed");
  if (!rec.moved_to || !fs.existsSync(rec.moved_to)) throw new Error("The failed file is no longer in the failed folder");
  const job: any = await mustFind(models.etl_job, rec.job_id, "Job");
  const conn: any = job.source_connection_id ? await models.etl_connection.findByPk(job.source_connection_id) : null;
  const dirs = csvFolders(csvJobOptions(conn, job));
  const failedRoot = path.resolve(dirs.failed).toLowerCase();
  if (!path.resolve(rec.moved_to).toLowerCase().startsWith(failedRoot)) throw new Error("File is outside the job's failed folder");
  const dest = await moveFile(rec.moved_to, dirs.folder);
  await rec.update({ status: "requeued", moved_to: dest });
  return plain(rec);
};

// ---------- retention ----------
const policyToJson = (p: any, conns: Map<number, any>) => {
  const x = plain(p);
  return {
    id: x.id,
    name: x.name,
    connectionId: x.connection_id,
    connectionName: conns.get(x.connection_id)?.name || null,
    connectionType: conns.get(x.connection_id)?.type || null,
    schemaName: x.schema_name,
    tableName: x.table_name,
    dateColumn: x.date_column,
    textDateStyle: x.text_date_style,
    retentionDays: x.retention_days,
    batchSize: x.batch_size,
    isActive: !!x.is_active,
    cronExpression: x.cron_expression,
    legacyConfigId: x.legacy_config_id,
    lastRunAt: x.last_run_at,
    lastDeletedCount: x.last_deleted_count,
    lastStatus: x.last_status,
    lastError: x.last_error,
    cutoff: x.retention_days ? retentionCutoff(x.retention_days) : null,
  };
};

export const listRetention = async () => {
  const conns = await connectionMap();
  const rows: any[] = await models.etl_retention_policy.findAll({ order: [["name", "ASC"]] });
  return rows.map((r) => policyToJson(r, conns));
};

export const saveRetention = async (input: any, userId: number | null) => {
  if (!input.name) throw new Error("Name is required");
  if (!input.connectionId) throw new Error("Connection is required");
  if (!input.tableName || !input.dateColumn) throw new Error("Table and date column are required");
  const days = Number(input.retentionDays);
  if (!Number.isFinite(days) || days < 1) throw new Error("Retention must be at least 1 day");
  if (input.cronExpression) {
    const v = validateCron(input.cronExpression);
    if (!v.valid) throw new Error(`Invalid cron expression: ${v.message}`);
  }
  const values = {
    name: String(input.name).trim(),
    connection_id: Number(input.connectionId),
    schema_name: input.schemaName || null,
    table_name: String(input.tableName).trim(),
    date_column: String(input.dateColumn).trim(),
    text_date_style: input.textDateStyle || null,
    retention_days: Math.floor(days),
    batch_size: Math.min(100000, Math.max(100, Number(input.batchSize) || 5000)),
    is_active: !!input.isActive,
    cron_expression: input.cronExpression || "0 5 6 * * *",
    updated_by: userId,
  };
  const existing: any = input.id ? await mustFind(models.etl_retention_policy, Number(input.id), "Retention policy") : null;
  const saved: any = existing ? await existing.update(values) : await models.etl_retention_policy.create({ ...values, created_by: userId });
  await syncRetentionSchedule(saved);
  return policyToJson(saved, await connectionMap());
};

export const deleteRetention = async (id: number) => {
  const p: any = await mustFind(models.etl_retention_policy, id, "Retention policy");
  await removeRetentionSchedule(id);
  await p.destroy();
  return true;
};

export const previewRetentionPolicy = async (input: any) => {
  const policy = input.id && !input.tableName ? await mustFind(models.etl_retention_policy, Number(input.id), "Retention policy") : {
    connection_id: Number(input.connectionId),
    schema_name: input.schemaName || null,
    table_name: input.tableName,
    date_column: input.dateColumn,
    text_date_style: input.textDateStyle || null,
    retention_days: Number(input.retentionDays),
  };
  return previewRetention(policy);
};

export const runRetentionNow = async (id: number) => {
  await mustFind(models.etl_retention_policy, id, "Retention policy");
  return enqueueRetention(id);
};

export const importRetention = (connectionId: number, userId: number | null) => importLegacyRetention(connectionId, userId);

// ---------- catalog / status ----------
export const catalog = () => ({
  connectorTypes: CONNECTOR_TYPES,
  loadStrategies: LOAD_STRATEGIES,
  csvStrategies: CSV_STRATEGIES,
  transforms: TRANSFORM_CATALOG,
  templateVariables: TEMPLATE_VARIABLES,
  schedulePresets: SCHEDULE_PRESETS,
  presets: listPresets(),
  timezone: etlConfig.timezone,
  defaultBatchSize: etlConfig.defaultBatchSize,
  allowedCsvRoots: etlConfig.allowedCsvRoots,
});

export const systemStatus = async () => ({
  scheduler: await schedulerStatus(),
  cacheBridge: { ...(await cacheBridgeHealth()), process: cacheBridgeProcessInfo() },
  secretKeyConfigured: !!process.env.ETL_SECRET_KEY,
});

export const cronCheck = (expr: string, tz?: string | null) => validateCron(expr, tz);

export const installMoiPresets = async (input: any, userId: number | null) =>
  installPresets({ ...input, projectId: await resolveProjectId(input.projectId) }, userId);
