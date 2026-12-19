import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Alert, Button, Collapse, ColorPicker, Input, InputNumber, Segmented, Select, Spin, Switch, Tabs, message } from "antd";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import StudioShell, { gqlError } from "./studio-shell";
import ChartView from "./components/chart-view";
import SaveChartModal, { SaveChartRequest } from "./components/save-chart-modal";
import { chartEditPath } from "./datasets";
import { dashboardEditPath, dashboardViewPath } from "./dashboards";
import { all_routes } from "../../feature-module/router/all_routes";
import {
  AGGREGATES,
  ChartSpec,
  DATE_FORMAT_OPTIONS,
  FILTER_OPS,
  MetricSpec,
  TableColumnOptions,
  TIME_AXIS_LABEL,
  TIME_GRAINS,
  TIME_RANGES,
  TABLE_TOTAL_OPTIONS,
  TableTotalType,
  TOTAL_TYPE_OPTIONS,
  ValueFormat,
  VIZ_OPTIONS,
  colorFor,
  colorKeys,
  emptySpec,
  metricLabel,
  toSeries,
} from "./chart-utils";
import {
  BI_CHART,
  BI_DATASET,
  BI_DATASETS,
  BI_PREVIEW_CHART,
  BI_SAVE_CHART,
} from "../../core/data/queries/bi-studio";

const TIME_AXIS_VIZ = ["bar", "line", "area", "scatter", "table"];
const SERIES_VIZ = ["bar", "hbar", "line", "area", "scatter"];

