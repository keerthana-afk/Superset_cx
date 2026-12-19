import { useEffect, useState } from "react";
import { useLazyQuery, useMutation, useQuery } from "@apollo/client";
import { Button, Drawer, Form, Input, Modal, Popconfirm, Segmented, Select, Table, Tag, message } from "antd";
import { useNavigate } from "react-router-dom";
import StudioShell, { gqlError } from "./studio-shell";
import { ExportButton, ImportButton } from "./components/transfer";
import { all_routes } from "../../feature-module/router/all_routes";
import {
  BI_DATABASES,
  BI_DATABASE_SCHEMAS,
  BI_DATABASE_TABLES,
  BI_DATASET,
  BI_DATASETS,
  BI_DELETE_DATASET,
  BI_REFRESH_DATASET,
  BI_SAVE_DATASET,
} from "../../core/data/queries/bi-studio";

export const chartEditPath = (id: number | string, datasetId?: number) =>
  all_routes.biChartEdit.replace(":id", String(id)) + (datasetId ? `?datasetId=${datasetId}` : "");

export default function BiDatasets() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const { data, loading, refetch } = useQuery(BI_DATASETS, {
    variables: { search: search || null, page, pageSize: 25 },
    fetchPolicy: "network-only",
  });
  const [remove] = useMutation(BI_DELETE_DATASET);
  const [refresh] = useMutation(BI_REFRESH_DATASET);
  const [editing, setEditing] = useState<any | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);

  const result = data?.biDatasets || { count: 0, items: [] };

  const act = async (fn: () => Promise<any>, ok: string) => {
    try {
      await fn();
      message.success(ok);
      refetch();
    } catch (e) {
      message.error(gqlError(e));
    }
  };

  return (
    <StudioShell
      title="Datasets"
      actions={
        <>
          <Input.Search allowClear placeholder="Search datasets" onSearch={(v) => { setPage(0); setSearch(v); }} style={{ width: 240 }} />
          <ImportButton kind="dataset" onDone={refetch} />
          <ExportButton kind="dataset" ids={selected} />
          <Button type="primary" icon={<i className="ti ti-plus" />} onClick={() => setEditing({})}>
            New Dataset
          </Button>
        </>
      }
    >
      <div className="bi-card p-3">
        <Table
          rowKey="id"
          loading={loading}
          rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]), preserveSelectedRowKeys: true }}
          dataSource={result.items}
          pagination={{ current: page + 1, pageSize: 25, total: result.count, onChange: (p) => setPage(p - 1), showSizeChanger: false }}
          columns={[
            {
              title: "Name",
              dataIndex: "name",
              render: (v, r: any) => (
                <a className="font-medium" onClick={() => setViewing(r.id)}>
                  {v}
                </a>
              ),
            },
            { title: "Type", dataIndex: "kind", render: (v) => <Tag color={v === "virtual" ? "purple" : "blue"}>{v === "virtual" ? "SQL" : "Table"}</Tag> },
            { title: "Data source", dataIndex: "databaseName" },
            { title: "Schema", dataIndex: "schema" },
            { title: "Modified", dataIndex: "changedOn" },
            {
              title: "",
              width: 220,
              render: (_, r: any) => (
                <div className="flex gap-1 justify-end">
                  <Button size="small" onClick={() => navigate(chartEditPath("new", r.id))}>
                    <i className="ti ti-chart-bar me-1" />
                    Chart
                  </Button>
                  <Button size="small" type="text" title="Edit" icon={<i className="ti ti-edit" />} onClick={() => setEditing(r)} />
                  <Button
                    size="small"
                    type="text"
                    title="Sync columns from source"
                    icon={<i className="ti ti-refresh" />}
                    onClick={() => act(() => refresh({ variables: { id: r.id } }), "Columns synced")}
                  />
                  <ExportButton kind="dataset" ids={[r.id]} iconOnly />
                  <Popconfirm title="Delete this dataset?" description="Charts built on it will break." onConfirm={() => act(() => remove({ variables: { id: r.id } }), "Dataset deleted")}>
                    <Button size="small" type="text" danger icon={<i className="ti ti-trash" />} />
                  </Popconfirm>
                </div>
              ),
            },
          ]}
        />
      </div>
      {editing && (
        <DatasetModal
          record={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refetch();
          }}
        />
      )}
      <DatasetDrawer id={viewing} onClose={() => setViewing(null)} />
    </StudioShell>
  );
}

function DatasetDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { data, loading } = useQuery(BI_DATASET, { variables: { id }, skip: !id, fetchPolicy: "network-only" });
  const ds = data?.biDataset;
  return (
    <Drawer open={!!id} onClose={onClose} width={560} title={ds?.name || "Dataset"} loading={loading}>
      {ds && (
        <>
          <div className="text-gray-500 mb-2">
            {ds.databaseName} {ds.schema ? `· ${ds.schema}` : ""} · {ds.kind === "virtual" ? "SQL dataset" : "Table"}
          </div>
          {ds.description && <p>{ds.description}</p>}
          {ds.sql && <pre className="bg-gray-50 p-2 rounded text-xs whitespace-pre-wrap">{ds.sql}</pre>}
          <div className="bi-section-title">Columns ({ds.columns.length})</div>
          <Table
            size="small"
            rowKey="name"
            pagination={false}
            dataSource={ds.columns}
            columns={[
              { title: "Column", dataIndex: "name" },
              { title: "Type", dataIndex: "type" },
              { title: "", dataIndex: "isTemporal", render: (v) => (v ? <Tag color="cyan">time</Tag> : null) },
            ]}
          />
          {ds.metrics.length > 0 && (
            <>
              <div className="bi-section-title">Saved metrics</div>
              <Table size="small" rowKey="name" pagination={false} dataSource={ds.metrics} columns={[{ title: "Metric", dataIndex: "name" }, { title: "Expression", dataIndex: "expression" }]} />
            </>
          )}
        </>
      )}
    </Drawer>
  );
}

