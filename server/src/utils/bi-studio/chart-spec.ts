/**
 * CX chart specification ("cx_spec") and its translation to a Superset
 * /api/v1/chart/data query context.
 *
 * The spec is owned by CX: it is what the CX chart builder edits and what the
 * CX renderer draws. It is persisted inside the Superset chart's `params`
 * (metadata DB) under the key `cx_spec`, so Superset stays the single store.
 */
import { GraphQLError } from "graphql";

export type VizType =
  | "bar"
  | "hbar"
  | "line"
  | "area"
  | "scatter"
  | "pie"
  | "donut"
  | "table"
  | "big_number";

export type Aggregate = "COUNT" | "COUNT_DISTINCT" | "SUM" | "AVG" | "MIN" | "MAX";

export type MetricSpec =
  | { type: "count"; label?: string }
  | { type: "simple"; column: string; aggregate: Aggregate; label?: string }
  | { type: "sql"; sql: string; label: string }
  | { type: "saved"; name: string; label?: string };

export type FilterOp =
  | "=="
  | "!="
  | ">"
  | "<"
  | ">="
  | "<="
  | "IN"
  | "NOT IN"
  | "LIKE"
  | "ILIKE"
  | "IS NULL"
  | "IS NOT NULL";

export type FilterSpec = { column: string; op: FilterOp; value?: any };

export type TimeGrain = "PT1M" | "PT1H" | "P1D" | "P1W" | "P1M" | "P3M" | "P1Y";

export type ChartSpec = {
  vizType: VizType;
  datasetId: number;
  dimensions?: string[];
  series?: string | null;
  metrics?: MetricSpec[];
  filters?: FilterSpec[];
  time?: { column?: string | null; grain?: TimeGrain | null; range?: string | null } | null;
  rawColumns?: string[];
  rowLimit?: number;
  sort?: { by?: string | null; desc?: boolean } | null;
  options?: Record<string, any>;
};

const VIZ_TYPES: VizType[] = ["bar", "hbar", "line", "area", "scatter", "pie", "donut", "table", "big_number"];
const AGGREGATES: Aggregate[] = ["COUNT", "COUNT_DISTINCT", "SUM", "AVG", "MIN", "MAX"];
export const FILTER_OPS: FilterOp[] = ["==", "!=", ">", "<", ">=", "<=", "IN", "NOT IN", "LIKE", "ILIKE", "IS NULL", "IS NOT NULL"];
const GRAINS: TimeGrain[] = ["PT1M", "PT1H", "P1D", "P1W", "P1M", "P3M", "P1Y"];
const TIME_AXIS_VIZ: VizType[] = ["bar", "line", "area", "scatter", "table"];
const TREND_VIZ: VizType[] = ["line", "area", "scatter"];
const MAX_ROWS = 50000;

/** Superset viz_type stored alongside cx_spec (informational only). */
export const SUPERSET_VIZ: Record<VizType, string> = {
  bar: "echarts_timeseries_bar",
  hbar: "echarts_timeseries_bar",
  line: "echarts_timeseries_line",
  area: "echarts_area",
  scatter: "echarts_timeseries_scatter",
  pie: "pie",
  donut: "pie",
  table: "table",
  big_number: "big_number_total",
};

const bad = (msg: string) => new GraphQLError(msg, { extensions: { code: "BAD_USER_INPUT" } });

const str = (v: any) => (typeof v === "string" ? v.trim() : "");

/** Validates and normalises an untrusted spec coming from the client. */
export function normalizeSpec(input: any): ChartSpec {
  if (!input || typeof input !== "object") throw bad("Chart spec is required");
  const vizType = input.vizType as VizType;
  if (!VIZ_TYPES.includes(vizType)) throw bad(`Unsupported chart type: ${input.vizType}`);
  const datasetId = Number(input.datasetId);
  if (!Number.isInteger(datasetId) || datasetId <= 0) throw bad("Select a dataset");

  const metrics: MetricSpec[] = (Array.isArray(input.metrics) ? input.metrics : []).map((m: any) => {
    switch (m?.type) {
      case "count":
        return { type: "count", label: str(m.label) || "count" };
      case "simple": {
        if (!str(m.column)) throw bad("Metric column is required");
        if (!AGGREGATES.includes(m.aggregate)) throw bad(`Unsupported aggregate: ${m.aggregate}`);
        return { type: "simple", column: str(m.column), aggregate: m.aggregate, label: str(m.label) || undefined };
      }
      case "sql":
        if (!str(m.sql)) throw bad("Custom SQL metric is empty");
        return { type: "sql", sql: str(m.sql), label: str(m.label) || str(m.sql) };
      case "saved":
        if (!str(m.name)) throw bad("Saved metric name is required");
        return { type: "saved", name: str(m.name), label: str(m.label) || undefined };
      default:
        throw bad(`Unsupported metric type: ${m?.type}`);
    }
  });

  const filters = normalizeFilters(input.filters);
  const time = input.time && typeof input.time === "object"
    ? {
        column: str(input.time.column) || null,
        grain: GRAINS.includes(input.time.grain) ? input.time.grain : null,
        range: str(input.time.range) || null,
      }
    : null;

  const spec: ChartSpec = {
    vizType,
    datasetId,
    dimensions: (Array.isArray(input.dimensions) ? input.dimensions : []).map(str).filter(Boolean),
    series: str(input.series) || null,
    metrics,
    filters,
    time,
    rawColumns: (Array.isArray(input.rawColumns) ? input.rawColumns : []).map(str).filter(Boolean),
    rowLimit: Math.min(Math.max(Number(input.rowLimit) || 1000, 1), MAX_ROWS),
    sort: input.sort ? { by: str(input.sort.by) || null, desc: input.sort.desc !== false } : null,
    options: input.options && typeof input.options === "object" ? input.options : {},
  };

  const isRawTable = spec.vizType === "table" && spec.metrics!.length === 0;
  if (!isRawTable && spec.metrics!.length === 0) throw bad("Add at least one metric");
  if (isRawTable && spec.rawColumns!.length === 0 && spec.dimensions!.length === 0) {
    throw bad("Select at least one column for the table");
  }
  return spec;
}