export default function BiChartBuilder() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [name, setName] = useState("Untitled chart");
  const [description, setDescription] = useState("");
  const [spec, setSpec] = useState<ChartSpec>(() => emptySpec(Number(params.get("datasetId")) || null));
  const [loaded, setLoaded] = useState(isNew);
  const [saveOpen, setSaveOpen] = useState(false);
  // Set when the builder was opened from a dashboard editor ("+ New chart").
  const fromDashboardId = Number(params.get("dashboardId")) || null;

  const { data: chartData, loading: loadingChart, error: chartError } = useQuery(BI_CHART, {
    variables: { id: Number(id) },
    skip: isNew,
    fetchPolicy: "network-only",
    onCompleted: (d) => {
      const c = d?.biChart;
      if (!c) return;
      setName(c.name);
      setDescription(c.description || "");
      setSpec(c.spec ? { ...emptySpec(), ...c.spec } : emptySpec(c.datasetId || null));
      setLoaded(!!c.spec);
    },
  });

  const { data: dsList } = useQuery(BI_DATASETS, { variables: { pageSize: 500 } });
  const { data: dsData, loading: loadingDs } = useQuery(BI_DATASET, {
    variables: { id: spec.datasetId },
    skip: !spec.datasetId,
  });
  const dataset = dsData?.biDataset;
  const columns: any[] = dataset?.columns || [];
  const colOptions = columns.map((c) => ({ value: c.name, label: c.name, title: c.type }));
  const temporalOptions = columns.filter((c) => c.isTemporal).map((c) => ({ value: c.name, label: c.name }));
  const temporalNames = new Set(columns.filter((c) => c.isTemporal).map((c) => c.name));
  // A raw datetime as X-axis/series gives one point per timestamp; suggest a time grain instead.
  const rawDateGrouping = spec.vizType !== "big_number" && spec.vizType !== "table" && !spec.time?.grain &&
    [...spec.dimensions, ...(spec.series ? [spec.series] : [])].find((c) => temporalNames.has(c));

  const [preview, { data: previewData, loading: previewing, error: previewError }] = useMutation(BI_PREVIEW_CHART);
  const [save, { loading: saving }] = useMutation(BI_SAVE_CHART);

  const isRawTable = spec.vizType === "table" && spec.metrics.length === 0;
  const canRun = !!spec.datasetId && (isRawTable ? (spec.rawColumns || []).length > 0 : spec.metrics.length > 0);

  // Auto-refresh the preview (debounced) whenever the spec changes.
  const timer = useRef<any>();
  useEffect(() => {
    if (!loaded || !canRun) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => preview({ variables: { spec } }).catch(() => undefined), 600);
    return () => clearTimeout(timer.current);
  }, [spec, loaded, canRun, preview]);

  const update = (patch: Partial<ChartSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const updateOptions = (patch: Partial<NonNullable<ChartSpec["options"]>>) =>
    setSpec((s) => ({ ...s, options: { ...(s.options || {}), ...patch } }));

  const onSave = async (req: SaveChartRequest) => {
    const createsChart = isNew || req.saveAsNew;
    try {
      const res = await save({
        variables: {
          id: createsChart ? null : Number(id),
          input: { name: req.name, description, spec, dashboard: req.dashboard },
        },
      });
      const saved = res.data?.biSaveChart;
      const dashId = saved?.savedToDashboardId;
      setName(req.name);
      setSaveOpen(false);
      message.success(dashId ? "Chart saved and added to the dashboard" : "Chart saved");
      if (req.goToDashboard && dashId) {
        navigate(dashId === fromDashboardId ? dashboardEditPath(dashId) : dashboardViewPath(dashId));
      } else if (createsChart && saved?.id) {
        navigate(chartEditPath(saved.id) + (fromDashboardId ? `?dashboardId=${fromDashboardId}` : ""), { replace: !req.saveAsNew });
      }
    } catch (e) {
      message.error(gqlError(e));
    }
  };

  const metricLabels = useMemo(() => spec.metrics.map(metricLabel), [spec.metrics]);
  // Breakdown without a usable X-axis draws every value as its own series on one X point.
  const previewCategories = useMemo(() => {
    const r = previewData?.biPreviewChart;
    return r?.rows?.length && SERIES_VIZ.includes(r.spec?.vizType) ? toSeries(r).categories : null;
  }, [previewData]);
  // Series/slice names from the latest preview, for the colour pickers.
  const colorNames = useMemo(() => {
    const r = previewData?.biPreviewChart;
    return r?.rows?.length && !["table", "big_number"].includes(r.spec?.vizType) ? colorKeys(r).slice(0, 30) : [];
  }, [previewData]);
  const breakdownWithoutAxis = SERIES_VIZ.includes(spec.vizType) && !!spec.series && !spec.time?.grain &&
    (spec.dimensions.length === 0 || (previewCategories?.length === 1 && (previewCategories[0] === "(empty)" || previewCategories[0] === "Total")));
  const tableColumns = isRawTable ? spec.rawColumns || [] : [
    ...(spec.time?.column && spec.time?.grain ? [TIME_AXIS_LABEL] : []),
    ...spec.dimensions,
    ...(spec.series ? [spec.series] : []),
    ...metricLabels,
  ];

  if (!isNew && loadingChart) return <StudioShell title="Chart" hideTabs><Spin /></StudioShell>;
  if (!isNew && (chartError || !chartData?.biChart)) {
    return <StudioShell title="Chart" hideTabs><Alert type="error" showIcon message={chartError ? gqlError(chartError) : "Chart unavailable"} /></StudioShell>;
  }
  const needsRebuild = !isNew && !loaded;

  return (
    <StudioShell
      title={isNew ? "New Chart" : name}
      breadcrumb={["BI Studio", "Charts", isNew ? "New" : name]}
      hideTabs
      actions={
        <>
          <Button onClick={() => navigate(fromDashboardId ? dashboardEditPath(fromDashboardId) : all_routes.biCharts)}>
            {fromDashboardId ? "Back to dashboard" : "Back"}
          </Button>
          <Button type="primary" icon={<i className="ti ti-device-floppy" />} loading={saving} onClick={() => setSaveOpen(true)} disabled={!loaded || !canRun}>
            Save
          </Button>
        </>
      }
    >
      {needsRebuild ? (
        <Alert type="warning" showIcon
          message="Rebuild this imported chart in BI Studio"
          description={`BI Studio cannot load the original settings (${chartData?.biChart?.unsupportedReason || "unsupported configuration"}). Rebuild it using a supported chart type. Saving replaces the chart wherever it is used.`}
          action={<Button onClick={() => setLoaded(true)}>Rebuild chart</Button>}
        />
      ) : <div className="grid gap-3" style={{ gridTemplateColumns: "minmax(320px, 380px) 1fr" }}>
        {/* ── Config panel ─────────────────────────────── */}
        <div className="bi-card p-3 overflow-auto" style={{ maxHeight: "calc(100vh - 170px)" }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Chart name" className="font-semibold" />
          <Input.TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" rows={1} className="mt-2" />

          <Tabs
            className="mt-2"
            items={[
              {
                key: "data",
                label: "Data",
                children: (
                  <>
                    <div className="bi-section-title">Dataset</div>
                    <Select
                      showSearch
                      className="w-full"
                      placeholder="Choose dataset"
                      value={spec.datasetId || undefined}
                      optionFilterProp="label"
                      onChange={(v) => setSpec({ ...emptySpec(v), vizType: spec.vizType, options: spec.options })}
                      options={(dsList?.biDatasets?.items || []).map((d: any) => ({ value: d.id, label: `${d.name}${d.schema ? ` (${d.schema})` : ""}` }))}
                    />
                    {loadingDs && <Spin size="small" className="mt-2" />}

                    <div className="bi-section-title">Chart type</div>
                    <div className="grid grid-cols-3 gap-2">
                      {VIZ_OPTIONS.map((o) => (
                        <div key={o.value} className={`bi-viz-option ${spec.vizType === o.value ? "active" : ""}`} onClick={() => update({ vizType: o.value })}>
                          <i className={o.icon} />
                          {o.label}
                        </div>
                      ))}
                    </div>

                    {spec.vizType === "table" && (
                      <Segmented
                        className="mt-3"
                        block
                        value={isRawTable ? "raw" : "agg"}
                        onChange={(v) => update(v === "raw" ? { metrics: [] } : { metrics: [{ type: "count", label: "count" }] })}
                        options={[
                          { label: "Aggregated", value: "agg" },
                          { label: "Raw records", value: "raw" },
                        ]}
                      />
                    )}

                    {isRawTable ? (
                      <>
                        <div className="bi-section-title">Columns</div>
                          <Select mode="multiple" className="w-full" placeholder="Columns to show" value={spec.rawColumns} onChange={(v) => update({ rawColumns: v })} options={colOptions} />
                      </>
                    ) : (
                      <>
                        {spec.vizType !== "big_number" && (
                          <>
                            <div className="bi-section-title">
                              {spec.vizType === "pie" || spec.vizType === "donut" ? "Slice by" : spec.vizType === "table" ? "Group by" : "X-axis / Group by"}
                            </div>
                            <Select mode="multiple" className="w-full" placeholder="Columns" value={spec.dimensions} onChange={(v) => update({ dimensions: v })} options={colOptions} />
                          </>
                        )}
                        {rawDateGrouping && (
                          <Alert
                            className="mt-2"
                            type="info"
                            showIcon
                            message={`"${rawDateGrouping}" is a datetime column`}
                            description={
                              <>
                                Grouping by it gives one point per timestamp. To get a trend by hour/day/month, remove it here and pick it as the <b>Time column</b> with a <b>Time grain</b> below.
                                {TIME_AXIS_VIZ.includes(spec.vizType) && (
                                  <Button size="small" type="link" className="p-0" onClick={() => update({
                                    dimensions: spec.dimensions.filter((d) => d !== rawDateGrouping),
                                    series: spec.series === rawDateGrouping ? null : spec.series,
                                    time: { ...(spec.time || {}), column: rawDateGrouping, grain: "P1D" },
                                  })}>
                                    Use as time axis (by day)
                                  </Button>
                                )}
                              </>
                            }
                          />
                        )}
                        {SERIES_VIZ.includes(spec.vizType) && (
                          <>
                            <div className="bi-section-title">Breakdown (series)</div>
                            <Select allowClear className="w-full" placeholder="Optional — one series per value" value={spec.series || undefined} onChange={(v) => update({ series: v || null })} options={colOptions} />
                            {breakdownWithoutAxis && (
                              <Alert
                                className="mt-2"
                                type="warning"
                                showIcon
                                message="Every value is drawn at a single X-axis point"
                                description={
                                  <>
                                    "{spec.series}" is set as <b>Breakdown</b>, so each of its values becomes a separate {spec.vizType === "line" ? "line" : "series"}
                                    {spec.dimensions.length ? " and the X-axis column has no values" : " and there is no X-axis column"}.
                                    To plot it along the X-axis (one line per metric), move it to <b>X-axis</b>.
                                    <div>
                                      <Button size="small" type="link" className="p-0" onClick={() => update({ dimensions: [spec.series!], series: null })}>
                                        Use "{spec.series}" as X-axis
                                      </Button>
                                    </div>
                                  </>
                                }
                              />
                            )}
                          </>
                        )}
                        <div className="bi-section-title">Metrics</div>
                        <MetricsEditor metrics={spec.metrics} columns={colOptions} savedMetrics={dataset?.metrics || []} onChange={(m) => update({ metrics: m })} single={spec.vizType === "big_number"} />
                      </>
                    )}

                    <div className="bi-section-title">Time</div>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        allowClear
                        placeholder="Time column"
                        value={spec.time?.column || undefined}
                        onChange={(v) => update({ time: { ...(spec.time || {}), column: v || null } })}
                        options={temporalOptions.length ? temporalOptions : colOptions}
                      />
                      <Select
                        placeholder="Range"
                        disabled={!spec.time?.column}
                        value={spec.time?.range || "No filter"}
                        onChange={(v) => update({ time: { ...(spec.time || {}), range: v } })}
                        options={TIME_RANGES.map((r) => ({ value: r, label: r }))}
                      />
                    </div>
                    {TIME_AXIS_VIZ.includes(spec.vizType) && !isRawTable && (
                      <Select
                        allowClear
                        className="w-full mt-2"
                        placeholder="Time grain (use time as X-axis)"
                        disabled={!spec.time?.column}
                        value={spec.time?.grain || undefined}
                        onChange={(v) => update({ time: { ...(spec.time || {}), grain: v || null } })}
                        options={TIME_GRAINS}
                      />
                    )}

                    <div className="bi-section-title">Filters</div>
                    <FiltersEditor filters={spec.filters} columns={colOptions} onChange={(f) => update({ filters: f })} />

                    <Collapse
                      ghost
                      className="mt-2"
                      items={[
                        {
                          key: "adv",
                          label: <span className="font-semibold text-sm">Sorting & limits</span>,
                          children: (
                            <div className="flex flex-col gap-2">
                              <div className="grid grid-cols-2 gap-2">
                                <Select
                                  allowClear
                                  placeholder="Sort by"
                                  value={spec.sort?.by || undefined}
                                  onChange={(v) => update({ sort: { ...(spec.sort || {}), by: v || null } })}
                                  options={[...new Set(isRawTable ? spec.rawColumns || [] : [...metricLabels, ...spec.dimensions])].map((m) => ({ value: m, label: m }))}
                                />
                                <Segmented
                                  value={spec.sort?.desc === false ? "asc" : "desc"}
                                  onChange={(v) => update({ sort: { ...(spec.sort || {}), desc: v === "desc" } })}
                                  options={[{ label: "Desc", value: "desc" }, { label: "Asc", value: "asc" }]}
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm w-24">Row limit</span>
                                <InputNumber min={1} max={50000} value={spec.rowLimit} onChange={(v) => update({ rowLimit: Number(v) || 1000 })} />
                              </div>
                            </div>
                          ),
                        },
                      ]}
                    />
                  </>
                ),
              },
              {
                key: "customize",
                label: "Customize",
                children: (
                  <div className="flex flex-col gap-3">
                    {spec.vizType === "table" ? (
                      <TableCustomize
                        spec={spec}
                        columns={tableColumns}
                        onColumnChange={(column, patch) => setSpec((current) => ({
                          ...current,
                          options: {
                            ...current.options,
                            tableColumns: {
                              ...current.options?.tableColumns,
                              [column]: { ...current.options?.tableColumns?.[column], ...patch },
                            },
                          },
                        }))}
                        onTotalChange={(showTableTotal) => updateOptions({ showTableTotal })}
                        onTotalTypeChange={(tableTotalType) => updateOptions({ tableTotalType })}
                      />
                    ) : (
                      <FormatFields
                        format={spec.options}
                        onChange={updateOptions}
                        showDateFormat={spec.vizType === "big_number"}
                      />
                    )}
                    {!["table", "big_number"].includes(spec.vizType) && (
                      <div className="flex flex-col gap-1">
                        <label htmlFor="bi-axis-date-format">
                          {spec.vizType === "pie" || spec.vizType === "donut" ? "Date format (labels)" : "Date format (X-axis & legend)"}
                        </label>
                        <Select
                          id="bi-axis-date-format"
                          showSearch
                          optionFilterProp="label"
                          value={DATE_FORMAT_OPTIONS.find(({ value }) => value === (spec.options?.axisDateFormat || spec.options?.dateFormat))?.value || "default"}
                          onChange={(axisDateFormat) => updateOptions({ axisDateFormat })}
                          options={DATE_FORMAT_OPTIONS}
                        />
                        <span className="text-xs text-gray-500">Applies to datetime columns used as X-axis, breakdown or time axis.</span>
                      </div>
                    )}
                    {["line", "scatter"].includes(spec.vizType) && (
                      <Toggle label="Show markers" checked={!!spec.options?.markerSize || spec.vizType === "scatter"}
                        onChange={(v) => updateOptions({ markerSize: v ? 6 : 0 })} />
                    )}
                    {spec.vizType === "line" && (
                      <Toggle label="Fill area under line" checked={!!spec.options?.areaOpacity}
                        onChange={(v) => updateOptions({ areaOpacity: v ? 0.2 : 0 })} />
                    )}
                    {["bar", "hbar", "area"].includes(spec.vizType) && (
                      <Toggle label="Stacked" checked={!!spec.options?.stacked} onChange={(v) => updateOptions({ stacked: v })} />
                    )}
                    {!["table", "big_number"].includes(spec.vizType) && (
                      <>
                        <Toggle label="Show legend" checked={spec.options?.showLegend !== false} onChange={(v) => updateOptions({ showLegend: v })} />
                        <Toggle label="Show values" checked={!!spec.options?.showLabels} onChange={(v) => updateOptions({ showLabels: v })} />
                        <SeriesColors
                          names={colorNames}
                          spec={spec}
                          onChange={(seriesColors) => updateOptions({ seriesColors })}
                        />
                      </>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>

        {/* ── Preview ──────────────────────────────────── */}
        <div className="bi-card p-3 flex flex-col min-w-0">
          <div className="flex justify-between items-center mb-2">
            <div className="font-semibold">{name}</div>
            <Button size="small" icon={<i className="ti ti-refresh" />} loading={previewing} disabled={!canRun} onClick={() => preview({ variables: { spec } }).catch(() => undefined)}>
              Run
            </Button>
          </div>
          {!spec.datasetId ? (
            <Alert type="info" showIcon message="Choose a dataset to start building your chart." />
          ) : !canRun ? (
            <Alert type="info" showIcon message={isRawTable ? "Select columns to display." : "Add at least one metric."} />
          ) : previewError ? (
            <Alert type="error" showIcon message="Query failed" description={<span className="whitespace-pre-wrap">{gqlError(previewError)}</span>} />
          ) : (
            <Spin spinning={previewing}>
              <div style={{ minHeight: 420 }}>
                <ChartView result={previewData?.biPreviewChart} height={440} />
              </div>
            </Spin>
          )}
          {previewData?.biPreviewChart?.sql && (
            <Collapse
              ghost
              className="mt-2"
              items={[
                {
                  key: "sql",
                  label: <span className="text-sm text-gray-500">View generated SQL · {previewData.biPreviewChart.rowCount} rows</span>,
                  children: <pre className="bg-gray-50 p-2 rounded text-xs whitespace-pre-wrap">{previewData.biPreviewChart.sql}</pre>,
                },
              ]}
            />
          )}
        </div>
      </div>}
      {saveOpen && (
        <SaveChartModal
          isNew={isNew}
          initialName={name}
          initialDashboardId={fromDashboardId}
          saving={saving}
          onCancel={() => setSaveOpen(false)}
          onSave={onSave}
        />
      )}
    </StudioShell>
  );
}

const DATA_FORMAT_OPTIONS = [
  { value: "default", label: "Number (1,234.56)" },
  { value: "integer", label: "Integer (1,235)" },
  { value: "float", label: "Float (1,234.50)" },
  { value: "percent", label: "Percentage (0.1649 → 16.49%)" },
  { value: "percentValue", label: "Percentage (16.49 → 16.49%)" },
  { value: "date", label: "Date" },
  { value: "compact", label: "Compact (1.2K)" },
  { value: "currency", label: "Currency" },
];
const TABLE_FORMAT_OPTIONS = [
  { value: "automatic", label: "Automatic" },
  { value: "text", label: "Text" },
  ...DATA_FORMAT_OPTIONS,
];
const PRECISION_FORMATS = ["float", "percent", "percentValue"];

function FormatFields({ format, onChange, showDateFormat, table }: {
  format?: ValueFormat;
  onChange: (patch: ValueFormat) => void;
  showDateFormat?: boolean;
  table?: boolean;
}) {
  const numberFormat = format?.numberFormat || (table ? "automatic" : "default");
  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor="bi-data-format">Data format</label>
        <Select<ValueFormat["numberFormat"] | "automatic">
          id="bi-data-format"
          value={numberFormat}
          onChange={(value) => onChange({
            numberFormat: value === "automatic" ? undefined : value,
            decimalPlaces: PRECISION_FORMATS.includes(value) ? 2 : undefined,
          })}
          options={table ? TABLE_FORMAT_OPTIONS : DATA_FORMAT_OPTIONS}
        />
      </div>
      {PRECISION_FORMATS.includes(numberFormat) && (
        <div className="flex items-center gap-2">
          <label htmlFor="bi-decimal-places">Decimal places</label>
          <InputNumber
            id="bi-decimal-places"
            min={0}
            max={20}
            precision={0}
            value={format?.decimalPlaces ?? (numberFormat === "float" ? 2 : null)}
            placeholder="Auto"
            onChange={(value) => onChange({ decimalPlaces: value ?? undefined })}
          />
        </div>
      )}
      {(numberFormat === "date" || showDateFormat) && (
        <div className="flex flex-col gap-1">
          <label htmlFor="bi-date-format">Date format</label>
          <Select
            id="bi-date-format"
            value={DATE_FORMAT_OPTIONS.find(({ value }) => value === format?.dateFormat)?.value || "default"}
            onChange={(dateFormat) => onChange({ dateFormat })}
            options={DATE_FORMAT_OPTIONS}
          />
        </div>
      )}
      {numberFormat === "currency" && (
        <Input aria-label="Currency code" placeholder="Currency code (e.g. USD, INR)" value={format?.currency || ""} onChange={(e) => onChange({ currency: e.target.value.toUpperCase() })} />
      )}
    </>
  );
}

function TableCustomize({ spec, columns, onColumnChange, onTotalChange, onTotalTypeChange }: {
  spec: ChartSpec;
  columns: string[];
  onColumnChange: (column: string, patch: TableColumnOptions) => void;
  onTotalChange: (show: boolean) => void;
  onTotalTypeChange: (type: TableTotalType) => void;
}) {
  const [selected, setSelected] = useState<string>();
  const column = columns.includes(selected) ? selected : columns[0];
  const settings = spec.options?.tableColumns?.[column];
  const showTotal = spec.options?.showTableTotal === true;
  const columnOptions = [...new Set(columns)].map((value) => ({
    value,
    label: value === TIME_AXIS_LABEL ? spec.time?.column || "Time" : value,
  }));
  const header = columnOptions.find(({ value }) => value === column)?.label;
  return (
    <>
      <Toggle label="Show summary row" checked={showTotal} onChange={onTotalChange} />
      {showTotal && (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="bi-table-total-type">Summary type</label>
            <Select<TableTotalType>
              id="bi-table-total-type"
              value={spec.options?.tableTotalType || "sum"}
              onChange={onTotalTypeChange}
              options={TABLE_TOTAL_OPTIONS}
            />
          </div>
          <div className="text-sm text-gray-500">
            {spec.options?.tableTotalType === "overall"
              ? "Each metric is recalculated over all data (correct for %, averages and durations), like Superset."
              : "Calculated over all rows returned by the query."} Override it per column below.
          </div>
        </>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor="bi-table-column">Column</label>
        <Select
          id="bi-table-column"
          showSearch
          optionFilterProp="label"
          placeholder="Select columns on the Data tab"
          disabled={!columnOptions.length}
          value={column}
          onChange={setSelected}
          options={columnOptions}
        />
      </div>
      {column && (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="bi-table-header">Header label</label>
            <Input
              id="bi-table-header"
              allowClear
              placeholder={header}
              value={settings?.label || ""}
              onChange={(e) => onColumnChange(column, { label: e.target.value })}
            />
          </div>
          <FormatFields
            table
            format={settings}
            onChange={(patch) => onColumnChange(column, patch)}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="bi-table-column-align">Alignment</label>
            <Segmented
              id="bi-table-column-align"
              block
              value={settings?.align || "auto"}
              onChange={(value) => onColumnChange(column, { align: value === "auto" ? undefined : value as TableColumnOptions["align"] })}
              options={[
                { label: "Auto", value: "auto" },
                { label: "Left", value: "left" },
                { label: "Center", value: "center" },
                { label: "Right", value: "right" },
              ]}
            />
          </div>
          {showTotal && (
            <div className="flex flex-col gap-1">
              <label htmlFor="bi-table-column-total">Summary for this column</label>
              <Select<TableColumnOptions["total"] | "automatic">
                id="bi-table-column-total"
                value={settings?.total || "automatic"}
                onChange={(value) => onColumnChange(column, { total: value === "automatic" ? undefined : value })}
                options={[
                  { value: "automatic", label: "Automatic (summary type)" },
                  ...TOTAL_TYPE_OPTIONS,
                  { value: "none", label: "Blank" },
                ]}
              />
            </div>
          )}
        </>
      )}
    </>
  );
}

function SeriesColors({ names, spec, onChange }: {
  names: string[];
  spec: ChartSpec;
  onChange: (colors: Record<string, string> | undefined) => void;
}) {
  const custom = spec.options?.seriesColors || {};
  const set = (name: string, color: string | null) => {
    const next = { ...custom };
    if (color) next[name] = color; else delete next[name];
    onChange(Object.keys(next).length ? next : undefined);
  };
  const isPie = spec.vizType === "pie" || spec.vizType === "donut";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{isPie ? "Slice colours" : "Series colours"}</span>
        {Object.keys(custom).length > 0 && (
          <Button size="small" type="link" className="p-0" onClick={() => onChange(undefined)}>Reset all</Button>
        )}
      </div>
      {!names.length && <div className="text-xs text-gray-500">Run the chart to choose a colour for each {isPie ? "slice" : "line / series"}.</div>}
      {names.map((name, i) => (
        <div key={name} className="flex items-center gap-2 text-sm">
          <ColorPicker
            size="small"
            disabledAlpha
            value={colorFor(spec, name, i)}
            presets={[{ label: "Suggested", colors: DEFAULT_COLORS_PRESET }]}
            onChangeComplete={(c) => set(name, c.toHexString())}
          />
          <span className="flex-1 truncate" title={name}>{name}</span>
          {custom[name] && (
            <Button size="small" type="text" aria-label={`Reset colour of ${name}`} title="Use default colour"
              icon={<i className="ti ti-rotate" />} onClick={() => set(name, null)} />
          )}
        </div>
      ))}
    </div>
  );
}

const DEFAULT_COLORS_PRESET = ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b", "#e377c2", "#7f7f7f", "#0F5132", "#008FFB", "#00E396", "#FEB019"];

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <Switch aria-label={label} size="small" checked={checked} onChange={onChange} />
    </div>
  );
}

function MetricsEditor({
  metrics,
  columns,
  savedMetrics,
  onChange,
  single,
}: {
  metrics: MetricSpec[];
  columns: { value: string; label: string }[];
  savedMetrics: { name: string }[];
  onChange: (m: MetricSpec[]) => void;
  single?: boolean;
}) {
  const set = (i: number, m: MetricSpec) => onChange(metrics.map((x, idx) => (idx === i ? m : x)));
  const list = single ? metrics.slice(0, 1) : metrics;
  return (
    <div className="flex flex-col gap-2">
      {list.map((m, i) => (
        <div key={i} className="border rounded-md p-2 flex flex-col gap-2 bg-gray-50">
          <div className="flex gap-2">
            <Select
              size="small"
              className="flex-1"
              value={m.type}
              onChange={(t) => {
                if (t === "count") set(i, { type: "count", label: "count" });
                if (t === "simple") set(i, { type: "simple", column: columns[0]?.value || "", aggregate: "SUM" });
                if (t === "sql") set(i, { type: "sql", sql: "", label: "custom_metric" });
                if (t === "saved") set(i, { type: "saved", name: savedMetrics[0]?.name || "" });
              }}
              options={[
                { value: "count", label: "Count rows" },
                { value: "simple", label: "Aggregate column" },
                { value: "sql", label: "Custom SQL" },
                ...(savedMetrics.length ? [{ value: "saved", label: "Saved metric" }] : []),
              ]}
            />
            {metrics.length > 1 && <Button size="small" type="text" danger icon={<i className="ti ti-x" />} onClick={() => onChange(metrics.filter((_, idx) => idx !== i))} />}
          </div>
          {m.type === "simple" && (
            <div className="flex gap-2">
              <Select size="small" style={{ width: 130 }} value={m.aggregate} onChange={(a) => set(i, { ...m, aggregate: a })} options={AGGREGATES.map((a) => ({ value: a, label: a }))} />
              <Select size="small" showSearch className="flex-1" value={m.column || undefined} placeholder="Column" onChange={(c) => set(i, { ...m, column: c })} options={columns} />
            </div>
          )}
          {m.type === "sql" && (
            <Input.TextArea size="small" rows={2} placeholder="e.g. SUM(amount) / COUNT(DISTINCT customer_id)" style={{ fontFamily: "monospace" }} value={m.sql} onChange={(e) => set(i, { ...m, sql: e.target.value })} />
          )}
          {m.type === "saved" && (
            <Select size="small" value={m.name} onChange={(n) => set(i, { ...m, name: n })} options={savedMetrics.map((s) => ({ value: s.name, label: s.name }))} />
          )}
          <Input size="small" placeholder={`Label (${metricLabel({ ...m, label: undefined } as any) || "metric"})`} value={m.label} onChange={(e) => set(i, { ...m, label: e.target.value } as MetricSpec)} />
        </div>
      ))}
      {!single && (
        <Button size="small" type="dashed" icon={<i className="ti ti-plus" />} onClick={() => onChange([...metrics, { type: "count", label: `count_${metrics.length + 1}` }])}>
          Add metric
        </Button>
      )}
    </div>
  );
}

function FiltersEditor({
  filters,
  columns,
  onChange,
}: {
  filters: ChartSpec["filters"];
  columns: { value: string; label: string }[];
  onChange: (f: ChartSpec["filters"]) => void;
}) {
  const set = (i: number, patch: any) => onChange(filters.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  return (
    <div className="flex flex-col gap-2">
      {filters.map((f, i) => {
        const multi = f.op === "IN" || f.op === "NOT IN";
        const nullary = f.op === "IS NULL" || f.op === "IS NOT NULL";
        return (
          <div key={i} className="flex gap-1 items-start">
            <Select size="small" showSearch style={{ width: 120 }} value={f.column || undefined} placeholder="Column" onChange={(c) => set(i, { column: c })} options={columns} />
            <Select size="small" style={{ width: 100 }} value={f.op} onChange={(op) => set(i, { op, value: op === "IN" || op === "NOT IN" ? [] : "" })} options={FILTER_OPS} />
            {!nullary &&
              (multi ? (
                <Select size="small" mode="tags" className="flex-1" placeholder="Values" value={f.value || []} onChange={(v) => set(i, { value: v })} />
              ) : (
                <Input size="small" className="flex-1" placeholder="Value" value={f.value} onChange={(e) => set(i, { value: e.target.value })} />
              ))}
            <Button size="small" type="text" danger icon={<i className="ti ti-x" />} onClick={() => onChange(filters.filter((_, idx) => idx !== i))} />
          </div>
        );
      })}
      <Button size="small" type="dashed" icon={<i className="ti ti-filter-plus" />} onClick={() => onChange([...filters, { column: "", op: "==", value: "" }])}>
        Add filter
      </Button>
    </div>
  );
}
