import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Alert, Button, Card, Checkbox, Empty, Input, Pagination, Popconfirm, Spin, Tag, message } from "antd";
import { useNavigate } from "react-router-dom";
import StudioShell, { gqlError, useBiStatus } from "./studio-shell";
import { ExportButton, ImportButton } from "./components/transfer";
import DashboardPermissionsModal from "./components/dashboard-permissions";
import { all_routes } from "../../feature-module/router/all_routes";
import { BI_DASHBOARDS, BI_DELETE_DASHBOARD } from "../../core/data/queries/bi-studio";

export const dashboardViewPath = (id: number | string) => all_routes.biDashboardView.replace(":id", String(id));
export const dashboardEditPath = (id: number | string) => all_routes.biDashboardEdit.replace(":id", String(id));
/** Read-only viewer (Analytics → BI Dashboards). */
export const dashboardViewerPath = (id: number | string) => all_routes.biViewerDashboard.replace(":id", String(id));

/**
 * Dashboard list.
 *  - viewOnly (Analytics → BI Dashboards): open dashboards only, no studio tabs,
 *    no create / edit / delete / import / export.
 *  - default (BI Studio → Dashboards): full management incl. import / export.
 */
export default function BiDashboards({ viewOnly = false }: { viewOnly?: boolean }) {
  const navigate = useNavigate();
  const status = useBiStatus();
  const canManage = !viewOnly && status.canManage === true;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [permissionsDashboard, setPermissionsDashboard] = useState<{ id: number; title: string } | null>(null);
  const { data, loading, error, refetch } = useQuery(BI_DASHBOARDS, {
    variables: { search: search || null, page, pageSize: 24, publishedOnly: viewOnly },
    fetchPolicy: "network-only",
  });
  const [remove] = useMutation(BI_DELETE_DASHBOARD);
  const result = data?.biDashboards || { count: 0, items: [] };

  const toggle = (id: number, on: boolean) => setSelected((s) => (on ? [...s, id] : s.filter((x) => x !== id)));
  const open = (id: number) => navigate(viewOnly ? dashboardViewerPath(id) : dashboardViewPath(id));

  return (
    <StudioShell
      title={viewOnly ? "Historical Report" : "Dashboards"}
      breadcrumb={viewOnly ? ["Analytics", "Historical Report"] : undefined}
      hideTabs={viewOnly}
      actions={
        <>
          <Input.Search allowClear placeholder="Search dashboards" onSearch={(v) => { setPage(0); setSearch(v); }} style={{ width: 240 }} />
          {canManage && (
            <>
              <ImportButton kind="dashboard" onDone={refetch} />
              <ExportButton kind="dashboard" ids={selected} />
              <Button type="primary" icon={<i className="ti ti-plus" />} onClick={() => navigate(dashboardEditPath("new"))}>
                New Dashboard
              </Button>
            </>
          )}
        </>
      }
    >
      <Spin spinning={loading}>
        {error ? (
          <Alert type="error" showIcon message={gqlError(error)} />
        ) : result.items.length === 0 && !loading ? (
          <div className="bi-card p-5">
            <Empty description={viewOnly ? "No dashboards available yet" : "No dashboards yet"} />
          </div>
        ) : (
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {result.items.map((d: any) => (
              <Card
                key={d.id}
                hoverable
                size="small"
                onClick={() => open(d.id)}
                actions={
                  canManage
                    ? [
                        <span key="e" onClick={(e) => { e.stopPropagation(); navigate(dashboardEditPath(d.id)); }}>
                          <i className="ti ti-edit me-1" />
                          Edit
                        </span>,
                        <span key="x" onClick={(e) => e.stopPropagation()}>
                          <ExportButton kind="dashboard" ids={[d.id]} iconOnly />
                        </span>,
                        <Popconfirm
                          key="d"
                          title="Delete this dashboard?"
                          onPopupClick={(e) => e.stopPropagation()}
                          onConfirm={async (e) => {
                            e?.stopPropagation();
                            try {
                              await remove({ variables: { id: d.id } });
                              message.success("Dashboard deleted");
                              setSelected((s) => s.filter((x) => x !== d.id));
                              refetch();
                            } catch (err) {
                              message.error(gqlError(err));
                            }
                          }}
                        >
                          <span className="text-red-500" onClick={(e) => e.stopPropagation()}>
                            <i className="ti ti-trash me-1" />
                            Delete
                          </span>
                        </Popconfirm>,
                      ]
                    : undefined
                }
              >
                <div className="flex items-start gap-3">
                  {canManage && (
                    <span onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selected.includes(d.id)} onChange={(e) => toggle(d.id, e.target.checked)} />
                    </span>
                  )}
                  <div className="rounded-lg p-2" style={{ background: "color-mix(in srgb, var(--primary-color) 12%, white)" }}>
                    <i className="ti ti-layout-dashboard" style={{ fontSize: 22, color: "var(--primary-color)" }} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{d.title}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {!viewOnly && (d.published ? <Tag color="green">Published</Tag> : <Tag>Draft</Tag>)}
                      {d.changedOn}
                    </div>
                  </div>
                </div>
                {canManage && (
                  <Button className="mt-2" size="small" icon={<i className="ti ti-lock" />}
                    onClick={(event) => { event.stopPropagation(); setPermissionsDashboard(d); }}
                  >
                    Permissions
                  </Button>
                )}
              </Card>
            ))}
          </div>
        )}
      </Spin>
      {result.count > 24 && (
        <div className="flex justify-end mt-3">
          <Pagination current={page + 1} pageSize={24} total={result.count} onChange={(p) => setPage(p - 1)} showSizeChanger={false} />
        </div>
      )}
      {permissionsDashboard && (
        <DashboardPermissionsModal dashboard={permissionsDashboard} onClose={() => setPermissionsDashboard(null)} />
      )}
    </StudioShell>
  );
}
