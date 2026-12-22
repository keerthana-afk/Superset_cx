import { useEffect, useMemo, useRef, useState } from "react";
import { useLazyQuery, useQuery } from "@apollo/client";
import { Alert, Button, DatePicker, Empty, Select, Spin, Tabs, Tag } from "antd";
import dayjs from "dayjs";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import StudioShell, { gqlError, useBiStatus } from "./studio-shell";
import { DashFilter, DashboardGrid, DashboardTab, LayoutItem } from "./components/dashboard-grid";
import { dashboardEditPath } from "./dashboards";
import { all_routes } from "../../feature-module/router/all_routes";
import { autoTableDateFormat, formatDateValue } from "./chart-utils";
import { DASH_SCOPE, DashboardCss } from "./components/dashboard-css";
import { BI_DASHBOARD, BI_DASHBOARD_FILTER_VALUES } from "../../core/data/queries/bi-studio";

const REFRESH_OPTIONS = [
  { value: 0, label: "Auto-refresh: off" },
  { value: 30, label: "Every 30 s" },
  { value: 60, label: "Every 1 min" },
  { value: 300, label: "Every 5 min" },
  { value: 900, label: "Every 15 min" },
];

export default function BiDashboardView({ viewOnly = false }: { viewOnly?: boolean }) {
  const { id } = useParams();
  return <DashboardContent key={id} viewOnly={viewOnly} />;
}

function DashboardContent({ viewOnly }: { viewOnly: boolean }) {
  const { id } = useParams();
  const dashboardId = Number(id);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const folder = params.get("folder");
  const status = useBiStatus();
  const { data, loading, error, refetch } = useQuery(BI_DASHBOARD, { variables: { id: dashboardId }, fetchPolicy: "network-only" });
  const dash = data?.biDashboard;
  const canEditCharts = !viewOnly && status.canManage === true;

  const [values, setValues] = useState<Record<string, any[]>>({});
  const [applied, setApplied] = useState<Record<string, any[]>>({});
  const [refreshKey, setRefreshKey] = useState(0);
  const [interval, setIntervalSec] = useState(0);
  const [tabKey, setTabKey] = useState<string>();
  const [subKeys, setSubKeys] = useState<Record<string, string>>({});
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!interval) return;
    const t = setInterval(() => setRefreshKey((k) => k + 1), interval * 1000);
    return () => clearInterval(t);
  }, [interval]);
  useEffect(() => {
    if (!canEditCharts) return;
    const onFocus = () => { void refetch().catch(() => undefined); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [canEditCharts, refetch]);

  const filterPayload = useMemo(
    () =>
      (dash?.filters || [])
        .map((f: DashFilter) => ({ id: f.id, column: f.column, op: f.range ? "RANGE" : "IN", value: applied[f.id] ?? f.defaults ?? [] })),
    [dash, applied],
  );

  const chartNames = useMemo(() => new Map<number, string>((dash?.charts || []).map((c: any) => [c.id, c.name])), [dash]);

  const dirty = JSON.stringify(values) !== JSON.stringify(applied);
  const tabs: DashboardTab[] = dash?.tabs || [];
  const layout: LayoutItem[] = dash?.layout || [];
  const sharedItems = layout.filter((it) => !it.tabId);
  const topTabs = tabs.filter((tab) => !tab.parentId);
  const activeKey = topTabs.find((tab) => tab.id === tabKey)?.id || topTabs[0]?.id;
  // A top-level tab shows its own widgets, then its sub-tabs (Superset-style nested tabs).
  const renderTab = (tab: DashboardTab) => {
    const own = layout.filter((it) => it.tabId === tab.id);
    const subs = tabs.filter((t) => t.parentId === tab.id);
    if (!subs.length) return renderGrid(own);
    const activeSub = subs.find((t) => t.id === subKeys[tab.id])?.id || subs[0].id;
    return (
      <>
        {own.length > 0 && renderGrid(own)}
        <Tabs className="bi-report-tabs bi-sub-tabs" size="small" activeKey={activeSub}
          onChange={(key) => setSubKeys((current) => ({ ...current, [tab.id]: key }))}
          items={subs.map((sub) => ({
            key: sub.id,
            label: sub.title,
            children: sub.id === activeSub ? renderGrid(layout.filter((it) => it.tabId === sub.id)) : null,
          }))} />
      </>
    );
  };
  const renderGrid = (items: LayoutItem[]) => items.length ? (
    <DashboardGrid
      items={items}
      dashboardId={dashboardId}
      filters={filterPayload}
      refreshKey={refreshKey}
      chartNames={chartNames}
      canDownload={dash?.access?.canDownload === true}
      canEditCharts={canEditCharts}
    />
  ) : (
    <div className="bi-card p-5"><Empty description={activeKey ? "This tab is empty" : "This dashboard is empty"} /></div>
  );

  return (
    <StudioShell
      title={dash?.title || "Dashboard"}
      breadcrumb={viewOnly ? ["Analytics", "Historical Report", dash?.title || ""] : ["BI Studio", "Dashboards", dash?.title || ""]}
      hideTabs
      actions={
        <>
          {!viewOnly && dash && !dash.published && <Tag>Draft</Tag>}
          <Select size="middle" style={{ width: 170 }} value={interval} onChange={setIntervalSec} options={REFRESH_OPTIONS} />
          <Button icon={<i className="ti ti-refresh" />} onClick={() => setRefreshKey((k) => k + 1)} title="Refresh now" />
          <Button icon={<i className="ti ti-maximize" />} title="Full screen" onClick={() => containerRef.current?.requestFullscreen?.()} />
          {!viewOnly && status.canManage && (
            <Button icon={<i className="ti ti-edit" />} onClick={() => navigate(dashboardEditPath(dashboardId))}>
              Edit
            </Button>
          )}
          <Button onClick={() => navigate(viewOnly
            ? { pathname: all_routes.biViewer, search: folder ? `?folder=${encodeURIComponent(folder)}` : "" }
            : all_routes.biDashboards)}
          >
            Back
          </Button>
        </>
      }
    >
      {error ? (
        <Alert type="error" showIcon message={gqlError(error)} />
      ) : loading && !dash ? (
        <Spin />
      ) : dash ? (
        <div ref={containerRef} style={{ background: "var(--body-bg, #f7f8fa)" }} className={`bi-dashboard ${DASH_SCOPE} p-1 overflow-auto`}>
          <DashboardCss css={dash.css} />
          {dash.description && <div className="text-gray-500 mb-2 px-1">{dash.description}</div>}
          {dash.filters.length > 0 && (
            <div className="bi-card bi-filter-bar p-3 mb-2 flex flex-wrap gap-3 items-end">
              {dash.filters.map((f: DashFilter) => (
                <FilterControl
                  key={f.id}
                  dashboardId={dashboardId}
                  filter={f}
                  value={values[f.id] ?? f.defaults ?? []}
                  onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))}
                />
              ))}
              <Button type="primary" disabled={!dirty || dash.filters.some((f: DashFilter) => f.required && !(values[f.id] ?? f.defaults)?.length)} onClick={() => setApplied(values)}>
                Apply
              </Button>
              <Button onClick={() => {
                const cleared = Object.fromEntries(dash.filters.map((f: DashFilter) => [f.id, f.required ? f.defaults : []]));
                setValues(cleared);
                setApplied(cleared);
              }}>Clear</Button>
              <Button
                onClick={() => {
                  setValues({});
                  setApplied({});
                }}
              >
                Reset to defaults
              </Button>
            </div>
          )}
          {(!tabs.length || sharedItems.length > 0) && renderGrid(sharedItems)}
          {!!tabs.length && (
            <Tabs className="bi-report-tabs" activeKey={activeKey} onChange={setTabKey}
              items={topTabs.map((tab) => ({
                key: tab.id,
                label: tab.title,
                children: tab.id === activeKey ? renderTab(tab) : null,
              }))} />
          )}
        </div>
      ) : null}
    </StudioShell>
  );
}

