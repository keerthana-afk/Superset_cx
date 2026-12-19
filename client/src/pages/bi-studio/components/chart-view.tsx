import { useMemo } from "react";
import Chart from "react-apexcharts";
import { Empty, Table } from "antd";
import { ChartResult, autoTableDateFormat, colorFor, formatCategory, formatDateValue, formatNumber, SUPERSET_NUMERIC_TYPE, SUPERSET_TEMPORAL_TYPE, TableTotalType, TOTAL_TYPE_OPTIONS, TotalType, toSeries } from "../chart-utils";

type Props = {
  result: ChartResult | null | undefined;
  height?: number | string;
};

/** Renders a BI Studio chart result natively in CX (ApexCharts / antd). */
export default function ChartView({ result, height = 320 }: Props) {
  if (!result) return <Empty description="No data" />;
  if (!result.rows?.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Query returned no rows" />;

  const viz = result.spec.vizType;
  if (viz === "table") return <TableView result={result} height={height} />;
  if (viz === "big_number") return <BigNumber result={result} />;
  return <ApexView result={result} height={height} />;
}

function BigNumber({ result }: { result: ChartResult }) {
  const metric = result.metricLabels[0];
  const value = result.rows[0]?.[metric];
  const options = result.spec.options;
  const isTemporal = result.columnTypes?.[result.columns.indexOf(metric)] === SUPERSET_TEMPORAL_TYPE;
  return (
    <div className="flex flex-col items-center justify-center h-full w-full py-4">
      <div style={{ fontSize: "clamp(28px, 5vw, 56px)", fontWeight: 700, lineHeight: 1.1, color: "var(--primary-color)" }}>
        {formatNumber(value, isTemporal ? { ...options, numberFormat: "date" } : options)}
      </div>
    </div>
  );
}

function TableView({ result, height }: { result: ChartResult; height: number | string }) {
  const metricSet = new Set(result.metricLabels);
  const options = result.spec.options;
  const defaultTotal: TableTotalType = options?.tableTotalType || "sum";
  const columns = result.columns.map((c, index) => {
    const column = options?.tableColumns?.[c];
    const type = result.columnTypes?.[index];
    const isTimeAxis = c === result.timeAxis;
    const isTemporal = isTimeAxis || type === SUPERSET_TEMPORAL_TYPE;
    const isMetric = metricSet.has(c);
    const format = column?.numberFormat ? column : isMetric ? options : undefined;
    const dateFormat = column?.dateFormat || options?.dateFormat;
    const formatType = format?.numberFormat;
    const usesDate = formatType === "date" || (!column?.numberFormat && isTemporal);
    const autoSum = type === SUPERSET_NUMERIC_TYPE && !usesDate &&
      formatType !== "percent" && formatType !== "percentValue" && formatType !== "text";
    const dateFallback = usesDate && !isTimeAxis ? autoTableDateFormat(result.rows.map((r) => r[c])) : undefined;
    const render = (value: any) => {
      if (usesDate && isTimeAxis) return formatCategory(value, true, result.spec.time?.grain, dateFormat);
      if (usesDate) return formatDateValue(value, dateFormat, dateFallback);
      if (format && formatType !== "text") return formatNumber(value, format);
      if (value === null || value === undefined) return "–";
      return typeof value === "object" ? JSON.stringify(value) : String(value);
    };
    const title = column?.label?.trim() || (isTimeAxis ? result.spec.time?.column || "time" : c);
    return {
      title,
      dataIndex: c,
      key: c,
      width: columnWidth(title, result.rows.slice(0, 200).map((r) => render(r[c]))),
      onHeaderCell: () => ({ style: { whiteSpace: "normal" as const, wordBreak: "normal" as const, verticalAlign: "bottom" as const } }),
      sorter: (a: Record<string, any>, b: Record<string, any>) => {
        const x = a[c];
        const y = b[c];
        const xNumber = numericValue(x);
        const yNumber = numericValue(y);
        if (type === SUPERSET_NUMERIC_TYPE && xNumber !== null && yNumber !== null) return xNumber - yNumber;
        if (typeof x === "number" && typeof y === "number") return x - y;
        return String(x ?? "").localeCompare(String(y ?? ""));
      },
      align: column?.align || (isMetric ? ("right" as const) : undefined),
      render,
      total: (() => {
        if (!options?.showTableTotal) return null;
        if (!column?.total && defaultTotal === "overall") return isMetric ? result.totals?.[c] ?? null : null;
        if (usesDate) return null;
        const kind = column?.total || (autoSum && defaultTotal !== "overall" ? defaultTotal : "none");
        return kind === "none" ? null : aggregateColumn(result.rows, c, kind);
      })(),
    };
  });
  const scrollY = typeof height === "number" ? Math.max(height - 90, 120) : undefined;
  const scrollX = columns.reduce((sum, c) => sum + c.width, 0);
  return (
    <Table
      className="bi-table"
      size="small"
      tableLayout="fixed"
      columns={columns}
      dataSource={result.rows.map((r, i) => ({ ...r, __key: i }))}
      rowKey="__key"
      pagination={{ pageSize: 50, size: "small", showSizeChanger: false }}
      scroll={{ x: scrollX, y: scrollY }}
      summary={options?.showTableTotal ? () => (
        <Table.Summary fixed="bottom">
          <Table.Summary.Row>
            {columns.map(({ key, align, render, total }, index) => (
              <Table.Summary.Cell key={key} index={index} align={index === 0 ? undefined : align}>
                <div className="font-semibold">
                  {index === 0 && <span>{totalLabel(defaultTotal)}{defaultTotal === "overall" ? "" : ` (${result.rows.length.toLocaleString()} rows)`}</span>}
                  {total !== null && <span className={index === 0 ? "ml-2" : undefined}>{render(total)}</span>}
                </div>
              </Table.Summary.Cell>
            ))}
          </Table.Summary.Row>
        </Table.Summary>
      ) : undefined}
    />
  );
}

/** Column width from its header (wraps to ~2 lines) and widest sampled cell. */
function columnWidth(title: string, cells: string[]): number {
  const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length), 0);
  const header = Math.max(longestWord, Math.ceil(title.length / 2));
  const cell = cells.reduce((m, v) => Math.max(m, String(v ?? "").length), 0);
  return Math.min(Math.max(Math.max(header * 8 + 28, cell * 7.5 + 24), 80), 320);
}