export function DatasetModal({
  record,
  onClose,
  onSaved,
}: {
  record: any;
  onClose: () => void;
  onSaved: (ds: any) => void;
}) {
  const isEdit = !!record?.id;
  const [form] = Form.useForm();
  const [kind, setKind] = useState<"physical" | "virtual">(record?.sql || record?.kind === "virtual" ? "virtual" : "physical");
  const databaseId = Form.useWatch("databaseId", form);
  const schema = Form.useWatch("schema", form);
  const { data: dbs } = useQuery(BI_DATABASES, { skip: isEdit });
  const { data: schemas, loading: loadingSchemas } = useQuery(BI_DATABASE_SCHEMAS, { variables: { databaseId }, skip: !databaseId || isEdit });
  const { data: tables, loading: loadingTables } = useQuery(BI_DATABASE_TABLES, { variables: { databaseId, schema }, skip: !databaseId || !schema || isEdit || kind !== "physical" });
  const [loadDataset] = useLazyQuery(BI_DATASET, { fetchPolicy: "network-only" });
  const [save, { loading }] = useMutation(BI_SAVE_DATASET);

  const onSave = async () => {
    try {
      const v = await form.validateFields();
      const input: any = isEdit
        ? { name: v.name, description: v.description || null, ...(kind === "virtual" ? { sql: v.sql } : {}) }
        : { databaseId: v.databaseId, schema: v.schema, name: v.name, description: v.description || null, ...(kind === "virtual" ? { sql: v.sql } : {}) };
      const res = await save({ variables: { id: record?.id || null, input } });
      message.success("Dataset saved");
      onSaved(res.data?.biSaveDataset);
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(gqlError(e));
    }
  };

  // When editing a SQL dataset, load its SQL.
  useEffect(() => {
    if (isEdit && record?.kind === "virtual") {
      loadDataset({ variables: { id: record.id } }).then((r) => form.setFieldValue("sql", r.data?.biDataset?.sql || ""));
    }
  }, [isEdit, record?.id, record?.kind, loadDataset, form]);

  return (
    <Modal
      open
      width={720}
      title={isEdit ? `Edit dataset: ${record.name}` : "New dataset"}
      onCancel={onClose}
      onOk={onSave}
      okText="Save"
      confirmLoading={loading}
    >
      {!isEdit && (
        <Segmented
          className="mb-3"
          value={kind}
          onChange={(v) => setKind(v as any)}
          options={[
            { label: "From table", value: "physical" },
            { label: "From SQL query", value: "virtual" },
          ]}
        />
      )}
      <Form form={form} layout="vertical" initialValues={{
          name: record?.name,
          description: record?.description,
          databaseId: record?.databaseId,
          schema: record?.schema,
          sql: record?.sql,
        }}>
        {!isEdit && (
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="databaseId" label="Data source" rules={[{ required: true }]}>
              <Select
                placeholder="Select connection"
                options={(dbs?.biDatabases || []).map((d: any) => ({ value: d.id, label: d.name }))}
                onChange={() => form.setFieldsValue({ schema: undefined, name: undefined })}
              />
            </Form.Item>
            <Form.Item name="schema" label="Schema" rules={[{ required: kind === "physical" }]}>
              <Select
                showSearch
                allowClear
                loading={loadingSchemas}
                placeholder="Select schema"
                options={(schemas?.biDatabaseSchemas || []).map((s: string) => ({ value: s, label: s }))}
                onChange={() => kind === "physical" && form.setFieldValue("name", undefined)}
              />
            </Form.Item>
          </div>
        )}
        {kind === "physical" && !isEdit ? (
          <Form.Item name="name" label="Table / view" rules={[{ required: true }]}>
            <Select
              showSearch
              loading={loadingTables}
              placeholder="Select table"
              options={(tables?.biDatabaseTables || []).map((t: any) => ({ value: t.name, label: `${t.name}${t.type === "view" ? " (view)" : ""}` }))}
            />
          </Form.Item>
        ) : (
          <Form.Item name="name" label="Dataset name" rules={[{ required: true }]}>
            <Input placeholder="e.g. daily_call_summary" />
          </Form.Item>
        )}
        {kind === "virtual" && (
          <Form.Item name="sql" label="SQL" rules={[{ required: true }]} extra="A SELECT query. Its result columns become the dataset columns.">
            <Input.TextArea rows={8} style={{ fontFamily: "monospace" }} placeholder="SELECT ... FROM ..." />
          </Form.Item>
        )}
        <Form.Item name="description" label="Description">
          <Input.TextArea rows={2} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
