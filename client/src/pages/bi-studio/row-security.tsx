import { useState } from "react";
import { gql, useMutation, useQuery } from "@apollo/client";
import { Alert, Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import StudioShell from "./studio-shell";

const LIST = gql`query BiRowRules { biRowRules }`;
const SAVE = gql`mutation SaveRowRule($id: Int, $input: JSON!) { biSaveRowRule(id: $id, input: $input) }`;
const REMOVE = gql`mutation DeleteRowRule($id: Int!) { biDeleteRowRule(id: $id) }`;

type Rule = {
  id?: number; name: string; type: "Regular" | "Base"; datasets: number[];
  roles: number[]; users: number[]; groupKey?: string; clause: string; description?: string;
};
type Option = { label: string; value: number };
const blank: Rule = { name: "", type: "Regular", datasets: [], roles: [], users: [], clause: "" };

export default function RowSecurity({ embedded = false }: { embedded?: boolean } = {}) {
  const { data, loading, error, refetch } = useQuery(LIST, { fetchPolicy: "no-cache" });
  const [save, saving] = useMutation(SAVE);
  const [remove, removing] = useMutation(REMOVE);
  const [editing, setEditing] = useState<Rule | null>(null);
  const [problem, setProblem] = useState("");
  const [search, setSearch] = useState("");
  const [form] = Form.useForm<Rule>();
  const type = Form.useWatch("type", form);
  const result = data?.biRowRules;
  const roles: Option[] = (result?.roles || []).map((r: any) => ({ value: r.id, label: r.name }));
  const users: Option[] = (result?.users || []).map((u: any) => ({
    value: u.id, label: [u.first_name, u.last_name, "(" + u.email + ")"].filter(Boolean).join(" "),
  }));
  const datasets: Option[] = (result?.datasets || []).map((d: any) => ({
    value: d.id, label: [d.databaseName, d.schema, d.name].filter(Boolean).join(".") + " (#" + d.id + ")",
  }));
  const labels = (ids: number[], items: Option[]) => ids.map(id => items.find(o => o.value === id)?.label || "#" + id);
  const rows = (result?.rules || []).filter((r: Rule) => [
    r.name, r.type, r.groupKey, r.clause, r.description, ...labels(r.datasets, datasets),
    ...labels(r.roles, roles), ...labels(r.users, users),
  ].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const open = (rule: Rule) => {
    setProblem("");
    setEditing(rule);
    form.resetFields();
    form.setFieldsValue(rule);
  };
  const submit = async (input: Rule) => {
    setProblem("");
    try {
      await save({ variables: { id: editing?.id, input } });
      setEditing(null);
      message.success("Rule saved");
      await refetch();
    } catch (e: any) { setProblem(e.message); }
  };
  const select = (options: Option[]) => <Select mode="multiple" showSearch allowClear
    optionFilterProp="label" options={options} placeholder="Select …" maxTagCount="responsive" />;

  const actions = (
    <Button type="primary" icon={<PlusOutlined />} disabled={!result} onClick={() => open(blank)}>Add Rule</Button>
  );
  const body = <>
    <div className="bi-card p-3">
      <p>Rules limit rows across reports using the selected datasets. They do not grant dashboard access or restrict SQL Lab.</p>
      {error && <Alert type="error" showIcon message={error.message} action={<Button onClick={() => refetch()}>Retry</Button>} />}
      <Input.Search className="mb-3" style={{ maxWidth: 420 }} allowClear placeholder="Search rules, datasets, roles or users"
        onChange={event => setSearch(event.target.value)} />
      <Table<Rule> loading={loading} rowKey="id" dataSource={rows} scroll={{ x: 1040 }}
        locale={{ emptyText: search ? "No matching rules" : "No rules configured" }}
        columns={[
          { title: "Rule Name", dataIndex: "name", render: (name, r) => <><strong>{name}</strong><div className="text-muted">{r.description}</div></> },
          { title: "Filter Type", dataIndex: "type", render: t => <Tag color={t === "Base" ? "orange" : "blue"}>{t}</Tag> },
          { title: "Datasets", render: (_, r) => labels(r.datasets, datasets).join(", ") },
          { title: "Applies to", render: (_, r) => {
            const names = [...labels(r.roles, roles), ...labels(r.users, users)].join(", ");
            return r.type === "Base" ? (names ? "Everyone except " + names : "Everyone") : names;
          } },
          { title: "Group Key", dataIndex: "groupKey" },
          { title: "Clause", dataIndex: "clause", width: 220, render: v => <code style={{ overflowWrap: "anywhere" }}>{v}</code> },
          { title: "Actions", render: (_, r) => <Space>
            <Button size="small" onClick={() => open(r)}>Edit</Button>
            <Popconfirm title="Delete this rule?" description="This may broaden access to report data." okText="Delete"
              onConfirm={async () => {
                try { await remove({ variables: { id: r.id } }); await refetch(); }
                catch (e: any) { message.error(e.message); }
              }}>
              <Button size="small" danger disabled={removing.loading}>Delete</Button>
            </Popconfirm>
          </Space> },
        ]} />
    </div>
    <Modal forceRender open={!!editing} title={editing?.id ? "Edit Rule" : "+  Add Rule"}
      okText={editing?.id ? "Save" : "Add"} confirmLoading={saving.loading}
      onCancel={() => setEditing(null)} onOk={() => form.submit()} width={570}
      styles={{ body: { maxHeight: "70vh", overflowY: "auto", paddingRight: 12 } }}>
      <Form form={form} layout="vertical" onFinish={submit} requiredMark>
        <Form.Item label="Rule Name" name="name" rules={[{ required: true, whitespace: true }]}><Input maxLength={150} /></Form.Item>
        <Form.Item label="Filter Type" name="type" extra={type === "Base"
          ? "Everyone is filtered except the selected roles and users."
          : "Select at least one role or user. Matching either applies the rule."}>
          <Select options={["Regular", "Base"].map(value => ({ value, label: value }))} />
        </Form.Item>
        <Form.Item label="Datasets" name="datasets" rules={[{ required: true, type: "array", min: 1 }]}>{select(datasets)}</Form.Item>
        <Form.Item label="Roles" name="roles">{select(roles)}</Form.Item>
        <Form.Item label="Users" name="users">{select(users)}</Form.Item>
        <Form.Item label="Group Key" name="groupKey" extra="Matching rules with the same nonempty key use OR. Other rules use AND.">
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item label="Clause" name="clause" rules={[{ required: true, whitespace: true }]}
          extra={"Use comparisons, IN, LIKE, IS NULL, AND or OR. For the signed-in user, use owner_id = {{ current_user_id() }}."}>
          <Input.TextArea rows={2} maxLength={4000} placeholder="region IN ('East', 'West')" />
        </Form.Item>
        <Form.Item label="Description" name="description"><Input.TextArea rows={3} maxLength={2000} /></Form.Item>
      </Form>
      {problem && <Alert type="error" showIcon message={problem} />}
    </Modal>
  </>;
  return embedded ? <><div className="text-end mb-2">{actions}</div>{body}</> : <StudioShell title="Row-Level Security" actions={actions}>{body}</StudioShell>;
}
