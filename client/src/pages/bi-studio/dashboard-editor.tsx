import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Alert, Button, Empty, Form, Input, Modal, Radio, Select, Spin, Switch, Tabs, Tag, message } from "antd";
import { useNavigate, useParams } from "react-router-dom";
import StudioShell, { gqlError } from "./studio-shell";
import { DashFilter, DashboardGrid, DashboardTab, LayoutItem } from "./components/dashboard-grid";
import { dashboardEditPath, dashboardViewPath } from "./dashboards";
import { DASH_SCOPE, DashboardCss, DashboardCssModal } from "./components/dashboard-css";
import { chartEditPath } from "./datasets";
import { VIZ_OPTIONS } from "./chart-utils";
import { all_routes } from "../../feature-module/router/all_routes";
import {
  BI_CHARTS,
  BI_DASHBOARD,
  BI_DATASET,
  BI_DATASETS,
  BI_SAVE_DASHBOARD,
} from "../../core/data/queries/bi-studio";

const uid = () => Math.random().toString(36).slice(2, 9);
const PREF_KEY = "bi-dashboard-editor-chart-panel";
const readPrefs = (): { mine: boolean; grouped: boolean } => {
  try {
    return { mine: false, grouped: true, ...JSON.parse(localStorage.getItem(PREF_KEY) || "{}") };
  } catch {
    return { mine: false, grouped: true };
  }
};
const snapshot = (v: { title: string; description: string; published: boolean; items: LayoutItem[]; tabs: DashboardTab[]; filters: DashFilter[]; css: string }) =>
  JSON.stringify(v);
const bottom = (items: LayoutItem[]) => items.reduce((m, it) => Math.max(m, it.y + it.h), 0);
const SHARED_TAB = { id: "__shared__", title: "Shared content" };
const DEFAULT_SIZE: Record<string, { w: number; h: number }> = {
  big_number: { w: 3, h: 4 },
  table: { w: 12, h: 9 },
  pie: { w: 4, h: 8 },
  donut: { w: 4, h: 8 },
};

