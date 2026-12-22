import { ReactNode, useEffect } from "react";
import { useLazyQuery, useQuery } from "@apollo/client";
import { Alert, Button, Dropdown, Input, Spin, message } from "antd";
import { Link } from "react-router-dom";
import { GridLayout, useContainerWidth } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import ChartView from "./chart-view";
import { BI_CHART_DATA, BI_DASHBOARD_CHART_CSV, BI_DASHBOARD_CHART_DATA } from "../../../core/data/queries/bi-studio";
import { gqlError } from "../studio-shell";
import { chartEditPath } from "../datasets";

/** A report tab; `parentId` makes it a sub-tab of a top-level tab. */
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

/** `temporal` (set by the server when loading) marks a date column: values are shown as dates. */
export type DashFilter = {
  id: string; label: string; column: string; datasetId: number; multi?: boolean; temporal?: boolean;
  range?: boolean; defaults?: any[]; required?: boolean; description?: string; preset?: string;
  scope?: number[]; initial?: string; search?: string; sort?: string;
};

export const ROW_HEIGHT = 40;

/** Loads and renders one chart. Viewers go through the dashboard-scoped query. */
export function ChartCard({
  chartId,
  dashboardId,
  filters,
  refreshKey,
  refreshOnFocus,
  height,
}: {
  chartId: number;
  dashboardId?: number | null;
  filters?: any[];
  refreshKey?: number;
  refreshOnFocus?: boolean;
  height: number;
}) {
  const scoped = !!dashboardId;
  const { data, loading, error, refetch } = useQuery(scoped ? BI_DASHBOARD_CHART_DATA : BI_CHART_DATA, {
    variables: scoped ? { dashboardId, chartId, filters: filters || [] } : { chartId, filters: filters || [] },
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });
  useEffect(() => {
    if (refreshKey) refetch();
  }, [refreshKey, refetch]);
  useEffect(() => {
    if (!refreshOnFocus) return;
    const onFocus = () => { void refetch().catch(() => undefined); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshOnFocus, refetch]);

  const result = scoped ? data?.biDashboardChartData : data?.biChartData;
  if (error) return <Alert type="error" showIcon message="Failed to load chart" description={gqlError(error)} />;
  return (
    <Spin spinning={loading}>
      <div style={{ height }}>{result && <ChartView result={result} height={height} />}</div>
    </Spin>
  );
}

export function DashboardGrid({
  items,
  editable,
  dashboardId,
  filters,
  refreshKey,
  chartNames,
  canDownload,
  canEditCharts,
  moveTargets,
  onMove,
  onLayoutChange,
  onRemove,
  onItemChange,
}: {
  items: LayoutItem[];
  editable?: boolean;
  dashboardId?: number | null;
  filters?: any[];
  refreshKey?: number;
  chartNames: Map<number, string>;
  canDownload?: boolean;
  canEditCharts?: boolean;
  moveTargets?: DashboardTab[];
  onMove?: (i: string, tabId: string) => void;
  onLayoutChange?: (items: LayoutItem[]) => void;
  onRemove?: (i: string) => void;
  onItemChange?: (i: string, patch: Partial<LayoutItem>) => void;
}) {
  const { width, containerRef, mounted } = useContainerWidth();
  const layout = items.map((it) => ({ i: it.i, x: it.x, y: it.y, w: it.w, h: it.h, minW: Math.min(it.w, 2), minH: Math.min(it.h, 2) }));

  return (
    <div ref={containerRef} className="w-full">
      {mounted && width > 0 && (
        <GridLayout
          width={width}
          layout={layout}
          gridConfig={{ cols: 12, rowHeight: ROW_HEIGHT, margin: [12, 12] }}
          dragConfig={{ enabled: !!editable, handle: ".bi-drag" }}
          resizeConfig={{ enabled: !!editable }}
          onLayoutChange={(next: any) => {
            if (!editable || !onLayoutChange) return;
            const pos = new Map<string, any>(next.map((l: any) => [l.i, l]));
            const changed = items.some((it) => {
              const p = pos.get(it.i);
              return p && (p.x !== it.x || p.y !== it.y || p.w !== it.w || p.h !== it.h);
            });
            if (changed) onLayoutChange(items.map((it) => ({ ...it, ...pick(pos.get(it.i)) })));
          }}
        >
          {items.map((it) => {
            const bodyHeight = it.h * ROW_HEIGHT + (it.h - 1) * 12 - 44;
            const title = it.title || (it.type === "chart" ? chartNames.get(it.chartId!) || `Chart #${it.chartId}` : "");
            return (
              <div key={it.i} className={`bi-card bi-widget bi-widget-${it.type} flex flex-col overflow-hidden`}>
                <WidgetHeader
                  title={title}
                  editable={editable}
                  onRemove={() => onRemove?.(it.i)}
                  onTitle={(t) => onItemChange?.(it.i, { title: t })}
                  actions={
                    <>
                      {canEditCharts && it.chartId && (
                        <Link className="ant-btn ant-btn-text ant-btn-sm ant-btn-icon-only" to={chartEditPath(it.chartId)}
                          title="Edit chart" aria-label={`Edit chart: ${title}`}>
                          <i className="ti ti-edit" />
                        </Link>
                      )}
                      {editable && !!moveTargets?.length && (
                        <Dropdown trigger={["click"]} menu={{
                          items: moveTargets.map((tab) => ({ key: tab.id, label: tab.title })),
                          onClick: ({ key }) => onMove?.(it.i, key),
                        }}>
                          <Button size="small" type="text" icon={<i className="ti ti-arrows-exchange" />}
                            title="Move to tab" aria-label={`Move ${title || "widget"} to tab`} />
                        </Dropdown>
                      )}
                      {!editable && canDownload && dashboardId && it.chartId && (
                        <DownloadChartButton dashboardId={dashboardId} chartId={it.chartId} filters={filters} title={title} />
                      )}
                    </>
                  }
                />
                <div className="bi-widget-body px-2 pb-2 flex-1 min-h-0 overflow-auto">
                  {it.type === "chart" ? (
                    <ChartCard chartId={it.chartId!} dashboardId={dashboardId} filters={filters} refreshKey={refreshKey}
                      refreshOnFocus={canEditCharts} height={Math.max(bodyHeight, 32)} />
                  ) : editable ? (
                    <Input.TextArea
                      value={it.text}
                      placeholder="Text / notes"
                      onChange={(e) => onItemChange?.(it.i, { text: e.target.value })}
                      style={{ height: "100%", resize: "none" }}
                    />
                  ) : (
                    <div className="whitespace-pre-wrap text-sm">{it.text}</div>
                  )}
                </div>
              </div>
            );
          })}
        </GridLayout>
      )}
    </div>
  );
}

function WidgetHeader({
  title,
  editable,
  onRemove,
  onTitle,
  actions,
}: {
  title: string;
  editable?: boolean;
  onRemove: () => void;
  onTitle: (t: string) => void;
  actions?: ReactNode;
}): ReactNode {
  return (
    <div className="bi-widget-header flex items-center gap-1 px-3 py-2" style={{ minHeight: 40 }}>
      {editable && <i className="ti ti-grip-vertical bi-drag cursor-move text-gray-400" />}
      {editable ? (
        <Input variant="borderless" size="small" className="font-semibold flex-1" value={title} onChange={(e) => onTitle(e.target.value)} />
      ) : (
        <div className="font-semibold flex-1 truncate">{title}</div>
      )}
      {actions}
      {editable && <Button size="small" type="text" danger icon={<i className="ti ti-x" />} title="Remove widget" aria-label="Remove widget" onClick={onRemove} />}
    </div>
  );
}

function DownloadChartButton({ dashboardId, chartId, filters, title }: {
  dashboardId: number;
  chartId: number;
  filters?: any[];
  title: string;
}) {
  const [download, { loading }] = useLazyQuery(BI_DASHBOARD_CHART_CSV, { fetchPolicy: "no-cache" });

  const saveCsv = async () => {
    try {
      const { data, error } = await download({ variables: { dashboardId, chartId, filters } });
      if (error) throw error;
      if (typeof data?.biDashboardChartCsv !== "string") throw new Error("No CSV data returned");
      const url = URL.createObjectURL(new Blob(["\uFEFF", data.biDashboardChartCsv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title.replace(/[^\p{L}\p{N}_ -]/gu, "_") || `chart-${chartId}`}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      message.error(gqlError(error));
    }
  };

  return (
    <Button size="small" type="text" icon={<i className="ti ti-download" />} title="Download CSV"
      aria-label={`Download ${title} CSV`} loading={loading} onClick={saveCsv}
    />
  );
}

const pick = (l: any) => (l ? { x: l.x, y: l.y, w: l.w, h: l.h } : {});
