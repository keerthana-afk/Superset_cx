import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);

const DATE_FORMATS: Record<string, string> = {
  "%d/%m/%Y": "DD/MM/YYYY",
  "%m/%d/%Y": "MM/DD/YYYY",
  "%d.%m.%Y": "DD.MM.YYYY",
  "%Y-%m-%d": "YYYY-MM-DD",
  "%d %b %Y": "DD MMM YYYY",
  "%d %b": "DD MMM",
  "%b %Y": "MMM YYYY",
  "%Y": "YYYY",
  "%d/%m/%Y %H:%M": "DD/MM/YYYY HH:mm",
  "%d %b %Y %H:%M": "DD MMM YYYY HH:mm",
  "%d %b %H:%M": "DD MMM HH:mm",
  "%Y-%m-%d %H:%M:%S": "YYYY-MM-DD HH:mm:ss",
  "%d-%m-%Y %H:%M:%S": "DD-MM-YYYY HH:mm:ss",
  "%H:%M:%S": "HH:mm:ss",
  "%H:%M": "HH:mm",
  "%I:%M %p": "hh:mm A",
};

export const DATE_FORMAT_OPTIONS = [
  { value: "default", label: "Automatic" },
  ...Object.entries(DATE_FORMATS).map(([value, label]) => ({ value, label })),
];

export const SUPERSET_TEMPORAL_TYPE = 2;
export const SUPERSET_NUMERIC_TYPE = 0;
export const TIME_AXIS_LABEL = "__timestamp";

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

export type MetricSpec =
  | { type: "count"; label?: string }
  | { type: "simple"; column: string; aggregate: string; label?: string }
  | { type: "sql"; sql: string; label: string }
  | { type: "saved"; name: string; label?: string };

export type FilterSpec = { column: string; op: string; value?: any };

export type ValueFormat = {
  numberFormat?: "default" | "integer" | "float" | "compact" | "percent" | "percentValue" | "currency" | "date" | "text";
  decimalPlaces?: number;
  dateFormat?: string;
  currency?: string;
};

export type TotalType = "sum" | "avg" | "min" | "max";

export const TOTAL_TYPE_OPTIONS: { value: TotalType; label: string }[] = [
  { value: "sum", label: "Sum" },
  { value: "avg", label: "Average" },
  { value: "min", label: "Minimum" },
  { value: "max", label: "Maximum" },
];

/** Summary row of the whole table: "overall" re-runs the metrics over all rows (Superset's totals). */
export type TableTotalType = TotalType | "overall";

export const TABLE_TOTAL_OPTIONS: { value: TableTotalType; label: string }[] = [
  { value: "overall", label: "Overall (recalculate metrics)" },
  ...TOTAL_TYPE_OPTIONS,
];

export type TableColumnOptions = ValueFormat & {
  label?: string;
  total?: TotalType | "none";
  align?: "left" | "center" | "right";
};

export type ChartSpec = {
  vizType: VizType;
  datasetId: number | null;
  dimensions: string[];
  series?: string | null;
  metrics: MetricSpec[];
  filters: FilterSpec[];
  time?: { column?: string | null; grain?: string | null; range?: string | null } | null;
  rawColumns?: string[];
  rowLimit?: number;
  sort?: { by?: string | null; desc?: boolean } | null;
  options?: ValueFormat & {
    stacked?: boolean;
    showLegend?: boolean;
    showLabels?: boolean;
    tableColumns?: Record<string, TableColumnOptions>;
    showTableTotal?: boolean;
    /** Default aggregation of the summary row (per-column settings override it). */
    tableTotalType?: TableTotalType;
    /** Colour per series (metric label or breakdown value) / pie slice, e.g. { "Answered Calls": "#f97316" }. */
    seriesColors?: Record<string, string>;
    /** Line/scatter point size; 0 or unset hides line markers. */
    markerSize?: number;
    /** Line charts: fill the area under each line with this opacity. */
    areaOpacity?: number;
    /** Date format of datetime values on the X-axis, legend and pie labels. */
    axisDateFormat?: string;
  };
};

export type ChartResult = {
  columns: string[];
  columnTypes: number[];
  rows: Record<string, any>[];
  rowCount: number;
  metricLabels: string[];
  timeAxis: string | null;
  sql?: string | null;
  /** Overall totals row (metrics over all rows), when the table asks for it. */
  totals?: Record<string, any> | null;
  spec: ChartSpec;
};

export const VIZ_OPTIONS: { value: VizType; label: string; icon: string }[] = [
  { value: "bar", label: "Bar", icon: "ti ti-chart-bar" },
  { value: "hbar", label: "Horizontal Bar", icon: "ti ti-align-left" },
  { value: "line", label: "Line", icon: "ti ti-chart-line" },
  { value: "area", label: "Area", icon: "ti ti-chart-area-line" },
  { value: "scatter", label: "Scatter", icon: "ti ti-chart-dots" },
  { value: "pie", label: "Pie", icon: "ti ti-chart-pie" },
  { value: "donut", label: "Donut", icon: "ti ti-chart-donut" },
  { value: "table", label: "Table", icon: "ti ti-table" },
  { value: "big_number", label: "Big Number", icon: "ti ti-number" },
];

