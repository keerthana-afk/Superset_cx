/**
 * Reads Superset-native charts and dashboards (built in Superset itself and
 * brought in through Import) into the CX formats, so CX can render them.
 *
 *  - chart  : Superset form_data (`params`)    → CX ChartSpec
 *  - layout : Superset `position_json` grid    → CX dashboard layout
 *  - filters: Superset native filter config    → CX dashboard filters
 *
 * Conversion is strict: anything that cannot be reproduced faithfully (custom
 * SQL filters, unsupported chart types, ...) returns null instead of a chart
 * that would silently show different numbers. Nothing is written back; when a
 * user saves the chart or dashboard in CX it is stored in the CX format.
 */
import { ChartSpec, FilterOp, FilterSpec, MetricSpec, TimeGrain, VizType, metricLabel, normalizeSpec } from "./chart-spec";

/** A report tab; `parentId` makes it a sub-tab (two levels, like Superset's nested tabs). */
export type DashboardTab = { id: string; title: string; parentId?: string };

export type LayoutItem = {
  i: string;
  type: "chart" | "text";
  chartId?: number;
  text?: string;
  title?: string;
  tabId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
type DashFilter = { id: string; label: string; column: string; datasetId: number; multi?: boolean };

class Unsupported extends Error {}
const fail = (why: string): never => {
  throw new Unsupported(why);
};

const parse = (v: any) => {
  if (v && typeof v === "object") return v;
  try {
    return v ? JSON.parse(v) : {};
  } catch {
    return {};
  }
};

const IDENT = /^[A-Za-z_][A-Za-z0-9_$]*$/;
/** A dataset column name such as "15 Min Interval": words and spaces, no SQL syntax. */
const PLAIN_NAME = /^[A-Za-z0-9_][A-Za-z0-9_ $%#.-]*$/;

/**
 * Column reference: "col", or an adhoc column pointing at a dataset column
 * ({ sqlExpression: "Mapped Skillset", label: "Skillset" }), with its display label.
 */
function columnRef(c: any): { name: string; label?: string } {
  if (typeof c === "string" && c) return { name: c };
  if (c && typeof c === "object") {
    const expr = String(c.sqlExpression ?? c.column_name ?? "").trim();
    const label = c.label && String(c.label) !== expr ? String(c.label) : undefined;
    if (expr && (IDENT.test(expr) || c.isColumnReference || PLAIN_NAME.test(expr))) return { name: expr, label };
    if (c.column_name) return { name: String(c.column_name), label };
  }
  return fail("custom SQL column");
}
const columnName = (c: any) => columnRef(c).name;

const AGG = ["COUNT", "COUNT_DISTINCT", "SUM", "AVG", "MIN", "MAX"];

function metric(m: any): MetricSpec {
  if (typeof m === "string") {
    return m.toLowerCase() === "count" ? { type: "count", label: "count" } : { type: "saved", name: m };
  }
  const label = m?.hasCustomLabel && m?.label ? String(m.label) : undefined;
  if (m?.expressionType === "SIMPLE") {
    const agg = String(m.aggregate || "").toUpperCase();
    if (!AGG.includes(agg)) fail(`aggregate ${agg}`);
    const col = m.column?.column_name;
    if (!col) fail("metric without column");
    return { type: "simple", column: String(col), aggregate: agg as any, label };
  }
  if (m?.expressionType === "SQL" && m.sqlExpression) {
    return { type: "sql", sql: String(m.sqlExpression), label: String(m.label || m.sqlExpression) };
  }
  return fail("unknown metric");
}

const FILTER_OPS: FilterOp[] = ["==", "!=", ">", "<", ">=", "<=", "IN", "NOT IN", "LIKE", "ILIKE", "IS NULL", "IS NOT NULL"];
const GRAINS: TimeGrain[] = ["PT1M", "PT1H", "P1D", "P1W", "P1M", "P3M", "P1Y"];

/** WHERE filters + the temporal range (column, range) from adhoc_filters. */
function filters(fd: any) {
  const out: FilterSpec[] = [];
  let temporal: { column: string; range: string } | null = null;
  for (const f of fd.adhoc_filters || []) {
    if (f?.clause && f.clause !== "WHERE") fail("HAVING filter");
    if (f?.expressionType !== "SIMPLE") fail("custom SQL filter");
    const op = String(f.operator || "").toUpperCase() === "TEMPORAL_RANGE" ? "TEMPORAL_RANGE" : String(f.operator || "");
    const column = columnName(f.subject);
    if (op === "TEMPORAL_RANGE") {
      if (f.comparator && f.comparator !== "No filter") temporal = { column, range: String(f.comparator) };
      continue;
    }
    if (!FILTER_OPS.includes(op as FilterOp)) fail(`filter operator ${op}`);
    out.push({ column, op: op as FilterOp, ...(f.comparator !== undefined && f.comparator !== null ? { value: f.comparator } : {}) });
  }
  // Legacy charts keep the time range at the top level.
  if (!temporal && fd.time_range && fd.time_range !== "No filter" && fd.granularity_sqla) {
    temporal = { column: columnName(fd.granularity_sqla), range: String(fd.time_range) };
  }
  return { list: out, temporal };
}

function numberFormat(fmt: any): Record<string, any> {
  const f = String(fmt || "");
  if (!f) return {};
  const precision = /\.(\d+)([f%])$/.exec(f);
  const decimals = precision ? { decimalPlaces: Math.min(Number(precision[1]), 20) } : {};
  if (f.endsWith("%")) return { numberFormat: "percent", ...decimals };
  if (f.includes("$")) return { numberFormat: "currency", currency: "USD", ...decimals };
  if (f.endsWith("d") || precision?.[0] === ".0f") return { numberFormat: "integer" };
  if (precision?.[2] === "f") return { numberFormat: "float", ...decimals };
  if (f === "SMART_NUMBER" || /s$/.test(f)) return { numberFormat: "compact" };
  return {};
}

const XY: Record<string, VizType> = {
  echarts_timeseries_line: "line",
  echarts_timeseries_smooth: "line",
  echarts_timeseries_step: "line",
  line: "line",
  echarts_timeseries_bar: "bar",
  bar: "bar",
  dist_bar: "bar",
  echarts_area: "area",
  area: "area",
  echarts_timeseries_scatter: "scatter",
};

/** Superset table column_config → CX per-column options (format, alignment). */
function tableColumnOptions(fd: any, renamed: Record<string, string>) {
  const out: Record<string, any> = {};
  for (const [column, cfg] of Object.entries<any>(parse(fd.column_config))) {
    const o: Record<string, any> = { ...numberFormat(cfg?.d3NumberFormat) };
    if (["left", "center", "right"].includes(cfg?.horizontalAlign)) o.align = cfg.horizontalAlign;
    if (Object.keys(o).length) out[column] = o;
  }
  for (const [column, label] of Object.entries(renamed)) out[column] = { ...out[column], label };
  return out;
}

/**
 * Superset keeps `time_grain_sqla` in form data even when the X-axis is a text column
 * (e.g. "interval_30"), where it is ignored. Only a temporal axis gets a time grain.
 */
function isTemporalAxis(fd: any, column: string): boolean {
  const lookup = fd.temporal_columns_lookup;
  if (lookup && typeof lookup === "object") return !!lookup[column];
  // Without the lookup, keep the grain; the query layer drops it for non-date columns.
  return true;
}

function convert(fd: any, datasetId: number): ChartSpec {
  const vt = String(fd.viz_type || "");
  const { list: where, temporal } = filters(fd);
  const opts: Record<string, any> = { ...numberFormat(fd.y_axis_format || fd.number_format) };
  if (fd.show_legend === false) opts.showLegend = false;
  if (fd.show_value || fd.show_labels) opts.showLabels = true;

  const base = { datasetId, filters: where, rowLimit: Number(fd.row_limit) || 1000, options: opts };
  const timeOnly = temporal ? { column: temporal.column, grain: null, range: temporal.range } : null;

  if (vt === "big_number_total" || vt === "big_number") {
    if (fd.force_timestamp_formatting) opts.numberFormat = "date";
    if (typeof fd.time_format === "string") opts.dateFormat = fd.time_format;
    return { ...base, vizType: "big_number", metrics: [metric(fd.metric)], time: timeOnly };
  }

  if (vt === "pie") {
    const groupby = (fd.groupby || []).map(columnName);
    if (groupby.length !== 1) fail("pie needs exactly one dimension");
    return { ...base, vizType: fd.donut ? "donut" : "pie", dimensions: groupby, metrics: [metric(fd.metric)], time: timeOnly };
  }

  if (vt === "table") {
    if (fd.query_mode === "raw" || (!fd.metrics?.length && fd.all_columns?.length)) {
      const cols = (fd.all_columns || []).map(columnName);
      const order = (fd.order_by_cols || []).map((o: any) => parse(o)).find((o: any) => Array.isArray(o));
      return {
        ...base,
        vizType: "table",
        metrics: [],
        rawColumns: cols,
        time: timeOnly,
        sort: order ? { by: String(order[0]), desc: order[1] === false } : null,
      };
    }
    const metrics = (fd.metrics || []).map(metric);
    const sortBy = fd.timeseries_limit_metric ? metric(fd.timeseries_limit_metric) : null;
    const refs = (fd.groupby || []).map(columnRef);
    const renamed = Object.fromEntries(refs.filter((r: any) => r.label).map((r: any) => [r.name, r.label]));
    const tableColumns = tableColumnOptions(fd, renamed);
    if (Object.keys(tableColumns).length) opts.tableColumns = tableColumns;
    // Superset's totals row re-runs every metric over all rows (right for %, averages and time strings).
    if (fd.show_totals) Object.assign(opts, { showTableTotal: true, tableTotalType: "overall" });
    return {
      ...base,
      vizType: "table",
      dimensions: refs.map((r: any) => r.name),
      metrics,
      time: timeOnly,
      sort: sortBy ? { by: metricLabel(sortBy), desc: fd.order_desc !== false } : null,
    };
  }

  if (XY[vt]) {
    let viz = XY[vt];
    if (viz === "bar" && fd.orientation === "horizontal") viz = "hbar";
    if (fd.stack) opts.stacked = true;
    if (viz === "line" || viz === "scatter") {
      if (fd.markerEnabled) opts.markerSize = Math.min(Math.max(Number(fd.markerSize) || 6, 2), 20);
      if (viz === "line" && fd.area) opts.areaOpacity = Math.min(Math.max(Number(fd.opacity) || 0.2, 0.05), 1);
    }
    if (typeof fd.x_axis_time_format === "string") opts.dateFormat = fd.x_axis_time_format;
    const metrics = (fd.metrics || []).map(metric);
    const groupby = (fd.groupby || []).map(columnName);
    const grain = fd.time_grain_sqla || null;
    if (grain && !GRAINS.includes(grain)) fail(`time grain ${grain}`);

    // Axis: x_axis (ECharts) or granularity_sqla (legacy time-series).
    const xRaw = fd.x_axis ?? (vt === "dist_bar" ? null : fd.granularity_sqla);
    let time: ChartSpec["time"] = timeOnly;
    let dimensions: string[] = [];
    let series: string | null = null;

    if (vt === "dist_bar") {
      dimensions = groupby;
      series = (fd.columns || []).map(columnName)[0] || null;
    } else if (xRaw && grain && isTemporalAxis(fd, columnName(xRaw))) {
      const x = columnName(xRaw);
      if (temporal && temporal.column !== x) fail("time range on a different column than the axis");
      time = { column: x, grain, range: temporal?.range || null };
      series = groupby[0] || null;
      if (groupby.length > 1) fail("more than one series column");
    } else if (xRaw) {
      dimensions = [columnName(xRaw)];
      series = groupby[0] || null;
      if (groupby.length > 1) fail("more than one series column");
    } else {
      fail("chart without an x axis");
    }

    // x_axis_sort: a metric label or the axis label; without one Superset sorts by the axis.
    let sort: ChartSpec["sort"] = null;
    if (!time?.grain && dimensions.length) {
      const byMetric = fd.x_axis_sort && metrics.find((m: MetricSpec) => metricLabel(m) === fd.x_axis_sort);
      sort = { by: byMetric ? metricLabel(byMetric) : dimensions[0], desc: fd.x_axis_sort_asc === false };
    }
    return { ...base, vizType: viz, dimensions, series, metrics, time, sort };
  }

  return fail(`chart type ${vt}`);
}

/** Dataset id from the chart row or its params ("12__table"). */
export function nativeDatasetId(params: any, datasourceId?: any): number {
  const id = Number(datasourceId);
  if (id > 0) return id;
  const m = /^(\d+)__/.exec(String(parse(params)?.datasource || ""));
  return m ? Number(m[1]) : 0;
}

/** CX spec for a Superset-native chart, or null when it can't be reproduced. */
export function specFromNative(params: any, datasourceId?: any): ChartSpec | null {
  const fd = parse(params);
  const datasetId = nativeDatasetId(fd, datasourceId);
  if (!fd?.viz_type || !datasetId) return null;
  try {
    return normalizeSpec(convert(fd, datasetId));
  } catch {
    return null;
  }
}

/** Why a native chart can't be shown (for the UI), or null when it can. */
export function nativeUnsupportedReason(params: any, datasourceId?: any): string | null {
  const fd = parse(params);
  try {
    normalizeSpec(convert(fd, nativeDatasetId(fd, datasourceId)));
    return null;
  } catch (e: any) {
    return e?.message || "unsupported";
  }
}

// ── dashboard layout ──────────────────────────────────────────────────────
const SUPERSET_UNIT_PX = 8; // GRID_BASE_UNIT
const CX_ROW_PX = 52; // ROW_HEIGHT 40 + margin 12

const toH = (height: any) => Math.max(2, Math.min(40, Math.round(((Number(height) || 50) * SUPERSET_UNIT_PX) / CX_ROW_PX)));

/**
 * Converts the Superset component tree to a 12-column grid for each report tab.
 * Widgets outside tabs stay in the shared dashboard grid.
 */
export function layoutFromPosition(position: any): { items: LayoutItem[]; tabs: DashboardTab[] } {
  const pos = parse(position);
  const items: LayoutItem[] = [];
  const tabs: DashboardTab[] = [];
  const visited = new Set<string>();
  const width = (id: string, available: number, fallback = available) =>
    Math.max(1, Math.min(available, Number(pos[id]?.meta?.width) || fallback));

  const walk = (id: string, x: number, y: number, w: number, tab?: DashboardTab): number => {
    const c = pos[id];
    if (!c || visited.has(id)) return 0;
    visited.add(id);
    const children: string[] = Array.isArray(c.children) ? c.children : [];
    switch (c.type) {
      case "ROW": {
        let offset = 0;
        let height = 0;
        let tallest = 0;
        for (const child of children) {
          const childWidth = width(child, w, 4);
          if (offset + childWidth > w) {
            height += tallest;
            offset = 0;
            tallest = 0;
          }
          tallest = Math.max(tallest, walk(child, x + offset, y + height, childWidth, tab));
          offset += childWidth;
        }
        return height + tallest;
      }
      case "COLUMN": {
        // Widgets inside a column fill its width (their own `width` is ignored by Superset too).
        return children.reduce((height, child) => height + walk(child, x, y + height, w, tab), 0);
      }
      case "TAB": {
        const label = String(c.meta?.text || c.meta?.defaultText || "").trim() || `Tab ${tabs.length + 1}`;
        // Superset nests tabs freely; CX keeps two levels and flattens anything deeper into the sub-tab title.
        const next: DashboardTab = !tab
          ? { id, title: label }
          : tab.parentId
            ? { id, title: `${tab.title} / ${label}`, parentId: tab.parentId }
            : { id, title: label, parentId: tab.id };
        tabs.push(next);
        children.reduce((top, child) => top + walk(child, 0, top, width(child, 12), next), 0);
        return 0;
      }
      case "CHART": {
        const chartId = Number(c.meta?.chartId);
        if (!(chartId > 0)) return 0;
        const h = toH(c.meta?.height);
        items.push({ i: id, type: "chart", chartId, title: c.meta?.sliceNameOverride || undefined, tabId: tab?.id, x, y, w, h });
        return h;
      }
      case "MARKDOWN":
      case "HEADER": {
        const text = c.meta?.code || c.meta?.text;
        if (!text || id === "HEADER_ID") return 0;
        const h = c.type === "HEADER" ? 2 : toH(c.meta?.height);
        items.push({ i: id, type: "text", text: String(text), tabId: tab?.id, x, y, w, h });
        return h;
      }
      default:
        return children.reduce((height, child) => height + walk(child, x, y + height, width(child, w), tab), 0);
    }
  };

  const height = walk("ROOT_ID", 0, 0, 12);
  walk("GRID_ID", 0, height, 12);
  return { items, tabs };
}

/** Native "Value" filters → CX dashboard filters (time filters are skipped). */
export function filtersFromNative(jsonMetadata: any): DashFilter[] {
  const meta = parse(jsonMetadata);
  return (meta.native_filter_configuration || [])
    .filter((f: any) => f?.filterType === "filter_select" && f.targets?.[0]?.column?.name && Number(f.targets[0].datasetId) > 0)
    .map((f: any) => ({
      id: String(f.id),
      label: String(f.name || f.targets[0].column.name),
      column: String(f.targets[0].column.name),
      datasetId: Number(f.targets[0].datasetId),
      multi: f.controlValues?.multiSelect !== false,
    }));
}
