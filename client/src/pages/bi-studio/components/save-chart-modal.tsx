import { useMemo, useState } from "react";
import { useQuery } from "@apollo/client";
import { Button, Input, Modal, Radio, Select } from "antd";
import { BI_DASHBOARDS } from "../../../core/data/queries/bi-studio";

const NEW_PREFIX = "__new__:";

export type SaveChartRequest = {
  name: string;
  saveAsNew: boolean;
  /** Existing dashboard id, or a title for a new dashboard. */
  dashboard: { id?: number; title?: string } | null;
  goToDashboard: boolean;
};

/**
 * Superset-style "Save chart" dialog: overwrite or save as a new chart,
 * optionally adding it to an existing or new dashboard.
 */
export default function SaveChartModal({
  isNew,
  initialName,
  initialDashboardId,
  saving,
  onCancel,
  onSave,
}: {
  isNew: boolean;
  initialName: string;
  initialDashboardId?: number | null;
  saving: boolean;
  onCancel: () => void;
  onSave: (req: SaveChartRequest) => void;
}) {
  const [name, setName] = useState(initialName);
  const [mode, setMode] = useState<"overwrite" | "new">("overwrite");
  const [dashboard, setDashboard] = useState<string | undefined>(initialDashboardId ? String(initialDashboardId) : undefined);
  const [search, setSearch] = useState("");

  const { data, loading } = useQuery(BI_DASHBOARDS, { variables: { pageSize: 500 }, fetchPolicy: "network-only" });
  const dashboards: any[] = data?.biDashboards?.items || [];

  const options = useMemo(() => {
    const list = dashboards.map((d) => ({ value: String(d.id), label: d.title }));
    const text = search.trim();
    const exists = list.some((o) => o.label.toLowerCase() === text.toLowerCase());
    return text && !exists
      ? [{ value: NEW_PREFIX + text, label: `+ Create new dashboard "${text}"` }, ...list]
      : list;
  }, [dashboards, search]);

  const target = !dashboard
    ? null
    : dashboard.startsWith(NEW_PREFIX)
      ? { title: dashboard.slice(NEW_PREFIX.length) }
      : { id: Number(dashboard) };
  const canSave = !!name.trim();
  const submit = (goToDashboard: boolean) =>
    onSave({ name: name.trim(), saveAsNew: !isNew && mode === "new", dashboard: target, goToDashboard });

  return (
    <Modal
      open
      title="Save chart"
      onCancel={onCancel}
      footer={[
        <Button key="cancel" onClick={onCancel}>Cancel</Button>,
        <Button key="go" disabled={!canSave || !target} loading={saving} onClick={() => submit(true)}>
          Save & go to dashboard
        </Button>,
        <Button key="save" type="primary" disabled={!canSave} loading={saving} onClick={() => submit(false)}>
          Save
        </Button>,
      ]}
    >
      {!isNew && (
        <Radio.Group className="mb-3" value={mode} onChange={(e) => setMode(e.target.value)}>
          <Radio value="overwrite">Save (overwrite)</Radio>
          <Radio value="new">Save as new chart</Radio>
        </Radio.Group>
      )}
      <div className="flex flex-col gap-1 mb-3">
        <label htmlFor="bi-save-chart-name" className="font-semibold text-sm">Chart name</label>
        <Input id="bi-save-chart-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} onPressEnter={() => canSave && submit(false)} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="bi-save-chart-dashboard" className="font-semibold text-sm">Add to dashboard (optional)</label>
        <Select
          id="bi-save-chart-dashboard"
          showSearch
          allowClear
          loading={loading}
          placeholder="Select a dashboard or type a name to create one"
          value={dashboard}
          searchValue={search}
          onSearch={setSearch}
          onChange={(v) => { setDashboard(v); setSearch(""); }}
          filterOption={(input, opt) => String(opt?.value).startsWith(NEW_PREFIX) || String(opt?.label).toLowerCase().includes(input.toLowerCase())}
          options={options}
          notFoundContent="Type a name to create a new dashboard"
        />
        {target?.title && <div className="text-xs text-gray-500">A new draft (unpublished) dashboard will be created.</div>}
        {target?.id && <div className="text-xs text-gray-500">The chart is added at the bottom of the dashboard (first tab).</div>}
      </div>
    </Modal>
  );
}
