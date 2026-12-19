import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Button, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Switch, Table, Tag, message } from "antd";
import StudioShell, { gqlError } from "./studio-shell";
import { ExportButton, ImportButton } from "./components/transfer";
import {
  BI_DATABASES,
  BI_DELETE_DATABASE,
  BI_SAVE_DATABASE,
  BI_TEST_DATABASE,
} from "../../core/data/queries/bi-studio";

const ENGINES = [
  { value: "postgresql", label: "PostgreSQL", port: 5432 },
  { value: "mysql", label: "MySQL / MariaDB", port: 3306 },
  { value: "mssql", label: "SQL Server", port: 1433 },
];

export default function BiDataSources() {
  const { data, loading, refetch } = useQuery(BI_DATABASES, { fetchPolicy: "network-only" });
  const [remove] = useMutation(BI_DELETE_DATABASE);
  const [editing, setEditing] = useState<any | null>(null);
  const [selected, setSelected] = useState<number[]>([]);

  const rows = data?.biDatabases || [];

  return (
    <StudioShell
      title="Data Sources"
      actions={
        <>
          <ImportButton kind="database" onDone={refetch} />
          <ExportButton kind="database" ids={selected} />
          <Button type="primary" icon={<i className="ti ti-plus" />} onClick={() => setEditing({})}>
            New Connection
          </Button>
        </>
      }
    >
      <div className="bi-card p-3">
        <Table
          rowKey="id"
          loading={loading}
          rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]), preserveSelectedRowKeys: true }}
          dataSource={rows}
          pagination={false}
          columns={[
            { title: "Name", dataIndex: "name", render: (v) => <span className="font-medium">{v}</span> },
            { title: "Engine", dataIndex: "backend", render: (v) => <Tag>{v}</Tag> },
            { title: "Writes (DML)", dataIndex: "allowDml", render: (v) => (v ? <Tag color="orange">Allowed</Tag> : <Tag color="green">Read-only</Tag>) },
            { title: "Modified", dataIndex: "changedOn" },
            {
              title: "",
              width: 140,
              render: (_, r: any) => (
                <div className="flex gap-1 justify-end">
                  <Button size="small" type="text" icon={<i className="ti ti-edit" />} onClick={() => setEditing(r)} />
                  <ExportButton kind="database" ids={[r.id]} iconOnly />
                  <Popconfirm
                    title="Delete this connection?"
                    description="Datasets using it will stop working."
                    onConfirm={async () => {
                      try {
                        await remove({ variables: { id: r.id } });
                        message.success("Connection deleted");
                        refetch();
                      } catch (e) {
                        message.error(gqlError(e));
                      }
                    }}
                  >
                    <Button size="small" type="text" danger icon={<i className="ti ti-trash" />} />
                  </Popconfirm>
                </div>
              ),
            },
          ]}
        />
      </div>
      {editing && (
        <ConnectionModal
          record={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refetch();
          }}
        />
      )}
    </StudioShell>
  );
}

function ConnectionModal({ record, onClose, onSaved }: { record: any; onClose: () => void; onSaved: () => void }) {
  const isEdit = !!record?.id;
  const [form] = Form.useForm();
  const [mode, setMode] = useState<"fields" | "uri">(isEdit ? "uri" : "fields");
  const [test, { loading: testing }] = useMutation(BI_TEST_DATABASE);
  const [save, { loading: saving }] = useMutation(BI_SAVE_DATABASE);

  const buildInput = (values: any) => {
    const input: any = { name: values.name, allowDml: !!values.allowDml };
    if (mode === "uri") input.sqlalchemyUri = values.sqlalchemyUri;
    else Object.assign(input, { engine: values.engine, host: values.host, port: values.port, database: values.database, username: values.username, password: values.password });
    if (isEdit) input.id = record.id;
    return input;
  };

  const onTest = async () => {
    try {
      const values = await form.validateFields();
      await test({ variables: { input: buildInput(values) } });
      message.success("Connection successful");
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(gqlError(e));
    }
  };

  const onSave = async () => {
    try {
      const values = await form.validateFields();
      await save({ variables: { id: record?.id || null, input: buildInput(values) } });
      message.success("Connection saved");
      onSaved();
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(gqlError(e));
    }
  };

  return (
    <Modal
      open
      title={isEdit ? `Edit connection: ${record.name}` : "New data source connection"}
      onCancel={onClose}
      width={620}
      footer={[
        <Button key="test" onClick={onTest} loading={testing}>
          Test connection
        </Button>,
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="save" type="primary" onClick={onSave} loading={saving}>
          Save
        </Button>,
      ]}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          name: record?.name,
          allowDml: record?.allowDml || false,
          engine: "postgresql",
          port: 5432,
          sqlalchemyUri: record?.sqlalchemyUri,
        }}
      >
        <Form.Item name="name" label="Connection name" rules={[{ required: true }]}>
          <Input placeholder="e.g. CX Reporting DB" />
        </Form.Item>
        <Segmented
          className="mb-3"
          value={mode}
          onChange={(v) => setMode(v as any)}
          options={[
            { label: "Connection details", value: "fields" },
            { label: "SQLAlchemy URI", value: "uri" },
          ]}
        />
        {mode === "fields" ? (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Form.Item name="engine" label="Engine" className="col-span-1" rules={[{ required: true }]}>
                <Select
                  options={ENGINES}
                  onChange={(v) => form.setFieldValue("port", ENGINES.find((e) => e.value === v)?.port)}
                />
              </Form.Item>
              <Form.Item name="host" label="Host" className="col-span-1" rules={[{ required: true }]}>
                <Input placeholder="10.0.0.5" />
              </Form.Item>
              <Form.Item name="port" label="Port" className="col-span-1">
                <InputNumber className="w-full" min={1} max={65535} />
              </Form.Item>
            </div>
            <Form.Item name="database" label="Database name" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <div className="grid grid-cols-2 gap-3">
              <Form.Item name="username" label="Username">
                <Input autoComplete="off" />
              </Form.Item>
              <Form.Item name="password" label="Password" extra={isEdit ? "Leave empty to keep the current password" : undefined}>
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </div>
          </>
        ) : (
          <Form.Item
            name="sqlalchemyUri"
            label="SQLAlchemy URI"
            rules={[{ required: true }]}
            extra="e.g. postgresql+psycopg2://user:pass@host:5432/db — a masked password (XXXXXXXXXX) keeps the stored one."
          >
            <Input.TextArea rows={2} />
          </Form.Item>
        )}
        <Form.Item name="allowDml" label="Allow write statements (INSERT / UPDATE / DELETE) in SQL Lab" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