export function normalizeFilters(input: any): FilterSpec[] {
  return (Array.isArray(input) ? input : [])
    .filter((f: any) => f && str(f.column))
    .map((f: any) => {
      if (!FILTER_OPS.includes(f.op)) throw bad(`Unsupported filter operator: ${f.op}`);
      const multi = f.op === "IN" || f.op === "NOT IN";
      const nullary = f.op === "IS NULL" || f.op === "IS NOT NULL";
      let value = nullary ? undefined : f.value;
      if (multi) value = (Array.isArray(value) ? value : [value]).filter((v: any) => v !== undefined && v !== "");
      return { column: str(f.column), op: f.op, value };
    })
    .filter((f) => !(Array.isArray(f.value) && f.value.length === 0));
}

export function metricLabel(m: MetricSpec): string {
  switch (m.type) {
    case "count":
      return m.label || "count";
    case "simple":
      return m.label || `${m.aggregate}(${m.column})`;
    case "sql":
      return m.label;
    case "saved":
      return m.label || m.name;
  }
}

function toSupersetMetric(m: MetricSpec): any {
  const label = metricLabel(m);
  switch (m.type) {
    case "count":
      return { expressionType: "SQL", sqlExpression: "COUNT(*)", label };
    case "simple":
      return { expressionType: "SIMPLE", column: { column_name: m.column }, aggregate: m.aggregate, label };
    case "sql":
      return { expressionType: "SQL", sqlExpression: m.sql, label };
    case "saved":
      return m.name;
  }
}

export const TIME_AXIS_LABEL = "__timestamp";

/**
 * Builds the /api/v1/chart/data payload.
 * @param extraFilters dashboard-level filters (already validated against the dataset)
 */
export function buildQueryContext(spec: ChartSpec, extraFilters: FilterSpec[] = []) {
  const isRawTable = spec.vizType === "table" && (spec.metrics || []).length === 0;
  const useTimeAxis =
    !!spec.time?.column && !!spec.time?.grain && TIME_AXIS_VIZ.includes(spec.vizType) && !isRawTable;

  const columns: any[] = [];
  if (useTimeAxis) {
    columns.push({
      timeGrain: spec.time!.grain,
      columnType: "BASE_AXIS",
      sqlExpression: spec.time!.column,
      label: TIME_AXIS_LABEL,
      expressionType: "SQL",
    });
  }
  if (isRawTable) {
    columns.push(...(spec.rawColumns!.length ? spec.rawColumns! : spec.dimensions!));
  } else {
    columns.push(...(spec.dimensions || []));
    if (spec.series && !(spec.dimensions || []).includes(spec.series)) columns.push(spec.series);
  }

  const filters: any[] = [...(spec.filters || []), ...extraFilters].map((f) => ({
    col: f.column,
    op: f.op,
    ...(f.value !== undefined ? { val: f.value } : {}),
  }));
  if (spec.time?.column && spec.time.range && spec.time.range !== "No filter") {
    filters.push({ col: spec.time.column, op: "TEMPORAL_RANGE", val: spec.time.range });
  }

  const query: any = {
    columns,
    filters,
    row_limit: spec.rowLimit || 1000,
    extras: { having: "", where: "" },
    orderby: [] as any[],
  };

  if (!isRawTable) {
    const metrics = (spec.metrics || []).map(toSupersetMetric);
    query.metrics = metrics;
    const sortLabel = spec.sort?.by;
    // Trend charts read left → right: order by the X-axis column unless a sort is chosen.
    const trendAxis = !useTimeAxis && TREND_VIZ.includes(spec.vizType) ? spec.dimensions?.[0] : undefined;
    const idx = sortLabel
      ? (spec.metrics || []).findIndex((m) => metricLabel(m) === sortLabel)
      : useTimeAxis || trendAxis ? -1 : 0;
    if (idx >= 0 && metrics[idx] !== undefined) {
      query.orderby.push([metrics[idx], !(spec.sort?.desc ?? true)]);
    } else if (sortLabel && columns.includes(sortLabel)) {
      query.orderby.push([sortLabel, !(spec.sort?.desc ?? true)]);
    } else if (!sortLabel && trendAxis) {
      query.orderby.push([trendAxis, true]);
    }
    if (spec.vizType === "big_number") query.row_limit = 1;
  } else if (spec.sort?.by) {
    query.orderby.push([spec.sort.by, !(spec.sort.desc ?? true)]);
  }

  return {
    datasource: { id: spec.datasetId, type: "table" },
    force: false,
    queries: [query],
    result_format: "json",
    result_type: "full",
  };
}

/** Superset chart `params` (form_data) carrying the CX spec. */
export function buildChartParams(spec: ChartSpec) {
  return {
    datasource: `${spec.datasetId}__table`,
    viz_type: SUPERSET_VIZ[spec.vizType],
    cx_spec: spec,
  };
}

export function readSpecFromParams(params: any): ChartSpec | null {
  try {
    const p = typeof params === "string" ? JSON.parse(params) : params;
    return p?.cx_spec || null;
  } catch {
    return null;
  }
}
