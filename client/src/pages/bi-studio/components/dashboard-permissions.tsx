import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Alert, Checkbox, Modal, Radio, Spin, message } from "antd";
import { BI_DASHBOARD_PERMISSIONS, BI_SAVE_DASHBOARD_PERMISSIONS } from "../../../core/data/queries/bi-studio";
import { gqlError } from "../studio-shell";

type Grant = { roleId: number; canFilter: boolean; canDownload: boolean };
type DashboardPermissions = {
  restricted: boolean;
  grants: Grant[];
  roles: { id: number; name: string }[];
};

export default function DashboardPermissionsModal({
  dashboard,
  onClose,
}: {
  dashboard: { id: number; title: string };
  onClose: () => void;
}) {
  const { data, loading, error } = useQuery<{ biDashboardPermissions: DashboardPermissions }>(
    BI_DASHBOARD_PERMISSIONS,
    { variables: { id: dashboard.id }, fetchPolicy: "network-only" },
  );
  const [save, { loading: saving }] = useMutation(BI_SAVE_DASHBOARD_PERMISSIONS);
  const [draft, setDraft] = useState<{ restricted: boolean; grants: Grant[] }>();
  const policy = data?.biDashboardPermissions;
  const current = draft ?? policy;
  const roles = policy?.roles ?? [];

  const setGrant = (roleId: number, grant?: Grant) => {
    if (!current) return;
    const grants = current.grants.filter((entry) => entry.roleId !== roleId);
    setDraft({ restricted: current.restricted, grants: grant ? [...grants, grant] : grants });
  };

  const submit = async () => {
    if (!current) return;
    const grants = current.grants
      .filter(({ roleId }) => roles.some(({ id }) => id === roleId))
      .map(({ roleId, canFilter, canDownload }) => ({ roleId, canFilter, canDownload }));
    try {
      await save({ variables: { id: dashboard.id, restricted: current.restricted, grants } });
      message.success("Dashboard permissions saved");
      onClose();
    } catch (err) {
      message.error(gqlError(err));
    }
  };

  return (
    <Modal
      open
      title={`Permissions · ${dashboard.title}`}
      width={700}
      onCancel={onClose}
      onOk={submit}
      okText="Save permissions"
      confirmLoading={saving}
      okButtonProps={{ disabled: !draft || loading || !!error }}
    >
      {error && <Alert type="error" showIcon message={gqlError(error)} />}
      {loading && <Spin />}
      {current && !error && !loading && (
        <>
          <p className="text-gray-500">
            Viewer permissions apply when the dashboard is published. Dashboard managers have full access.
          </p>
          <Radio.Group
            className="mb-3"
            value={current.restricted}
            onChange={(event) => setDraft({ restricted: event.target.value, grants: current.grants })}
          >
            <Radio value={false}>All dashboard viewers</Radio>
            <Radio value={true}>Selected roles</Radio>
          </Radio.Group>
          {current.restricted ? (
            roles.length ? (
              <div className="overflow-auto" style={{ maxHeight: 360 }}>
                <table className="table align-middle mb-0">
                  <thead>
                    <tr><th scope="col">CX role</th><th scope="col">View</th><th scope="col">Use filters</th><th scope="col">Download CSV</th></tr>
                  </thead>
                  <tbody>
                    {roles.map(({ id, name }) => {
                      const grant = current.grants.find((entry) => entry.roleId === id);
                      return (
                        <tr key={id}>
                          <th scope="row">{name}</th>
                          <td>
                            <Checkbox aria-label={`Allow ${name} to view`} checked={!!grant}
                              onChange={(event) => setGrant(id, event.target.checked
                                ? { roleId: id, canFilter: false, canDownload: false } : undefined)}
                            />
                          </td>
                          <td>
                            <Checkbox aria-label={`Allow ${name} to use filters`} disabled={!grant} checked={!!grant?.canFilter}
                              onChange={(event) => grant && setGrant(id, { ...grant, canFilter: event.target.checked })}
                            />
                          </td>
                          <td>
                            <Checkbox aria-label={`Allow ${name} to download CSV`} disabled={!grant} checked={!!grant?.canDownload}
                              onChange={(event) => grant && setGrant(id, { ...grant, canDownload: event.target.checked })}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <Alert type="info" showIcon message="Enable View for Dashboard Reports under User Management → Roles → Analytics to make a role available here." />
            )
          ) : (
            <p className="mb-0 text-gray-500">Roles with View permission for Dashboard Reports can open this dashboard and use its filters.</p>
          )}
        </>
      )}
    </Modal>
  );
}
