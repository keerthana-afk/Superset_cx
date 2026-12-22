/**
 * BI Studio service: all Superset entities (databases, datasets, SQL Lab,
 * charts, dashboards) exposed in CX-shaped objects. Superset is the storage
 * and query engine; CX owns the UI, the chart spec and the dashboard layout.
 */
import { GraphQLError } from "graphql";
import { ss } from "./superset-api";
import { datasetWhere } from "./row-rules";
import {
  ChartSpec,
  FilterSpec,
  TIME_AXIS_LABEL,
  buildChartParams,
  buildQueryContext,
  metricLabel,
  normalizeFilters,
  normalizeSpec,
  readSpecFromParams,
} from "./chart-spec";
import { DashboardTab, LayoutItem, filtersFromNative, layoutFromPosition, nativeDatasetId, nativeUnsupportedReason, specFromNative } from "./superset-native";
import {
  DashboardActor,
  RoleGrant,
  dashboardAccess,
  dashboardForbidden as forbidden,
  dashboardPolicies,
  dashboardUuid,
  getDashboardPolicy,
  saveDashboardPolicy,
} from "./dashboard-permissions";
import { assignedDashboardIds, dashboardRules, historicalFolders, userDashboardIds } from "./report-access";
import { requiredFilters, reportRules } from "../report-rls";

async function securityFilters(datasetId: number, rules: ReturnType<typeof reportRules>) {
  if (!rules.length) return [];
  const dataset = await datasets.getCached(datasetId);
  return requiredFilters(rules, dataset.columns.map((column: any) => column.name));
}

const bad = (msg: string) => new GraphQLError(msg, { extensions: { code: "BAD_USER_INPUT" } });