export const AGGREGATES = ["COUNT", "COUNT_DISTINCT", "SUM", "AVG", "MIN", "MAX"];

export const FILTER_OPS = [
  { value: "==", label: "equals" },
  { value: "!=", label: "not equals" },
  { value: ">", label: ">" },
  { value: "<", label: "<" },
  { value: ">=", label: ">=" },
  { value: "<=", label: "<=" },
  { value: "IN", label: "in" },
  { value: "NOT IN", label: "not in" },
  { value: "LIKE", label: "like" },
  { value: "ILIKE", label: "contains (ilike)" },
  { value: "IS NULL", label: "is empty" },
  { value: "IS NOT NULL", label: "is not empty" },
];

export const TIME_GRAINS = [
  { value: "PT1M", label: "Minute" },
  { value: "PT1H", label: "Hour" },
  { value: "P1D", label: "Day" },
  { value: "P1W", label: "Week" },
  { value: "P1M", label: "Month" },
  { value: "P3M", label: "Quarter" },
  { value: "P1Y", label: "Year" },
];

export const TIME_RANGES = [
  "No filter",
  "Last day",
  "Last week",
  "Last month",
  "Last quarter",
  "Last year",
  "Current day : now",
  "Current week : now",
  "Current month : now",
  "Current year : now",
];

export const emptySpec = (datasetId: number | null = null): ChartSpec => ({
  vizType: "bar",
  datasetId,
  dimensions: [],
  series: null,
  metrics: [{ type: "count", label: "count" }],
  filters: [],
  time: { column: null, grain: null, range: "No filter" },
  rawColumns: [],
  rowLimit: 1000,
  sort: { by: null, desc: true },
  options: { showLegend: true, showLabels: false, stacked: false, numberFormat: "default" },
});

export const metricLabel = (m: MetricSpec): string => {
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
};

export function formatNumber(v: any, opts?: ValueFormat): string {
  if (v === null || v === undefined || v === "") return "–";
  if (opts?.numberFormat === "date") return formatDate(v, opts.dateFormat);
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  const decimals = opts?.decimalPlaces;
  switch (opts?.numberFormat) {
    case "integer":
      return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n);
    case "float":
      return new Intl.NumberFormat(undefined, { minimumFractionDigits: decimals ?? 2, maximumFractionDigits: decimals ?? 2 }).format(n);
    case "compact":
      return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
    case "percent":
    case "percentValue":
      return new Intl.NumberFormat(undefined, {
        style: "percent",
        minimumFractionDigits: decimals ?? 0,
        maximumFractionDigits: decimals ?? (opts.numberFormat === "percentValue" ? 2 : 1),
      }).format(opts.numberFormat === "percentValue" ? n / 100 : n);
    case "currency":
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: /^[A-Z]{3}$/.test(opts.currency || "") ? opts.currency : "USD",
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(n);
    default:
      return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n);
  }
}

const TIME_FORMATS: Record<string, string> = {
  PT1M: "DD MMM HH:mm",
  PT1H: "DD MMM HH:00",
  P1D: "DD MMM YYYY",
  P1W: "DD MMM YYYY",
  P1M: "MMM YYYY",
  P3M: "MMM YYYY",
  P1Y: "YYYY",
};

function formatDate(v: string | number, dateFormat?: string, fallback = "DD MMM YYYY"): string {
  const date = dayjs.utc(typeof v === "string" && /^-?\d{11,}$/.test(v) ? Number(v) : v);
  return date.isValid() ? date.format(DATE_FORMATS[dateFormat] || fallback) : String(v);
}

/** Automatic format for raw (un-grained) datetimes: drop the time part when every value is midnight. */
function autoDateFormat(values: any[]): string {
  const hasTime = values.some((v) => {
    if (v === null || v === undefined) return false;
    const d = dayjs.utc(typeof v === "string" && /^-?\d{11,}$/.test(v) ? Number(v) : v);
    return d.isValid() && (d.hour() || d.minute() || d.second());
  });
  return hasTime ? "DD MMM YYYY HH:mm" : "DD MMM YYYY";
}

/** Table/filter default: DD/MM/YYYY, with the time when any value has one. */
export function autoTableDateFormat(values: any[]): string {
  return autoDateFormat(values) === "DD MMM YYYY" ? "DD/MM/YYYY" : "DD/MM/YYYY HH:mm:ss";
}

/** A date/time value (epoch ms or ISO string) as text; `dateFormat` is a Superset-style key or "default". */
export function formatDateValue(v: any, dateFormat?: string, fallback = "DD/MM/YYYY"): string {
  if (v === null || v === undefined || v === "") return "–";
  return formatDate(v, dateFormat && dateFormat !== "default" ? dateFormat : undefined, fallback);
}