export default function BiDashboardEditor() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();

  const [title, setTitle] = useState("Untitled dashboard");
  const [description, setDescription] = useState("");
  const [published, setPublished] = useState(false);
  const [items, setItems] = useState<LayoutItem[]>([]);
  const [tabs, setTabs] = useState<DashboardTab[]>([]);
  const [activeKey, setActiveKey] = useState(SHARED_TAB.id);
  // Selected sub-tab per top-level tab.
  const [activeSubs, setActiveSubs] = useState<Record<string, string>>({});
  const [tabDialog, setTabDialog] = useState<{ tab: DashboardTab; isNew: boolean } | null>(null);
  const [filters, setFilters] = useState<DashFilter[]>([]);
  const [css, setCss] = useState("");
  const [cssOpen, setCssOpen] = useState(false);
  const [chartSearch, setChartSearch] = useState("");
  const [filterModal, setFilterModal] = useState(false);
  const [editingFilter, setEditingFilter] = useState<DashFilter>();
  const [knownNames, setKnownNames] = useState<Map<number, string>>(new Map());
  const [prefs, setPrefs] = useState(readPrefs);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [baseline, setBaseline] = useState(() =>
    snapshot({ title: "Untitled dashboard", description: "", published: false, items: [], tabs: [], filters: [], css: "" }));

  const { loading, error } = useQuery(BI_DASHBOARD, {
    variables: { id: Number(id) },
    skip: isNew,
    fetchPolicy: "network-only",
    onCompleted: (d) => {
      const dash = d?.biDashboard;
      if (!dash) return;
      setTitle(dash.title);
      setDescription(dash.description || "");
      setPublished(!!dash.published);
      setItems(dash.layout || []);
      setTabs(dash.tabs || []);
      setActiveKey((dash.tabs || []).find((t: DashboardTab) => !t.parentId)?.id || SHARED_TAB.id);
      setFilters(dash.filters || []);
      setCss(dash.css || "");
      setKnownNames(new Map((dash.charts || []).map((c: any) => [c.id, c.name])));
      setBaseline(snapshot({
        title: dash.title, description: dash.description || "", published: !!dash.published,
        items: dash.layout || [], tabs: dash.tabs || [], filters: dash.filters || [], css: dash.css || "",
      }));
    },
  });
  const { data: chartsData, loading: loadingCharts, refetch: refetchCharts } = useQuery(BI_CHARTS, {
    variables: { search: chartSearch || null, pageSize: 200 },
    fetchPolicy: "network-only",
  });
  const [save, { loading: saving }] = useMutation(BI_SAVE_DASHBOARD);

  useEffect(() => {
    const onFocus = () => { void refetchCharts().catch(() => undefined); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetchCharts]);

  const allCharts: any[] = chartsData?.biCharts?.items || [];
  const chartNames = useMemo(
    () => new Map<number, string>([...knownNames, ...allCharts.map((c) => [c.id, c.name] as [number, string])]),
    [allCharts, knownNames],
  );
  const updatePrefs = (patch: Partial<ReturnType<typeof readPrefs>>) => setPrefs((current) => {
    const next = { ...current, ...patch };
    localStorage.setItem(PREF_KEY, JSON.stringify(next));
    return next;
  });
  const shownCharts = prefs.mine ? allCharts.filter((c) => c.mine) : allCharts;
  // Charts grouped by their dataset (table), alphabetically.
  const chartGroups = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; charts: any[] }>();
    for (const c of shownCharts) {
      const key = String(c.datasetId ?? "none");
      if (!groups.has(key)) groups.set(key, { key, label: c.datasetName || (c.datasetId ? `Dataset #${c.datasetId}` : "No dataset"), charts: [] });
      groups.get(key)!.charts.push(c);
    }
    return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [shownCharts]);
  const dirty = snapshot({ title, description, published, items, tabs, filters, css }) !== baseline;
  const topTabs = tabs.filter((tab) => !tab.parentId);
  const childrenOf = (parentId: string) => tabs.filter((tab) => tab.parentId === parentId);
  const activeTop = topTabs.find((tab) => tab.id === activeKey);
  const subTabs = activeTop ? childrenOf(activeTop.id) : [];
  const activeSub = subTabs.find((tab) => tab.id === activeSubs[activeTop!.id]) || subTabs[0];
  // The tab whose widgets are on the canvas: the selected sub-tab, else the top-level tab.
  const currentTab = activeSub || activeTop;
  const tabId = currentTab?.id;
  const visibleItems = items.filter((it) => it.tabId === tabId);
  const usedChartIds = new Set(visibleItems.filter((it) => it.type === "chart").map((it) => it.chartId));
  const hasShared = items.some((it) => !it.tabId) && tabs.length > 0;
  const topOptions = hasShared ? [SHARED_TAB, ...topTabs] : topTabs;
  const tabPath = (tab: DashboardTab) => {
    const parent = tab.parentId && tabs.find((t) => t.id === tab.parentId);
    return parent ? `${parent.title} / ${tab.title}` : tab.title;
  };
  // Widgets live in sub-tabs, or in top-level tabs that have no sub-tabs.
  const moveTargets = [
    ...(hasShared ? [SHARED_TAB] : []),
    ...tabs.filter((tab) => !tabs.some((t) => t.parentId === tab.id)).map((tab) => ({ id: tab.id, title: tabPath(tab) })),
  ].filter((tab) => tab.id !== (tabId || SHARED_TAB.id));

  const selectTab = (target: string) => {
    const tab = tabs.find((t) => t.id === target);
    if (tab?.parentId) {
      setActiveKey(tab.parentId);
      setActiveSubs((current) => ({ ...current, [tab.parentId!]: tab.id }));
    } else {
      setActiveKey(target);
    }
  };

  const addItem = (item: Omit<LayoutItem, "i" | "x" | "y" | "tabId">) =>
    setItems((current) => [...current, { ...item, i: uid(), x: 0, y: bottom(current.filter((it) => it.tabId === tabId)), tabId }]);

  const addChart = (c: any) => {
    const size = DEFAULT_SIZE[c.vizType] || { w: 6, h: 7 };
    addItem({ type: "chart", chartId: c.id, ...size });
  };
  const addText = () => addItem({ type: "text", text: "", title: "Notes", w: 12, h: 2 });

  const moveWidget = (i: string, destination: string) => {
    const nextTab = destination === SHARED_TAB.id ? undefined : destination;
    selectTab(destination);
    setItems((current) => {
      const y = bottom(current.filter((it) => it.tabId === nextTab));
      return current.map((it) => it.i === i ? { ...it, tabId: nextTab, y } : it);
    });
  };

  /** Moves a tab left/right among its siblings (same level, same parent). */
  const reorderTab = (tab: DashboardTab, offset: number) => setTabs((current) => {
    const siblings = current.filter((t) => t.parentId === tab.parentId);
    const other = siblings[siblings.findIndex((t) => t.id === tab.id) + offset];
    if (!other) return current;
    const a = current.findIndex((t) => t.id === tab.id);
    const b = current.findIndex((t) => t.id === other.id);
    const next = [...current];
    [next[a], next[b]] = [next[b], next[a]];
    return next;
  });

  const removeTab = (tab: DashboardTab) => {
    const siblings = tabs.filter((t) => t.parentId === tab.parentId);
    const index = siblings.findIndex((t) => t.id === tab.id);
    const neighbour = siblings[index + 1] || siblings[index - 1];
    setTabs((current) => current.filter((t) => t.id !== tab.id));
    if (tab.parentId) {
      setActiveSubs((current) => ({ ...current, [tab.parentId!]: neighbour?.id || "" }));
    } else {
      setActiveKey(neighbour?.id || SHARED_TAB.id);
    }
  };

  const saveTab = () => {
    if (!tabDialog?.tab.title.trim()) return;
    const next = { ...tabDialog.tab, title: tabDialog.tab.title.trim() };
    if (!tabDialog.isNew) {
      setTabs((current) => current.map((tab) => tab.id === next.id ? next : tab));
    } else if (next.parentId) {
      // First sub-tab: the parent's widgets move into it.
      if (!childrenOf(next.parentId).length) {
        setItems((current) => current.map((it) => it.tabId === next.parentId ? { ...it, tabId: next.id } : it));
      }
      setTabs((current) => [...current, next]);
      setActiveKey(next.parentId);
      setActiveSubs((current) => ({ ...current, [next.parentId!]: next.id }));
    } else {
      if (!tabs.length) setItems((current) => current.map((it) => ({ ...it, tabId: next.id })));
      setTabs((current) => [...current, next]);
      setActiveKey(next.id);
    }
    setTabDialog(null);
  };

  const tabToolbar = (level: "tab" | "sub-tab", tab: DashboardTab | undefined, siblings: DashboardTab[], parentId?: string) => {
    const index = tab ? siblings.findIndex((t) => t.id === tab.id) : -1;
    const hasWidgets = !!tab && items.some((it) => it.tabId === tab.id);
    const hasChildren = !!tab && tabs.some((t) => t.parentId === tab.id);
    const noun = level === "tab" ? "tab" : "sub-tab";
    return (
      <div className="flex flex-wrap items-center gap-2 px-2 pt-2">
        <Button size="small" icon={<i className="ti ti-plus" />}
          onClick={() => setTabDialog({ tab: { id: uid(), title: "", ...(parentId ? { parentId } : {}) }, isNew: true })}>
          Add {noun}
        </Button>
        {level === "tab" && activeTop && !subTabs.length && (
          <Button size="small" icon={<i className="ti ti-subtask" />}
            title="Widgets on this tab move into the first sub-tab"
            onClick={() => setTabDialog({ tab: { id: uid(), title: "", parentId: activeTop.id }, isNew: true })}>
            Add sub-tab
          </Button>
        )}
        {tab && (
          <>
            <Button size="small" onClick={() => setTabDialog({ tab, isNew: false })}>Rename {noun}</Button>
            <Button size="small" aria-label={`Move ${noun} left`} title={`Move ${noun} left`} disabled={index <= 0}
              icon={<i className="ti ti-arrow-left" />} onClick={() => reorderTab(tab, -1)} />
            <Button size="small" aria-label={`Move ${noun} right`} title={`Move ${noun} right`} disabled={index === siblings.length - 1}
              icon={<i className="ti ti-arrow-right" />} onClick={() => reorderTab(tab, 1)} />
            <Button size="small" danger disabled={hasWidgets || hasChildren}
              title={hasChildren ? "Remove its sub-tabs first" : hasWidgets ? "Move or remove the widgets in this tab first" : `Remove empty ${noun}`}
              onClick={() => removeTab(tab)}>Remove {noun}</Button>
          </>
        )}
      </div>
    );
  };

  /** Saves the dashboard; returns its id, or null when saving failed. */
  const persist = async (): Promise<number | null> => {
    try {
      const res = await save({
        variables: { id: isNew ? null : Number(id), input: { title, description, published, layout: items, tabs, filters, css } },
      });
      const saved = res.data?.biSaveDashboard;
      setBaseline(snapshot({ title, description, published, items, tabs, filters, css }));
      message.success("Dashboard saved");
      return saved?.id ?? null;
    } catch (e) {
      message.error(gqlError(e));
      return null;
    }
  };

  const onSave = async (andView = false) => {
    const savedId = await persist();
    if (andView && savedId) navigate(dashboardViewPath(savedId));
    else if (isNew && savedId) navigate(dashboardEditPath(savedId), { replace: true });
  };

  // Opens the chart builder; its save dialog preselects this dashboard and
  // "Save & go to dashboard" returns here with the chart placed on the canvas.
  const newChart = () => {
    const go = (dashId: number | null) =>
      navigate(chartEditPath("new") + (dashId ? `?dashboardId=${dashId}` : ""));
    if (!dirty) return go(isNew ? null : Number(id));
    Modal.confirm({
      title: "Save dashboard changes first?",
      content: "You have unsaved changes on this dashboard. Save them before creating a new chart, or they will be lost.",
      okText: "Save & continue",
      cancelText: "Stay here",
      onOk: async () => {
        const savedId = await persist();
        if (savedId) go(savedId);
      },
    });
  };

  if (!isNew && loading) return <StudioShell title="Dashboard" hideTabs><Spin /></StudioShell>;
  if (!isNew && error) return <StudioShell title="Dashboard" hideTabs><Alert type="error" showIcon message={gqlError(error)} /></StudioShell>;

  const canvas = visibleItems.length ? (
    <DashboardGrid
      key={tabId || SHARED_TAB.id}
      editable
      canEditCharts
      items={visibleItems}
      chartNames={chartNames}
      moveTargets={moveTargets}
      onMove={moveWidget}
      onLayoutChange={(next) => setItems((current) => {
        const positions = new Map(next.map((it) => [it.i, it]));
        return current.map((it) => {
          const position = positions.get(it.i);
          return position && it.tabId === tabId ? { ...it, x: position.x, y: position.y, w: position.w, h: position.h } : it;
        });
      })}
      onRemove={(i) => {
        if (!tabId && topTabs.length && visibleItems.length === 1) setActiveKey(topTabs[0].id);
        setItems((current) => current.filter((it) => it.i !== i));
      }}
      onItemChange={(i, patch) => setItems((s) => s.map((x) => (x.i === i ? { ...x, ...patch } : x)))}
    />
  ) : (
    <div className="flex items-center justify-center" style={{ minHeight: 400 }}>
      <Empty description="Add charts from the left panel." />
    </div>
  );

  return (
    <StudioShell
      title={isNew ? "New Dashboard" : `Edit: ${title}`}
      breadcrumb={["BI Studio", "Dashboards", isNew ? "New" : title]}
      hideTabs
      actions={
        <>
          <Button icon={<i className="ti ti-brush" />} onClick={() => setCssOpen(true)}>
            CSS{css ? " •" : ""}
          </Button>
          <span className="text-sm">Published</span>
          <Switch checked={published} onChange={setPublished} />
          <Button onClick={() => navigate(isNew ? all_routes.biDashboards : dashboardViewPath(id!))}>Cancel</Button>
          <Button loading={saving} onClick={() => onSave(false)}>
            Save
          </Button>
          <Button type="primary" loading={saving} onClick={() => onSave(true)}>
            Save & View
          </Button>
        </>
      }
    >
      <div className="grid gap-3" style={{ gridTemplateColumns: "280px 1fr" }}>
        {/* ── Side panel ───────────────────────────── */}
        <div className="bi-card p-3 flex flex-col gap-2 overflow-auto" style={{ maxHeight: "calc(100vh - 170px)", position: "sticky", top: 70 }}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dashboard title" className="font-semibold" />
          <Input.TextArea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Description (optional)" />

          <div className="bi-section-title flex justify-between items-center">
            <span>Filters</span>
            <Button size="small" type="link" onClick={() => { setEditingFilter(undefined); setFilterModal(true); }}>
              + Add
            </Button>
          </div>
          {!filters.some(f => f.range) && <div className="text-xs text-gray-500">Yesterday applies automatically. Add a time range to customize or disable it.</div>}
          {filters.map((f) => (
            <div key={f.id} className="flex items-center justify-between text-sm border rounded px-2 py-1">
              <Button type="link" size="small" className="truncate" onClick={() => { setEditingFilter(f); setFilterModal(true); }}>
                <i className="ti ti-filter me-1 text-gray-400" />
                {f.label} <span className="text-gray-400">({f.column || "Automatic"})</span>
              </Button>
              <Button size="small" type="text" danger icon={<i className="ti ti-x" />} onClick={() => setFilters((s) => s.filter((x) => x.id !== f.id))} />
            </div>
          ))}

          <div className="bi-section-title flex justify-between items-center">
            <span>Charts</span>
            <Button size="small" type="link" onClick={newChart}>
              + New chart
            </Button>
          </div>
          <Input.Search size="small" allowClear placeholder="Search charts" onSearch={setChartSearch} />
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="bi-my-charts">Show only my charts</label>
            <Switch id="bi-my-charts" size="small" checked={prefs.mine} onChange={(mine) => updatePrefs({ mine })} />
          </div>
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="bi-group-charts">Group by dataset</label>
            <Switch id="bi-group-charts" size="small" checked={prefs.grouped} onChange={(grouped) => updatePrefs({ grouped })} />
          </div>
          <Spin spinning={loadingCharts}>
            <div className="flex flex-col gap-1">
              {prefs.grouped
                ? chartGroups.map((g) => {
                  const open = !collapsed.has(g.key);
                  return (
                    <div key={g.key}>
                      <button
                        type="button"
                        aria-expanded={open}
                        className="w-full flex items-center gap-1 px-1 py-1 text-xs font-semibold text-gray-600 bg-gray-50 rounded border-0 text-left"
                        onClick={() => setCollapsed((current) => {
                          const next = new Set(current);
                          if (next.has(g.key)) next.delete(g.key); else next.add(g.key);
                          return next;
                        })}
                      >
                        <i className={`ti ti-chevron-${open ? "down" : "right"}`} />
                        <i className="ti ti-table" />
                        <span className="flex-1 truncate" title={g.label}>{g.label}</span>
                        <span className="text-gray-400 font-normal">{g.charts.length}</span>
                      </button>
                      {open && (
                        <div className="flex flex-col gap-1 ps-2 mt-1">
                          {g.charts.map((c) => (
                            <ChartRow key={c.id} chart={c} added={usedChartIds.has(c.id)} onAdd={() => addChart(c)} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
                : shownCharts.map((c) => (
                  <ChartRow key={c.id} chart={c} showDataset added={usedChartIds.has(c.id)} onAdd={() => addChart(c)} />
                ))}
              {!loadingCharts && shownCharts.length === 0 && (
                <div className="text-xs text-gray-400">
                  {prefs.mine && allCharts.length ? "You have not created any charts yet." : "No charts — create one first."}
                </div>
              )}
            </div>
          </Spin>
          <Button size="small" type="dashed" icon={<i className="ti ti-text-size" />} onClick={addText}>
            Add text block
          </Button>
        </div>

        {/* ── Canvas ───────────────────────────────── */}
        <div className={`bi-dashboard ${DASH_SCOPE} min-w-0`} style={{ background: "#f3f4f6", borderRadius: 10, padding: 6, minHeight: 500 }}>
          <DashboardCss css={css} />
          {tabToolbar("tab", activeTop, topTabs)}
          {topTabs.length ? (
            <Tabs className="bi-report-tabs px-2" activeKey={activeKey} onChange={setActiveKey}
              items={topOptions.map((tab) => ({
                key: tab.id,
                label: tab.title,
                children: tab.id !== activeKey ? null : subTabs.length ? (
                  <div className="bi-sub-tabs-panel">
                    {tabToolbar("sub-tab", activeSub, subTabs, activeTop!.id)}
                    <Tabs className="bi-report-tabs bi-sub-tabs px-2" size="small" activeKey={activeSub?.id}
                      onChange={(key) => setActiveSubs((current) => ({ ...current, [activeTop!.id]: key }))}
                      items={subTabs.map((sub) => ({ key: sub.id, label: sub.title, children: sub.id === activeSub?.id ? canvas : null }))} />
                  </div>
                ) : canvas,
              }))} />
          ) : canvas}
        </div>
      </div>

      {tabDialog && (
        <Modal open
          title={`${tabDialog.isNew ? "Add" : "Rename"} ${tabDialog.tab.parentId ? "sub-tab" : "tab"}${tabDialog.tab.parentId ? ` in "${tabs.find((t) => t.id === tabDialog.tab.parentId)?.title || ""}"` : ""}`}
          onCancel={() => setTabDialog(null)}
          onOk={saveTab} okButtonProps={{ disabled: !tabDialog.tab.title.trim() }}>
          <Input autoFocus value={tabDialog.tab.title} aria-label="Tab name" placeholder="Tab name" onPressEnter={saveTab}
            onChange={(e) => setTabDialog({ ...tabDialog, tab: { ...tabDialog.tab, title: e.target.value } })} />
        </Modal>
      )}
      {cssOpen && (
        <DashboardCssModal value={css} onClose={() => setCssOpen(false)} onSave={(next) => { setCss(next); setCssOpen(false); }} />
      )}
      {filterModal && (
        <FilterModal
          existing={editingFilter}
          chartIds={Array.from(new Set(items.flatMap(it => it.chartId ? [it.chartId] : [])))}
          charts={allCharts}
          onClose={() => setFilterModal(false)}
          onAdd={(f) => {
            setFilters(s => {
              if (editingFilter) return s.map(x => x.id === editingFilter.id ? f : x);
              return [...s.filter(x => !(f.range && x.id === "__date")), f];
            });
            setFilterModal(false);
          }}
        />
      )}
    </StudioShell>
  );
}

function ChartRow({ chart, added, showDataset, onAdd }: { chart: any; added: boolean; showDataset?: boolean; onAdd: () => void }) {
  const viz = VIZ_OPTIONS.find((o) => o.value === chart.vizType);
  return (
    <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-100 text-sm">
      <i className={`${viz?.icon || "ti ti-chart-bar"} text-gray-400`} />
      <span className="flex-1 min-w-0" title={`${chart.name}${chart.datasetName ? ` — ${chart.datasetName}` : ""}`}>
        <span className="block truncate">{chart.name}</span>
        {showDataset && chart.datasetName && <span className="block truncate text-xs text-gray-400">{chart.datasetName}</span>}
      </span>
      {added && <Tag className="m-0" color="green">added</Tag>}
      <Button size="small" type="text" aria-label={`Add ${chart.name}`} icon={<i className="ti ti-plus" />} onClick={onAdd} />
    </div>
  );
}

function FilterModal({ onClose, onAdd, existing, chartIds, charts }: {
  onClose: () => void; onAdd: (f: DashFilter) => void; existing?: DashFilter; chartIds: number[]; charts: any[];
}) {
  const [form] = Form.useForm();
  const range = Form.useWatch("range", form);
  const required = Form.useWatch("required", form);
  const datasetId = Form.useWatch("datasetId", form);
  const { data: dsList } = useQuery(BI_DATASETS, { variables: { pageSize: 500 } });
  const { data: ds } = useQuery(BI_DATASET, { variables: { id: datasetId }, skip: !datasetId });

  return (
    <Modal
      open
      title={existing ? "Edit dashboard filter" : "Add dashboard filter"}
      onCancel={onClose}
      onOk={async () => {
        const v = await form.validateFields();
        onAdd({ ...v, datasetId: v.datasetId || 0, column: v.column || "",
          id: existing && existing.id !== "__date" ? existing.id : uid(),
          label: v.label || v.column || "Date range", multi: v.multi !== false });
      }}
      okText="Save filter"
    >
      <p className="text-gray-500 text-sm">
        {range ? "Automatic uses each chart’s time column or the only date column in its dataset. Choose a dataset to specify a time column." :
          "Values come from the selected dataset. The filter applies to charts with a matching column."}
      </p>
      <Form form={form} layout="vertical" initialValues={{ multi: true, range: false, preset: "yesterday", sort: "auto", ...existing,
        datasetId: existing?.datasetId || undefined, column: existing?.column || undefined }}>
        <Tabs items={[{key: "settings", label: "Settings", children: <>
        <Form.Item name="range" label="Filter type">
          <Radio.Group onChange={() => form.setFieldValue("column", undefined)}>
            <Radio value={false}>Value</Radio>
            <Radio value={true}>Time range</Radio>
          </Radio.Group>
        </Form.Item>
        <Form.Item name="datasetId" label="Dataset" rules={[{ required: !range }]}>
          <Select
            allowClear={range}
            placeholder={range ? "Automatic" : "Select a dataset"}
            showSearch
            optionFilterProp="label"
            options={(dsList?.biDatasets?.items || []).map((d: any) => ({ value: d.id, label: d.name }))}
            onChange={() => form.setFieldValue("column", undefined)}
          />
        </Form.Item>
        <Form.Item name="column" hidden={range && !datasetId} label={range ? "Time column" : "Column"} rules={[{ required: !range || !!datasetId }]}>
          <Select showSearch options={(ds?.biDataset?.columns || []).filter((c: any) => !range || c.isTemporal).map((c: any) => ({ value: c.name, label: c.name }))} />
        </Form.Item>
        <Form.Item name="label" label="Label">
          <Input placeholder="Shown above the filter" />
        </Form.Item>
        <Form.Item name="description" label="Description"><Input.TextArea rows={2} /></Form.Item>
        <Form.Item name="required" label="Filter value is required" valuePropName="checked"><Switch /></Form.Item>
        {range ? <Form.Item name="preset" label="Default time range" rules={[{ validator: (_, value) =>
          required && value === "off" ? Promise.reject(new Error("Choose a required default")) : Promise.resolve() }]}>
          <Select options={[
            {value:"off", label:"Disabled (all dates)"}, {value:"yesterday", label:"Yesterday"},
            {value:"today", label:"Today"}, {value:"week", label:"Last 7 complete days"}, {value:"month", label:"Last 30 complete days"}
          ]} />
        </Form.Item> : <>
        <Form.Item name="initial" label="Default value" rules={[{required: !!required, whitespace:true}]}><Input /></Form.Item>
        <Form.Item name="search" label="Pre-filter available values"><Input placeholder="Contains text" /></Form.Item>
        <Form.Item name="sort" label="Sort filter values"><Select options={[
          {value:"auto",label:"Automatic"}, {value:"none",label:"Unsorted"}, {value:"asc",label:"Value ascending"},
          {value:"desc",label:"Value descending"}, {value:"countAsc",label:"Row count ascending"}, {value:"countDesc",label:"Row count descending"}
        ]} /></Form.Item>
        <Form.Item name="multi" label="Allow multiple values" valuePropName="checked">
          <Switch />
        </Form.Item>
        </>}
        </>}, {key:"scope", label:"Scoping", forceRender:true, children:
          <Form.Item name="scope" label="Apply to charts">
            <Select mode="multiple" allowClear placeholder="All compatible charts" options={chartIds.map(id => ({
              value:id, label:charts.find(c => c.id === id)?.name || "Chart " + id
            }))} />
          </Form.Item>}]} />
      </Form>
    </Modal>
  );
}