const parseJson = (v: any, fallback: any = null) => {
  if (v && typeof v === "object") return v;
  try {
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};

const paging = (page?: number | null, pageSize?: number | null) => ({
  page: Math.max(Number(page) || 0, 0),
  page_size: Math.min(Math.max(Number(pageSize) || 50, 1), 500),
});

// ═════════════════════════════════════════════════════════════════════════
// Databases (data source connections)
// ═════════════════════════════════════════════════════════════════════════
const MASKED_PASSWORD = "XXXXXXXXXX";
const DRIVERS: Record<string, string> = {
  postgresql: "postgresql+psycopg2",
  mysql: "mysql+pymysql",
  mssql: "mssql+pymssql",
};

function buildSqlalchemyUri(input: any, isUpdate: boolean): string {
  if (input.sqlalchemyUri) return String(input.sqlalchemyUri).trim();
  const driver = DRIVERS[input.engine];
  if (!driver) throw bad("Choose a database engine (postgresql, mysql or mssql) or provide a SQLAlchemy URI");
  if (!input.host || !input.database) throw bad("Host and database name are required");
  const user = encodeURIComponent(input.username || "");
  const rawPass = input.password ? String(input.password) : isUpdate ? MASKED_PASSWORD : "";
  const pass = rawPass === MASKED_PASSWORD ? rawPass : encodeURIComponent(rawPass);
  const auth = user ? `${user}${pass ? `:${pass}` : ""}@` : "";
  const port = input.port ? `:${Number(input.port)}` : "";
  return `${driver}://${auth}${input.host}${port}/${encodeURIComponent(input.database)}`;
}

const mapDatabase = (d: any) => ({
  id: d.id,
  name: d.database_name,
  backend: d.backend,
  allowDml: !!d.allow_dml,
  exposeInSqlLab: d.expose_in_sqllab !== false,
  changedOn: d.changed_on_delta_humanized,
  sqlalchemyUri: d.sqlalchemy_uri, // password is masked by Superset
});

export const databases = {
  async list() {
    const res = await ss.get("/api/v1/database/", {
      page: 0,
      page_size: 500,
      order_column: "database_name",
      order_direction: "asc",
    });
    return (res?.result || []).map(mapDatabase);
  },

  async get(id: number) {
    const res = await ss.get(`/api/v1/database/${id}`);
    return mapDatabase({ id, ...(res?.result || {}) });
  },

  async test(input: any) {
    const uri = buildSqlalchemyUri(input, !!input.id);
    await ss.post("/api/v1/database/test_connection/", {
      database_name: input.name || "test",
      sqlalchemy_uri: uri,
    });
    return { success: true, message: "Connection successful" };
  },

  async save(id: number | null | undefined, input: any) {
    if (!input?.name) throw bad("Connection name is required");
    const body = {
      database_name: String(input.name).trim(),
      sqlalchemy_uri: buildSqlalchemyUri(input, !!id),
      expose_in_sqllab: true,
      allow_dml: !!input.allowDml,
      allow_run_async: false,
    };
    const res = id ? await ss.put(`/api/v1/database/${id}`, body) : await ss.post("/api/v1/database/", body);
    return databases.get(Number(id || res?.id));
  },

  async remove(id: number) {
    await ss.del(`/api/v1/database/${id}`);
    return true;
  },

  async schemas(id: number) {
    const res = await ss.get(`/api/v1/database/${id}/schemas/`);
    return (res?.result || []) as string[];
  },

  async tables(id: number, schema: string) {
    const res = await ss.get(`/api/v1/database/${id}/tables/`, { schema_name: schema, force: false });
    return (res?.result || []).map((t: any) => ({ name: t.value, type: t.type }));
  },
};

// ═════════════════════════════════════════════════════════════════════════
// Datasets
// ═════════════════════════════════════════════════════════════════════════
const mapDatasetRow = (d: any) => ({
  id: d.id,
  name: d.table_name,
  schema: d.schema,
  kind: d.kind || (d.sql ? "virtual" : "physical"),
  databaseId: d.database?.id,
  databaseName: d.database?.database_name,
  description: d.description,
  changedOn: d.changed_on_delta_humanized,
});

const datasetCache = new Map<number, { at: number; value: any }>();

export const datasets = {
  async list(search?: string | null, page?: number | null, pageSize?: number | null) {
    const res = await ss.get("/api/v1/dataset/", {
      ...paging(page, pageSize),
      order_column: "changed_on_delta_humanized",
      order_direction: "desc",
      ...(search ? { filters: [{ col: "table_name", opr: "ct", value: search }] } : {}),
    });
    return { count: res?.count || 0, items: (res?.result || []).map(mapDatasetRow) };
  },

  async get(id: number) {
    const res = await ss.get(`/api/v1/dataset/${id}`);
    const d = res?.result || {};
    const value = {
      ...mapDatasetRow({ id, ...d }),
      sql: d.sql || null,
      columns: (d.columns || []).map((c: any) => ({
        name: c.column_name,
        type: c.type,
        isTemporal: !!c.is_dttm,
        verboseName: c.verbose_name,
        groupable: c.groupby !== false,
        filterable: c.filterable !== false,
      })),
      metrics: (d.metrics || []).map((m: any) => ({
        name: m.metric_name,
        expression: m.expression,
        verboseName: m.verbose_name,
      })),
      mainTemporalColumn: d.main_dttm_col || null,
    };
    datasetCache.set(id, { at: Date.now(), value });
    return value;
  },

  async getCached(id: number) {
    const hit = datasetCache.get(id);
    if (hit && Date.now() - hit.at < 60_000) return hit.value;
    return datasets.get(id);
  },

  async save(id: number | null | undefined, input: any) {
    if (id) {
      const body: any = {};
      if (input.name !== undefined) body.table_name = String(input.name).trim();
      if (input.description !== undefined) body.description = input.description;
      if (input.sql !== undefined) body.sql = input.sql;
      await ss.put(`/api/v1/dataset/${id}`, body);
      if (input.sql !== undefined) await ss.put(`/api/v1/dataset/${id}/refresh`);
      datasetCache.delete(Number(id));
      return datasets.get(Number(id));
    }
    if (!input?.databaseId) throw bad("Select a database");
    if (!input?.name) throw bad("Dataset name / table is required");
    const res = await ss.post("/api/v1/dataset/", {
      database: Number(input.databaseId),
      schema: input.schema || null,
      table_name: String(input.name).trim(),
      ...(input.sql ? { sql: String(input.sql) } : {}),
    });
    if (input.description) await ss.put(`/api/v1/dataset/${res.id}`, { description: input.description });
    return datasets.get(Number(res.id));
  },

  async refresh(id: number) {
    await ss.put(`/api/v1/dataset/${id}/refresh`);
    datasetCache.delete(id);
    return true;
  },

  async remove(id: number) {
    await ss.del(`/api/v1/dataset/${id}`);
    datasetCache.delete(id);
    return true;
  },
};

// ═════════════════════════════════════════════════════════════════════════
// SQL Lab
// ═════════════════════════════════════════════════════════════════════════
export async function runSql(databaseId: number, sql: string, schema?: string | null, limit?: number | null) {
  if (!sql?.trim()) throw bad("SQL is empty");
  const res = await ss.post("/api/v1/sqllab/execute/", {
    database_id: Number(databaseId),
    sql,
    schema: schema || null,
    runAsync: false,
    select_as_cta: false,
    queryLimit: Math.min(Math.max(Number(limit) || 1000, 1), 10000),
    client_id: Math.random().toString(36).slice(2, 12),
    tab: "CX SQL Lab",
    expand_data: true,
  });
  if (res?.status === "failed" || res?.errors?.length) {
    throw bad(res?.errors?.[0]?.message || res?.error || "Query failed");
  }
  return {
    columns: (res?.columns || []).map((c: any) => ({ name: c.column_name || c.name, type: c.type })),
    rows: res?.data || [],
    rowCount: (res?.data || []).length,
    limitReached: !!res?.query?.limitingFactor && res.query.limitingFactor !== "NOT_LIMITED",
    executedSql: res?.query?.executedSql || sql,
  };
}

// ═════════════════════════════════════════════════════════════════════════
// Charts
// ═════════════════════════════════════════════════════════════════════════
/** CX spec of a chart: its own cx_spec, or one read from Superset-native settings. */
const resolveSpec = (params: any, datasourceId?: any) => withDataset(readSpecFromParams(params), params, datasourceId) || specFromNative(params, datasourceId);

/** The chart's own dataset (rewritten by Superset on import) wins over the copy inside cx_spec. */
function withDataset(spec: any, params: any, datasourceId?: any) {
  if (!spec) return spec;
  const ds = nativeDatasetId(params, datasourceId);
  return ds > 0 && ds !== spec.datasetId ? { ...spec, datasetId: ds } : spec;
}

/** CX user who created the chart (Superset only sees the shared service account). */
const chartOwnerId = (params: any): number | null => {
  const id = Number(parseJson(params, {})?.cx_owner?.id);
  return id > 0 ? id : null;
};

const mapChartRow = (c: any, actorId?: number | null) => {
  const own = withDataset(readSpecFromParams(c.params), c.params, c.datasource_id);
  const spec = own || specFromNative(c.params, c.datasource_id);
  const ownerId = chartOwnerId(c.params);
  return {
    id: c.id,
    ownerId,
    mine: !!actorId && ownerId === Number(actorId),
    name: c.slice_name,
    description: c.description,
    vizType: spec?.vizType || c.viz_type,
    datasetId: spec?.datasetId || nativeDatasetId(c.params, c.datasource_id) || null,
    datasetName: c.datasource_name_text,
    cxManaged: !!spec,
    // Built in Superset itself (e.g. imported); shown through the native → CX conversion.
    native: !own,
    unsupportedReason: spec ? null : nativeUnsupportedReason(c.params, c.datasource_id),
    changedOn: c.changed_on_delta_humanized,
    dashboards: (c.dashboards || []).map((d: any) => ({ id: d.id, title: d.dashboard_title })),
  };
};

/** Runs a spec through Superset and returns rows in a renderer-friendly shape. */
async function executeSpec(rawSpec: ChartSpec, extraFilters: FilterSpec[], includeSql: boolean, actor: DashboardActor) {
  const spec = await withValidTimeAxis(rawSpec);
  const ctx = buildQueryContext(spec, extraFilters);
  const where = await datasetWhere(spec.datasetId, actor);
  for (const query of ctx.queries) query.extras.where = where;
  const res = await ss.post("/api/v1/chart/data", ctx);
  const r = res?.result?.[0] || {};
  if (r.error) throw bad(r.error);
  const columns: string[] = r.colnames || [];
  return {
    columns,
    columnTypes: await withTemporalTypes(spec.datasetId, columns, r.coltypes || []),
    rows: r.data || [],
    rowCount: r.rowcount ?? (r.data || []).length,
    metricLabels: (spec.metrics || []).map(metricLabel),
    timeAxis: (ctx.queries[0].columns as any[]).some((c) => c?.label === TIME_AXIS_LABEL) ? TIME_AXIS_LABEL : null,
    sql: includeSql ? r.query || null : null,
    totals: await overallTotals(spec, ctx),
    spec,
  };
}

const TEMPORAL_TYPE = 2; // Superset GenericDataType.TEMPORAL

/**
 * A time grain on a non-date column (e.g. a text interval) truncates every value to
 * NULL. Use such a column as a plain X-axis instead (covers charts saved that way).
 */
async function withValidTimeAxis(spec: ChartSpec): Promise<ChartSpec> {
  const column = spec.time?.column;
  if (!column || !spec.time?.grain) return spec;
  if ((await temporalColumnNames(spec.datasetId)).has(column)) return spec;
  const dimensions = spec.dimensions || [];
  return {
    ...spec,
    time: { ...spec.time, grain: null },
    dimensions: dimensions.includes(column) ? dimensions : [column, ...dimensions],
  };
}

/** Names of the dataset's date/time columns (is_dttm). */
async function temporalColumnNames(datasetId: number | null | undefined): Promise<Set<string>> {
  if (!datasetId) return new Set();
  const ds = await datasets.getCached(datasetId).catch(() => null);
  return new Set((ds?.columns || []).filter((c: any) => c.isTemporal).map((c: any) => c.name));
}

/**
 * Superset types result columns from the data, so a DATE column of e.g. SQL Server
 * comes back as STRING with epoch-millisecond values. Trust the dataset instead.
 */
async function withTemporalTypes(datasetId: number | null | undefined, columns: string[], types: number[]) {
  const temporal = await temporalColumnNames(datasetId);
  return columns.map((c, i) => (temporal.has(c) ? TEMPORAL_TYPE : types[i]));
}

/**
 * Superset-style table totals: the same query without GROUP BY, so every metric
 * (percentages, averages, formatted durations) is recalculated over all rows.
 */
async function overallTotals(spec: ChartSpec, ctx: ReturnType<typeof buildQueryContext>) {
  const o: any = spec.options || {};
  if (spec.vizType !== "table" || !o.showTableTotal || o.tableTotalType !== "overall" || !(spec.metrics || []).length) return null;
  const query = { ...ctx.queries[0], columns: [], orderby: [], row_limit: 1 };
  const res = await ss.post("/api/v1/chart/data", { ...ctx, queries: [query] });
  const r = res?.result?.[0] || {};
  if (r.error) throw bad(r.error);
  return r.data?.[0] || null;
}

/** Keeps only dashboard filters whose column exists in the chart's dataset. */
async function applicableFilters(spec: ChartSpec, filters: FilterSpec[]) {
  if (!filters.length) return [];
  const ds = await datasets.getCached(spec.datasetId);
  const names = new Set((ds.columns || []).map((c: any) => c.name));
  return filters.filter((f) => names.has(f.column));
}

const DEFAULT_WIDGET_SIZE: Record<string, { w: number; h: number }> = {
  big_number: { w: 3, h: 4 },
  table: { w: 12, h: 9 },
  pie: { w: 4, h: 8 },
  donut: { w: 4, h: 8 },
};

export type ChartActor = { userId?: number | null; email?: string | null };

export const charts = {
  async list(search?: string | null, datasetId?: number | null, page?: number | null, pageSize?: number | null, actor?: ChartActor) {
    const filters: any[] = [];
    if (search) filters.push({ col: "slice_name", opr: "ct", value: search });
    if (datasetId) filters.push({ col: "datasource_id", opr: "eq", value: Number(datasetId) });
    const res = await ss.get("/api/v1/chart/", {
      ...paging(page, pageSize),
      order_column: "changed_on_delta_humanized",
      order_direction: "desc",
      columns: [
        "id",
        "slice_name",
        "description",
        "viz_type",
        "params",
        "datasource_id",
        "datasource_name_text",
        "changed_on_delta_humanized",
        "dashboards.id",
        "dashboards.dashboard_title",
      ],
      ...(filters.length ? { filters } : {}),
    });
    return { count: res?.count || 0, items: (res?.result || []).map((c: any) => mapChartRow(c, actor?.userId)) };
  },

  async get(id: number, actor?: ChartActor) {
    const res = await ss.get(`/api/v1/chart/${id}`);
    const c = res?.result || {};
    return {
      ...mapChartRow({ id, ...c }, actor?.userId),
      spec: resolveSpec(c.params, c.datasource_id),
    };
  },

  /**
   * Saves a chart. Optional `input.dashboard` ({ id } of an existing dashboard
   * or { title } for a new one) also places the chart on that dashboard, like
   * Superset's "Save → Add to dashboard".
   */
  async save(id: number | null | undefined, input: any, actor?: ChartActor) {
    if (!input?.name?.trim()) throw bad("Chart name is required");
    const spec = normalizeSpec(input.spec);
    const target = input.dashboard || null;
    const targetId = Number(target?.id) > 0 ? Number(target.id) : null;
    const targetTitle = String(target?.title || "").trim();
    if (target && !targetId && !targetTitle) throw bad("Choose a dashboard or enter a name for a new one");

    // Keep the original creator when overwriting; stamp the current user on new charts.
    let owner: any = actor?.userId ? { id: Number(actor.userId), email: actor.email || null } : null;
    if (id) {
      const prev = await ss.get(`/api/v1/chart/${id}`).catch(() => null);
      owner = parseJson(prev?.result?.params, {})?.cx_owner || owner;
    }
    const body: any = {
      slice_name: input.name.trim(),
      description: input.description || null,
      viz_type: buildChartParams(spec).viz_type,
      datasource_id: spec.datasetId,
      datasource_type: "table",
      params: JSON.stringify({ ...buildChartParams(spec), ...(owner ? { cx_owner: owner } : {}) }),
      query_context: JSON.stringify(buildQueryContext(spec)),
      query_context_generation: true,
    };
    const res = id ? await ss.put(`/api/v1/chart/${id}`, body) : await ss.post("/api/v1/chart/", body);
    const chartId = Number(id || res?.id);
    const dashboardId = target
      ? await dashboards.addChart({ id: targetId, title: targetTitle }, chartId, spec.vizType)
      : null;
    return { ...(await charts.get(chartId, actor)), savedToDashboardId: dashboardId };
  },

  async remove(id: number) {
    await ss.del(`/api/v1/chart/${id}`);
    return true;
  },

  async preview(rawSpec: any, actor: DashboardActor) {
    return executeSpec(normalizeSpec(rawSpec), [], true, actor);
  },

  async data(id: number, rawFilters: any, includeSql: boolean, actor: DashboardActor, rules: ReturnType<typeof reportRules> = [], ranges: {column: string; range: string}[] = []) {
    const chart = await charts.get(id);
    if (!chart.spec) throw bad(`BI Studio cannot render this imported chart: ${chart.unsupportedReason || chart.vizType || "unsupported configuration"}`);
    const spec = normalizeSpec(chart.spec);
    for (const { column, range } of ranges) {
      const dates = await temporalColumnNames(spec.datasetId);
      const name = column || spec.time?.column || (dates.size === 1 ? [...dates][0] : undefined);
      if (!name || !dates.has(name)) continue;
      if (spec.time) spec.time.range = null;
      if (range) {
        const [start, end] = range.split(" : ");
        rawFilters = [...rawFilters, { column: name, op: ">=", value: start }, { column: name, op: "<", value: end }];
      }
    }
    const extra = await applicableFilters(spec, normalizeFilters(rawFilters));
    const mandatory = await securityFilters(spec.datasetId, rules);
    return executeSpec(spec, [...extra, ...mandatory], includeSql, actor);
  },
};

// ═════════════════════════════════════════════════════════════════════════
// Dashboards
// ═════════════════════════════════════════════════════════════════════════
type DashFilter = { id: string; label: string; column: string; datasetId: number; multi?: boolean;
  range?: boolean; preset?: string; scope?: number[]; description?: string; required?: boolean;
  sort?: string; search?: string; initial?: string };

function normalizeTabs(input: any): DashboardTab[] {
  const tabs = new Map<string, DashboardTab>();
  for (const tab of Array.isArray(input) ? input : []) {
    const id = String(tab?.id || "").trim();
    const title = String(tab?.title || "").trim();
    const parentId = String(tab?.parentId || "").trim();
    if (id && title && !tabs.has(id)) tabs.set(id, { id, title, ...(parentId && parentId !== id ? { parentId } : {}) });
  }
  // Two levels only: a sub-tab's parent must be an existing top-level tab.
  const topLevel = new Set([...tabs.values()].filter((t) => !t.parentId || !tabs.has(t.parentId)).map((t) => t.id));
  return [...tabs.values()].map(({ parentId, ...tab }) => (parentId && topLevel.has(parentId) ? { ...tab, parentId } : tab));
}

/** Tabs that hold widgets: sub-tabs, and top-level tabs without sub-tabs. */
const firstLeafTab = (tabs: DashboardTab[]) => {
  const top = tabs.find((t) => !t.parentId);
  return top && (tabs.find((t) => t.parentId === top.id) || top);
};

function normalizeLayout(input: any, tabs: DashboardTab[]): LayoutItem[] {
  const tabIds = new Set(tabs.map(({ id }) => id));
  // Widgets on a tab that has sub-tabs move into its first sub-tab, above that sub-tab's own widgets.
  const firstChild = new Map<string, string>();
  for (const t of tabs) if (t.parentId && !firstChild.has(t.parentId)) firstChild.set(t.parentId, t.id);
  const raw: any[] = Array.isArray(input) ? input : [];
  const shift = new Map<string, number>();
  for (const it of raw) {
    const child = firstChild.get(it?.tabId);
    if (child) shift.set(child, Math.max(shift.get(child) || 0, (Number(it?.y) || 0) + (Number(it?.h) || 5)));
  }
  return raw.map((original: any, idx: number) => {
    const child = firstChild.get(original?.tabId);
    const it = child
      ? { ...original, tabId: child }
      : shift.has(original?.tabId) ? { ...original, y: (Number(original?.y) || 0) + shift.get(original.tabId)! } : original;
    const type = it?.type === "text" ? "text" : "chart";
    const chartId = Number(it?.chartId);
    if (type === "chart" && !(chartId > 0)) throw bad("Dashboard contains a widget without a chart");
    return {
      i: String(it?.i || `w${idx}`),
      type,
      ...(type === "chart" ? { chartId } : { text: String(it?.text || "") }),
      title: it?.title ? String(it.title) : undefined,
      tabId: tabIds.has(it?.tabId) ? it.tabId : undefined,
      x: Math.max(0, Math.min(11, Number(it?.x) || 0)),
      y: Math.max(0, Number(it?.y) || 0),
      w: Math.max(1, Math.min(12, Number(it?.w) || 6)),
      h: Math.max(1, Math.min(40, Number(it?.h) || 5)),
    };
  });
}

/** Custom dashboard CSS: plain text, no external imports, bounded size. */
function normalizeCss(input: any): string {
  return String(input ?? "").replace(/@import[^;]*;?/gi, "").replace(/<\/?style/gi, "").slice(0, 20000).trim();
}

function normalizeDashFilters(input: any): DashFilter[] {
  return (Array.isArray(input) ? input : [])
    .filter((f: any) => (f?.column && Number(f?.datasetId) > 0) ||
      (f?.range === true && f.datasetId === 0 && f.column === ""))
    .map((f: any, idx: number) => ({
      id: String(f.id || `f${idx}`),
      label: String(f.label || f.column),
      column: String(f.column),
      datasetId: Number(f.datasetId),
      multi: f.multi !== false,
      range: f.range === true,
      preset: ["off", "today", "week", "month"].includes(f.preset) ? f.preset : "yesterday",
      scope: Array.isArray(f.scope) ? f.scope.map(Number).filter(Number.isInteger) : [],
      description: String(f.description || ""),
      required: !!f.required,
      initial: String(f.initial || ""),
      sort: String(f.sort || "auto"),
      search: String(f.search || ""),
    }));
}

/** Superset-compatible position_json (+ the CX layout, which is the source of truth). */
function buildPositionJson(
  title: string,
  layout: LayoutItem[],
  tabs: DashboardTab[],
  filters: DashFilter[],
  chartNames: Map<number, string>,
  description: string | null,
  css = "",
) {
  const pos: any = {
    DASHBOARD_VERSION_KEY: "v2",
    ROOT_ID: { type: "ROOT", id: "ROOT_ID", children: ["GRID_ID"] },
    GRID_ID: { type: "GRID", id: "GRID_ID", children: [], parents: ["ROOT_ID"] },
    HEADER_ID: { id: "HEADER_ID", type: "HEADER", meta: { text: title } },
  };
  const gridPath = ["ROOT_ID", "GRID_ID"];
  let r = 0;
  const addRows = (layoutItems: LayoutItem[], parents: string[]) => {
    const rows = new Map<number, LayoutItem[]>();
    for (const it of [...layoutItems].sort((a, b) => a.y - b.y || a.x - b.x)) {
      if (!rows.has(it.y)) rows.set(it.y, []);
      rows.get(it.y)!.push(it);
    }
    for (const items of rows.values()) {
      const rowId = `ROW-cx${r++}`;
      pos[parents[parents.length - 1]].children.push(rowId);
      pos[rowId] = {
        type: "ROW",
        id: rowId,
        children: [],
        parents,
        meta: { background: "BACKGROUND_TRANSPARENT" },
      };
      for (const it of items) {
        const type = it.type === "chart" ? "CHART" : "MARKDOWN";
        const id = `${type}-cx${it.i}`;
        pos[rowId].children.push(id);
        const content = it.type === "chart"
          ? { chartId: it.chartId, sliceName: chartNames.get(it.chartId!) || "", sliceNameOverride: it.title }
          : { code: it.text || "" };
        pos[id] = {
          type,
          id,
          children: [],
          parents: [...parents, rowId],
          meta: { width: it.w, height: it.h * 10, ...content },
        };
      }
    }
  };
  addRows(layout.filter((it) => !it.tabId), gridPath);
  // TABS → TAB → (rows, nested TABS → TAB → rows), as Superset stores nested tabs.
  const addTabs = (parentTabId: string | undefined, parents: string[], key: string) => {
    const level = tabs.filter((t) => t.parentId === parentTabId);
    if (!level.length) return;
    const tabsId = `TABS-cx${key}`;
    const tabsPath = [...parents, tabsId];
    pos[parents[parents.length - 1]].children.push(tabsId);
    pos[tabsId] = { type: "TABS", id: tabsId, children: [], parents, meta: {} };
    for (const tab of level) {
      const idx = tabs.indexOf(tab);
      const tabId = `TAB-cx${idx}`;
      pos[tabsId].children.push(tabId);
      pos[tabId] = { type: "TAB", id: tabId, children: [], parents: tabsPath, meta: { text: tab.title, defaultText: tab.title } };
      addRows(layout.filter((it) => it.tabId === tab.id), [...tabsPath, tabId]);
      addTabs(tab.id, [...tabsPath, tabId], String(idx));
    }
  };
  addTabs(undefined, gridPath, "");
  // `type`/`id`/`children` keep Superset's own export/import code happy: it
  // assumes every object in position_json is a layout node.
  pos.CX_LAYOUT = { type: "CX_LAYOUT", id: "CX_LAYOUT", children: [], version: 2, items: layout, tabs, filters, description, ...(css ? { css } : {}) };
  return pos;
}

/**
 * CX filters mirrored as Superset native filters. Superset's export/import
 * rewrites their dataset references (id ↔ uuid), which keeps CX filters valid
 * when a dashboard is imported into another Superset.
 */
function nativeFilterMirror(filters: DashFilter[]) {
  return filters.map((f) => ({
    id: f.id,
    name: f.label,
    type: "NATIVE_FILTER",
    filterType: f.range ? "filter_time" : "filter_select",
    targets: f.datasetId ? [{ datasetId: f.datasetId, column: { name: f.column } }] : [{}],
    controlValues: { multiSelect: f.multi !== false, enableEmptyFilter: false },
    defaultDataMask: { filterState: {}, extraFormData: {} },
    cascadeParentIds: [],
    scope: { rootPath: ["ROOT_ID"], excluded: [] },
    chartsInScope: [],
    description: f.description || "",
    cx: true,
  }));
}

/** Keys every Superset 4.x–6.x accepts in dashboard json_metadata. */
const BASE_META_KEYS = [
  "native_filter_configuration", "chart_configuration", "global_chart_configuration", "timed_refresh_immune_slices",
  "filter_scopes", "expanded_slices", "refresh_frequency", "default_filters", "stagger_refresh", "stagger_time",
  "color_scheme", "color_namespace", "positions", "label_colors", "shared_label_colors", "map_label_colors",
  "color_scheme_domain", "cross_filters_enabled", "filter_bar_orientation", "native_filter_migration",
];

/** json_metadata with the CX filter mirror, keeping Superset's other settings. */
function mergeJsonMetadata(existing: any, filters: DashFilter[], strict = false) {
  let meta = parseJson(existing, {}) || {};
  // Files from a newer Superset can carry keys this Superset rejects.
  if (strict) meta = Object.fromEntries(Object.entries(meta).filter(([k]) => BASE_META_KEYS.includes(k)));
  return JSON.stringify({ ...meta, native_filter_configuration: nativeFilterMirror(filters) });
}

/** POST/PUT a dashboard; retries with only the standard json_metadata keys if Superset rejects unknown ones. */
async function writeDashboard(id: number | null, body: any, existingMeta: any, filters: DashFilter[]) {
  const send = (b: any) => (id ? ss.put(`/api/v1/dashboard/${id}`, b) : ss.post("/api/v1/dashboard/", b));
  try {
    return await send({ ...body, json_metadata: mergeJsonMetadata(existingMeta, filters) });
  } catch (err: any) {
    if (!/json_metadata/i.test(err?.message || "")) throw err;
    return send({ ...body, json_metadata: mergeJsonMetadata(existingMeta, filters, true) });
  }
}

/**
 * IDs inside CX_LAYOUT are not rewritten by Superset's import, but the CHART
 * nodes and native filters next to it are. Prefer those, so a dashboard
 * exported from one Superset works after importing into another.
 */
function remapCxIds(pos: any, jsonMetadata: any, items: any[], filters: any[]) {
  const native = new Map<string, any>(
    ((parseJson(jsonMetadata, {}) || {}).native_filter_configuration || []).map((f: any) => [String(f.id), f]),
  );
  return {
    items: items.map((it: any) => {
      const node = pos?.[`CHART-cx${it?.i}`];
      const cid = Number(node?.meta?.chartId);
      return it?.type !== "text" && cid > 0 ? { ...it, chartId: cid } : it;
    }),
    filters: filters.map((f: any) => {
      const ds = Number(native.get(String(f?.id))?.targets?.[0]?.datasetId);
      return ds > 0 ? { ...f, datasetId: ds } : f;
    }),
  };
}

const mapDashboardRow = (d: any) => ({
  id: d.id,
  title: d.dashboard_title,
  published: !!d.published,
  slug: d.slug,
  changedOn: d.changed_on_delta_humanized,
  owners: (d.owners || []).map((o: any) => `${o.first_name || ""} ${o.last_name || ""}`.trim()),
});

async function setChartDashboards(chartId: number, mutate: (ids: Set<number>) => void) {
  const res = await ss.get(`/api/v1/chart/${chartId}`);
  const ids = new Set<number>((res?.result?.dashboards || []).map((d: any) => Number(d.id)));
  const before = ids.size + [...ids].join(",");
  mutate(ids);
  if (ids.size + [...ids].join(",") !== before) {
    await ss.put(`/api/v1/chart/${chartId}`, { dashboards: [...ids] });
  }
}

const manager: DashboardActor = { canManage: true };

async function dashboardRecord(id: number) {
  return (await ss.get(`/api/v1/dashboard/${id}`)).result;
}

function csvCell(value: unknown) {
  let cell = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "");
  if (typeof value !== "number" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(cell)) cell = "'" + cell;
  return '"' + cell.replace(/"/g, '""') + '"';
}

export const dashboards = {
  async list(actor: DashboardActor, publishedOnly: boolean, search?: string | null, page?: number | null, pageSize?: number | null) {
    const filters: any[] = [];
    if (search) filters.push({ col: "dashboard_title", opr: "ct", value: search });
    if (!actor.canManage || publishedOnly) filters.push({ col: "published", opr: "eq", value: true });
    const listPage = (index: number, size: number) => ss.get("/api/v1/dashboard/", {
      page: index,
      page_size: size,
      order_column: "changed_on_delta_humanized",
      order_direction: "desc",
      ...(filters.length ? { filters } : {}),
    });
    const { page: index, page_size: size } = paging(page, pageSize);
    const policies = actor.canManage ? null : await dashboardPolicies();
    // Viewers only see dashboards assigned to their role in Report Settings.
    const assigned = actor.canManage ? null : new Set([
      ...await assignedDashboardIds(actor.roleId), ...await userDashboardIds(actor.userId)
    ]);
    if (!policies?.size && !assigned) {
      const res = await listPage(index, size);
      return { count: res?.count || 0, items: (res?.result || []).map(mapDashboardRow) };
    }

    // Apply grants before calculating the viewer's total and page boundaries.
    let count = 0;
    const items: ReturnType<typeof mapDashboardRow>[] = [];
    const batchSize = 100;
    for (let batch = 0; ; batch++) {
      const res = await listPage(batch, batchSize);
      for (const row of res.result || []) {
        if (assigned && !assigned.has(Number(row.id))) continue;
        const grants = policies?.get(dashboardUuid(row.uuid)) ?? null;
        if (!dashboardAccess(actor, grants).canView) continue;
        if (count >= index * size && items.length < size) items.push(mapDashboardRow(row));
        count++;
      }
      if (!(res.result?.length) || (batch + 1) * batchSize >= res.count) break;
    }
    return { count, items };
  },

  /**
   * Historical Report page: published dashboards the user may open, grouped by
   * the Report Settings folders (viewers: their role's folders; managers: all).
   * Dashboards in no folder are returned in `other`.
   */
  async reportFolders(actor: DashboardActor) {
    const [visible, folders] = await Promise.all([
      dashboards.list(actor, !actor.canManage, null, 0, 100),
      historicalFolders(actor.canManage ? null : actor.roleId ?? -1, actor.userId),
    ]);
    for (let page = 1; visible.items.length < visible.count; page++) {
      const next = await dashboards.list(actor, !actor.canManage, null, page, 100);
      if (!next.items.length) break;
      visible.items.push(...next.items);
    }
    const byId = new Map<number, any>(visible.items.map((d: any) => [Number(d.id), d]));
    const filed = new Set<number>();
    const tree = folders
      .map((f) => {
        const items = [...new Set(f.dashboardIds)].filter((id) => byId.has(id)).map((id) => byId.get(id));
        items.forEach((d) => filed.add(Number(d.id)));
        return { id: f.id, name: f.name, description: f.description, color: f.color, dashboards: items };
      });
    return {
      folders: tree,
      other: visible.items.filter((d: any) => d.published && !filed.has(Number(d.id))),
      canManage: actor.canManage,
    };
  },

  async get(id: number, actor: DashboardActor) {
    const dash = await dashboardDefinition(id, actor);
    const chartRes = await ss.get(`/api/v1/dashboard/${id}/charts`).catch(() => ({ result: [] }));
    // Date filters show their values as dates (values themselves stay as Superset returns them).
    const filters = await Promise.all((dash.access.canFilter ? dashboardControls(dash.filters) : []).map(async (f: DashFilter) =>
      ({ ...f, defaults: f.range ? defaultDates(f.preset) : f.initial ? [f.initial] : [],
        temporal: (await temporalColumnNames(f.datasetId)).has(f.column) })));
    return {
      ...dash,
      rules: undefined,
      actor: undefined,
      filters,
      charts: (chartRes?.result || []).map((c: any) => ({
        id: c.id,
        name: c.slice_name,
        vizType: resolveSpec(c.form_data)?.vizType || c.form_data?.viz_type,
      })),
    };
  },

  async permissions(id: number) {
    const d = await dashboardRecord(id);
    const grants = await getDashboardPolicy(dashboardUuid(d.uuid));
    return { restricted: grants !== null, grants: grants ?? [] };
  },

  async savePermissions(id: number, restricted: boolean, grants: RoleGrant[]) {
    const d = await dashboardRecord(id);
    await saveDashboardPolicy(dashboardUuid(d.uuid), restricted, grants);
    return true;
  },

  async save(id: number | null | undefined, input: any) {
    const title = String(input?.title || "").trim();
    if (!title) throw bad("Dashboard title is required");
    const tabs = normalizeTabs(input.tabs);
    const layout = normalizeLayout(input.layout, tabs);
    const filters = normalizeDashFilters(input.filters);

    const chartIds = [...new Set(layout.filter((l) => l.type === "chart").map((l) => l.chartId!))];
    const chartNames = new Map<number, string>();
    for (const cid of chartIds) {
      const c = await ss.get(`/api/v1/chart/${cid}`).catch(() => null);
      if (!c) throw bad(`Chart ${cid} no longer exists`);
      chartNames.set(cid, c.result?.slice_name || "");
    }

    let previousChartIds: number[] = [];
    let existingMeta: any = null;
    if (id) {
      const prev = await dashboardDefinition(Number(id), manager);
      previousChartIds = prev.layout.filter((l: any) => l.type === "chart").map((l: any) => l.chartId);
      existingMeta = (await ss.get(`/api/v1/dashboard/${id}`))?.result?.json_metadata;
    }

    const body: any = {
      dashboard_title: title,
      published: !!input.published,
      position_json: JSON.stringify(
        buildPositionJson(title, layout, tabs, filters, chartNames, input.description ? String(input.description) : null, normalizeCss(input.css)),
      ),
    };
    const res = await writeDashboard(id ? Number(id) : null, body, existingMeta, filters);
    const dashId = Number(id || res?.id);

    // Keep Superset's chart ↔ dashboard relation in sync with the CX layout.
    for (const cid of chartIds) await setChartDashboards(cid, (ids) => ids.add(dashId));
    for (const cid of previousChartIds.filter((c) => !chartIds.includes(c))) {
      await setChartDashboards(cid, (ids) => ids.delete(dashId)).catch(() => undefined);
    }
    return dashboards.get(dashId, manager);
  },

  /**
   * Places a chart at the bottom of an existing dashboard (first tab, if it has
   * tabs) or creates a new draft dashboard holding it. Returns the dashboard id.
   */
  async addChart(target: { id?: number | null; title?: string | null }, chartId: number, vizType: string) {
    const size = DEFAULT_WIDGET_SIZE[vizType] || { w: 6, h: 7 };
    if (!target.id) {
      const created = await dashboards.save(null, {
        title: target.title,
        published: false,
        tabs: [],
        filters: [],
        layout: [{ i: `c${chartId}`, type: "chart", chartId, x: 0, y: 0, ...size }],
      });
      return Number(created.id);
    }
    const dash = await dashboardDefinition(Number(target.id), manager);
    if (dash.layout.some((it) => it.type === "chart" && it.chartId === chartId)) return Number(target.id);
    const tabId = firstLeafTab(dash.tabs)?.id;
    const y = dash.layout.filter((it) => it.tabId === tabId).reduce((m, it) => Math.max(m, it.y + it.h), 0);
    const taken = new Set(dash.layout.map((it) => it.i));
    let key = `c${chartId}`;
    for (let n = 2; taken.has(key); n++) key = `c${chartId}_${n}`;
    await dashboards.save(Number(target.id), {
      title: dash.title,
      description: dash.description,
      published: dash.published,
      tabs: dash.tabs,
      filters: dash.filters,
      css: dash.css,
      layout: [...dash.layout, { i: key, type: "chart", chartId, tabId, x: 0, y, ...size }],
    });
    return Number(target.id);
  },

  async remove(id: number) {
    await ss.del(`/api/v1/dashboard/${id}`);
    return true;
  },

  /** Chart data in a dashboard context — the only data path for viewers. */
  async chartData(dashboardId: number, chartId: number, rawFilters: unknown, actor: DashboardActor) {
    const dash = await dashboardDefinition(dashboardId, actor);
    return readDashboardChart(dash, chartId, rawFilters, actor.canManage);
  },

  async downloadChart(dashboardId: number, chartId: number, rawFilters: unknown, actor: DashboardActor) {
    const dash = await dashboardDefinition(dashboardId, actor);
    if (!dash.access.canDownload) throw forbidden("You don't have permission to download data from this dashboard");
    const { columns, rows } = await readDashboardChart(dash, chartId, rawFilters, false);
    return [columns.map(csvCell).join(","), ...rows.map((row: Record<string, unknown>) =>
      columns.map((column: string) => csvCell(row[column])).join(","),
    )].join("\r\n");
  },

  /** Distinct values for a dashboard filter control. */
  async filterValues(dashboardId: number, filterId: string, search: string | null | undefined, actor: DashboardActor) {
    const dash = await dashboardDefinition(dashboardId, actor);
    if (!dash.access.canFilter) throw forbidden("You don't have permission to use filters on this dashboard");
    const f = dash.filters.find((x: DashFilter) => x.id === filterId);
    if (!f || f.range) throw bad("Unknown value filter");
    // Dates newest first (today at the top); everything else A → Z.
    const ascending = f.sort === "asc" || (f.sort === "auto" && !(await temporalColumnNames(f.datasetId)).has(f.column));
    const count = { expressionType: "SQL", sqlExpression: "COUNT(*)", label: "count" };
    const res = await ss.post("/api/v1/chart/data", {
      datasource: { id: f.datasetId, type: "table" },
      force: false,
      queries: [
        {
          columns: [f.column],
          extras: { where: await datasetWhere(f.datasetId, actor) },
          metrics: [count],
          filters: [
            ...(await securityFilters(f.datasetId, dash.rules)).map(({ column, op, value }) => ({ col: column, op, val: value })),
            ...[search, f.search].filter(Boolean).map(term => ({ col: f.column, op: "ILIKE", val: `%${term}%` })),
          ],
          orderby: f.sort === "none" ? [] : [[f.sort?.startsWith("count") ? count : f.column, ascending || f.sort === "countAsc"]],
          row_limit: 1000,
        },
      ],
      result_format: "json",
      result_type: "full",
    });
    return (res?.result?.[0]?.data || []).map((r: any) => r[f.column]).filter((v: any) => v !== null && v !== undefined);
  },
};

async function dashboardDefinition(id: number, actor: DashboardActor) {
  const d = await dashboardRecord(id);
  if (!d.published && !actor.canManage) throw forbidden();
  const grants = actor.canManage ? null : await getDashboardPolicy(dashboardUuid(d.uuid));
  const access = dashboardAccess(actor, grants);
  if (!access.canView) throw forbidden();
  const rules = actor.canManage ? [] : await dashboardRules(id, actor.roleId, actor.userId);
  const pos = parseJson(d.position_json, {});
  const cx = pos?.CX_LAYOUT;
  const { items, tabs, filters } = cx
    ? { ...remapCxIds(pos, d.json_metadata, cx.items || [], cx.filters || []), tabs: normalizeTabs(cx.tabs) }
    : { ...layoutFromPosition(pos), filters: filtersFromNative(d.json_metadata) };
  return {
    ...mapDashboardRow({ id, ...d }),
    description: cx?.description || d.description || null,
    // CX dashboard CSS (Superset's own `css` targets Superset's markup, so it is not reused).
    css: typeof cx?.css === "string" ? cx.css : "",
    layout: normalizeLayout(items, tabs),
    tabs,
    filters: normalizeDashFilters(filters),
    native: !cx,
    rules,
    actor,
    access,
  };
}

async function readDashboardChart(
  dash: Awaited<ReturnType<typeof dashboardDefinition>>,
  chartId: number,
  rawFilters: unknown,
  includeSql: boolean,
) {
  if (!dash.layout.some((item) => item.type === "chart" && item.chartId === chartId)) {
    throw forbidden("Chart is not part of this dashboard");
  }
  if (rawFilters != null && !Array.isArray(rawFilters)) throw bad("Invalid dashboard filters");
  if (rawFilters?.length && !dash.access.canFilter) {
    throw forbidden("You don't have permission to use filters on this dashboard");
  }
  const definitions = dashboardControls(dash.filters);
  const filters: FilterSpec[] = [];
  const ranges: {column: string; range: string}[] = [];
  const input = (rawFilters ?? []) as any[];
  const matches = (f: DashFilter, item: any) => item?.id ? f.id === item.id : !f.range && f.column === item?.column;
  if (input.some(item => !definitions.some(f => matches(f, item)))) throw bad("Unknown dashboard filter");
  for (const f of definitions) {
    if (f.scope?.length && !f.scope.includes(chartId)) continue;
    const item = input.find(i => matches(f, i));
    const value = item ? item.value : f.range ? defaultDates(f.preset) : f.initial ? [f.initial] : [];
    if (!Array.isArray(value) || (f.required && !value.some(v => String(v).trim())) ||
        value.some(v => !["string", "number", "boolean"].includes(typeof v))) throw bad("Invalid dashboard filter");
    if (f.range) {
      if (value.length && (value.length !== 2 || value.some(v => typeof v !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isFinite(Date.parse(v)) ||
          new Date(v).toISOString().slice(0, 10) !== v) || value[0] >= value[1])) throw bad("Invalid date range");
      ranges.push({ column: f.column, range: value.join(" : ") });
    } else if (value.length) {
      if ((item && item.op !== "IN") || (f.multi === false && value.length > 1)) throw bad("Invalid dashboard filter");
      filters.push({ column: f.column, op: "IN", value });
    }
  }
  return charts.data(chartId, filters, includeSql, dash.actor, dash.rules, ranges);
}

function dashboardControls(filters: DashFilter[]): DashFilter[] {
  if (filters.some(f => f.range)) return filters;
  return [{ id: "__date", range: true, column: "", datasetId: 0, label: "Date range" }, ...filters];
}

function defaultDates(preset = "yesterday") {
  if (preset === "off") return [];
  const now = new Date();
  const day = (offset: number) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset)).toISOString().slice(0, 10);
  return preset === "today" ? [day(0), day(1)] : [day(preset === "week" ? -7 : preset === "month" ? -30 : -1), day(0)];
}


/**
 * Makes CX dashboards safe for Superset's exporter: older CX dashboards stored
 * CX_LAYOUT without `type` (crashes the export) and without the native filter
 * mirror (filters would point at the wrong dataset after import).
 */
export async function prepareDashboardsForExport(ids: number[]) {
  for (const id of ids) {
    const d = (await ss.get(`/api/v1/dashboard/${id}`))?.result;
    if (!d) continue;
    const pos = parseJson(d.position_json, {}) || {};
    const cx = pos.CX_LAYOUT;
    if (!cx) continue;
    const filters = normalizeDashFilters(cx.filters || []);
    const meta = parseJson(d.json_metadata, {}) || {};
    const mirrored = (meta.native_filter_configuration || []).filter((f: any) => f?.cx).length === filters.length;
    if (cx.type === "CX_LAYOUT" && mirrored) continue;
    pos.CX_LAYOUT = { ...cx, type: "CX_LAYOUT", id: "CX_LAYOUT", children: [] };
    await writeDashboard(id, { position_json: JSON.stringify(pos) }, d.json_metadata, filters);
  }
}