function numericValue(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

const totalLabel = (kind: TableTotalType) =>
  kind === "sum" || kind === "overall" ? "Total" : TOTAL_TYPE_OPTIONS.find((o) => o.value === kind)?.label || "Total";

/** Summary-row value of a column; non-numeric cells are ignored. */
function aggregateColumn(rows: ChartResult["rows"], column: string, kind: TotalType): number | null {
  const values = rows.map((row) => numericValue(row[column])).filter((v): v is number => v !== null);
  if (!values.length) return null;
  let result: number;
  switch (kind) {
    case "avg": result = values.reduce((a, b) => a + b, 0) / values.length; break;
    case "min": result = values.reduce((a, b) => Math.min(a, b)); break;
    case "max": result = values.reduce((a, b) => Math.max(a, b)); break;
    default: result = values.reduce((a, b) => a + b, 0);
  }
  return Number.isFinite(result) ? result : null;
}

function ApexView({ result, height }: { result: ChartResult; height: number | string }) {
  const viz = result.spec.vizType;
  const opts = result.spec.options || {};
  const { categories, series } = useMemo(() => toSeries(result), [result]);

  if (viz === "pie" || viz === "donut") {
    const first = series[0];
    const pieSeries =
      series.length > 1 && result.spec.series
        ? series.map((s) => s.data.reduce<number>((a, b) => a + (b || 0), 0))
        : (first?.data || []).map((v) => v || 0);
    const labels = series.length > 1 && result.spec.series ? series.map((s) => s.name) : categories;
    return (
      <Chart
        type={viz === "donut" ? "donut" : "pie"}
        height={height}
        series={pieSeries}
        options={{
          labels,
          colors: labels.map((name, i) => colorFor(result.spec, String(name), i)),
          legend: { show: opts.showLegend !== false, position: "bottom" },
          dataLabels: { enabled: opts.showLabels !== false },
          tooltip: { y: { formatter: (v: number) => formatNumber(v, opts) } },
          chart: { toolbar: { show: false } },
        }}
      />
    );
  }

  const lineArea = viz === "line" && !!opts.areaOpacity;
  const apexType = viz === "hbar" ? "bar" : viz === "scatter" ? "line" : lineArea ? "area" : viz;
  return (
    <Chart
      type={apexType as any}
      height={height}
      series={series}
      options={{
        chart: {
          stacked: !!opts.stacked,
          toolbar: { show: true, tools: { download: true, selection: false, zoom: false, zoomin: false, zoomout: false, pan: false, reset: false } },
          zoom: { enabled: false },
        },
        colors: series.map((s, i) => colorFor(result.spec, s.name, i)),
        plotOptions: { bar: { horizontal: viz === "hbar", borderRadius: 3, columnWidth: "60%" } },
        stroke: viz === "scatter" ? { width: 0 } : { width: viz === "bar" || viz === "hbar" ? 0 : 2, curve: "smooth" },
        markers: { size: viz === "scatter" ? opts.markerSize || 5 : viz === "line" ? opts.markerSize || 0 : 0 },
        fill: lineArea
          ? { type: "solid", opacity: opts.areaOpacity }
          : { opacity: viz === "area" ? 0.35 : 1 },
        dataLabels: { enabled: !!opts.showLabels, formatter: (v: number) => formatNumber(v, opts) },
        legend: { show: opts.showLegend !== false && series.length > 1, position: "bottom" },
        xaxis: {
          categories,
          labels: { rotate: -35, hideOverlappingLabels: true, trim: true, ...(viz === "hbar" ? { formatter: (v: any) => formatNumber(v, opts) } : {}) },
          tickAmount: categories.length > 30 ? 15 : undefined,
        },
        yaxis: viz === "hbar" ? {} : { labels: { formatter: (v: number) => formatNumber(v, opts) } },
        tooltip: { shared: true, intersect: false, y: { formatter: (v: number) => formatNumber(v, opts) } },
        grid: { strokeDashArray: 3 },
      }}
    />
  );
}
