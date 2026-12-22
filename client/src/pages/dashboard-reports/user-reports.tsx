import { useState } from "react";
import { gql, useMutation, useQuery } from "@apollo/client";
import { Alert, Button, Form, Select, message } from "antd";
import { gqlError } from "../bi-studio/studio-shell";

const GET = gql`query UserReports($userId: Int) { biUserReports(userId: $userId) }`;
const SAVE = gql`mutation SaveUserReports($userId: Int!, $folders: [Int!]!, $dashboards: [Int!]!) {
  biSaveUserReports(userId: $userId, folders: $folders, dashboards: $dashboards)
}`;
type Selection = { folders: number[]; dashboards: number[] };

export default function UserReports() {
  const [userId, setUserId] = useState<number>();
  const [draft, setDraft] = useState<Selection>();
  const { data, loading, error, refetch } = useQuery(GET, { variables: { userId }, fetchPolicy: "no-cache" });
  const [save, { loading: saving }] = useMutation(SAVE);
  const result = data?.biUserReports;
  const selected = draft ?? result?.selected;
  const submit = async () => {
    if (!draft || !userId) return;
    try {
      await save({ variables: { userId, ...draft } });
      await refetch();
      setDraft(undefined);
      message.success("Report assignments saved");
    } catch (e) { message.error(gqlError(e)); }
  };
  const field = (key: keyof Selection, label: string, options: any[]) => (
    <Form.Item label={label}>
      <Select mode="multiple" allowClear optionFilterProp="label" disabled={!userId || loading || saving || !!error}
        options={(options || []).map(item => ({ value: item.id, label: item.name }))}
        value={selected?.[key] || []} onChange={ids => setDraft({ ...selected, [key]: ids })} />
    </Form.Item>
  );
  return <div className="reports-unified-card p-4">
    <h5>Historical report access</h5>
    <p>These assignments add to role access. Dashboard permissions and row-level security still apply.</p>
    {error && <Alert type="error" message={gqlError(error)} action={<Button onClick={() => refetch()}>Retry</Button>} />}
    <Form layout="vertical" style={{ maxWidth: 760 }}>
      <Form.Item label="Target user">
        <Select showSearch optionFilterProp="label" placeholder="Select a user" value={userId} loading={loading}
          disabled={saving} onChange={id => { setUserId(id); setDraft(undefined); }}
          options={(result?.users || []).map((u: any) => ({ value: u.id,
            label: [u.first_name, u.last_name, u.email].filter(Boolean).join(" ") }))} />
      </Form.Item>
      {field("folders", "Report folders", result?.folders)}
      {field("dashboards", "Individual dashboards", result?.reports)}
      <Button type="primary" disabled={!draft || loading || !!error} loading={saving} onClick={submit}>Save assignments</Button>
    </Form>
  </div>;
}