function FilterControl({
  dashboardId,
  filter,
  value,
  onChange,
}: {
  dashboardId: number;
  filter: DashFilter;
  value: any[];
  onChange: (v: any[]) => void;
}) {
  const [load, { data, loading }] = useLazyQuery(BI_DASHBOARD_FILTER_VALUES);
  const values: any[] = data?.biDashboardFilterValues || [];
  const temporal = filter.temporal;
  const dateFormat = temporal ? autoTableDateFormat(values) : undefined;
  const options = values.map((v: any) => ({ value: v, label: temporal ? formatDateValue(v, undefined, dateFormat) : String(v) }));
  return (
    <div style={{ minWidth: 200 }}>
      <div className="text-xs font-semibold text-gray-500 mb-1" title={filter.description}>{filter.label}{filter.required && " *"}</div>
      {filter.range ? <DatePicker.RangePicker
        allowClear={!filter.required}
        format="YYYY-MM-DD"
        value={value.length ? [dayjs(value[0]), dayjs(value[1]).subtract(1, "day")] : null}
        presets={[
          { label: "Yesterday", value: [dayjs().subtract(1, "day"), dayjs().subtract(1, "day")] },
          { label: "Today", value: [dayjs(), dayjs()] },
          { label: "Last 7 complete days", value: [dayjs().subtract(7, "day"), dayjs().subtract(1, "day")] },
          { label: "Last 30 complete days", value: [dayjs().subtract(30, "day"), dayjs().subtract(1, "day")] },
        ]}
        onChange={dates => onChange(dates?.[0] && dates[1] ? [dates[0].format("YYYY-MM-DD"), dates[1].add(1, "day").format("YYYY-MM-DD")] : [])}
      /> : <Select
        mode={filter.multi === false ? undefined : "multiple"}
        allowClear={!filter.required}
        showSearch
        optionFilterProp="label"
        className="w-full"
        style={{ minWidth: 200, maxWidth: 360 }}
        placeholder="All"
        loading={loading}
        value={filter.multi === false ? value[0] : value}
        onChange={(v) => onChange(v === undefined || v === null ? [] : Array.isArray(v) ? v : [v])}
        onDropdownVisibleChange={(open) => open && !data && load({ variables: { dashboardId, filterId: filter.id } })}
        options={options}
        maxTagCount="responsive"
      />}
    </div>
  );
}