export function formatCategory(v: any, isTime: boolean, grain?: string | null, dateFormat?: string, fallback?: string): string {
  if (v === null || v === undefined) return "(empty)";
  if (isTime) {
    const auto = fallback || TIME_FORMATS[grain || "P1D"] || "DD MMM YYYY";
    return formatDate(v, dateFormat && dateFormat !== "default" ? dateFormat : undefined, auto);
  }
  return String(v);
}

const isTemporalColumn = (result: ChartResult, column: string | null) =>
  !!column && (column === result.timeAxis || result.columnTypes?.[result.columns.indexOf(column)] === SUPERSET_TEMPORAL_TYPE);

const MAX_SERIES = 25;

/** Converts long-format rows into categories + series for cartesian/pie charts. */
export function toSeries(result: ChartResult) {
  const { spec, rows, metricLabels, timeAxis } = result;
  const dims = spec.dimensions || [];
  const xKey = timeAxis || dims[0] || null;
  const restDims = dims.filter((d) => d !== xKey);
  const seriesKey = spec.series || restDims[0] || null;
  // A breakdown with no usable X-axis (none chosen, or every value empty) would stack all
  // values on one point: draw the breakdown column along the X-axis instead, in order.
  if (!timeAxis && seriesKey && seriesKey !== xKey && (!xKey || rows.every((r) => r[xKey] === null || r[xKey] === undefined))) {
    const byMetric = spec.sort?.by && metricLabels.includes(spec.sort.by);
    const sorted = byMetric ? rows : [...rows].sort((a, b) => compareValues(a[seriesKey], b[seriesKey]) * (spec.sort?.desc && spec.sort.by === seriesKey ? -1 : 1));
    return toSeries({ ...result, rows: sorted, spec: { ...spec, dimensions: [seriesKey], series: null } });
  }
  const isTime = isTemporalColumn(result, xKey);
  const seriesIsTime = isTemporalColumn(result, seriesKey);
  const dateFormat = spec.options?.axisDateFormat || spec.options?.dateFormat;
  const grain = timeAxis ? spec.time?.grain : null;
  const xFallback = isTime && !timeAxis ? autoDateFormat(rows.map((r) => r[xKey!])) : undefined;
  const seriesFallback = seriesIsTime ? autoDateFormat(rows.map((r) => r[seriesKey!])) : undefined;

  const categoriesRaw: any[] = [];
  const seenCat = new Map<string, number>();
  const catKey = (r: any) => (xKey ? String(r[xKey]) : "Total");
  rows.forEach((r) => {
    const k = catKey(r);
    if (!seenCat.has(k)) {
      seenCat.set(k, categoriesRaw.length);
      categoriesRaw.push(xKey ? r[xKey] : "Total");
    }
  });
  const categories = categoriesRaw.map((c) => (xKey ? formatCategory(c, isTime, grain, dateFormat, xFallback) : String(c)));

  let series: { name: string; data: (number | null)[] }[];
  if (seriesKey && metricLabels.length) {
    const metric = metricLabels[0];
    const bySeries = new Map<string, (number | null)[]>();
    rows.forEach((r) => {
      const s = formatCategory(r[seriesKey], seriesIsTime, null, dateFormat, seriesFallback);
      if (!bySeries.has(s)) {
        if (bySeries.size >= MAX_SERIES) return;
        bySeries.set(s, new Array(categories.length).fill(null));
      }
      bySeries.get(s)![seenCat.get(catKey(r))!] = toNum(r[metric]);
    });
    series = [...bySeries.entries()].map(([name, data]) => ({ name, data }));
  } else {
    series = metricLabels.map((m) => {
      const data = new Array(categories.length).fill(null);
      rows.forEach((r) => (data[seenCat.get(catKey(r))!] = toNum(r[m])));
      return { name: m, data };
    });
  }
  return { categories, series, isTime, seriesIsTime };
}

function compareValues(a: any, b: any): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

/** Palette used when a series has no colour of its own (ApexCharts' defaults). */
export const DEFAULT_COLORS = ["#008FFB", "#00E396", "#FEB019", "#FF4560", "#775DD0", "#3F51B5", "#03A9F4", "#4CAF50", "#F9CE1D", "#FF9800"];

/** Names that get a colour: pie/donut slices, otherwise the series (lines, bars, areas). */
export function colorKeys(result: ChartResult): string[] {
  const { categories, series } = toSeries(result);
  const viz = result.spec.vizType;
  if (viz === "pie" || viz === "donut") return series.length > 1 && result.spec.series ? series.map((s) => s.name) : categories;
  return series.map((s) => s.name);
}

export const colorFor = (spec: ChartSpec, name: string, index: number) =>
  spec.options?.seriesColors?.[name] || DEFAULT_COLORS[index % DEFAULT_COLORS.length];

const toNum = (v: any) => (v === null || v === undefined || v === "" ? null : Number(v));
