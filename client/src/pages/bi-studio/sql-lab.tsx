import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Button, Empty, Input, Select, Table, Tag, message } from "antd";
import { useNavigate } from "react-router-dom";
import StudioShell, { gqlError } from "./studio-shell";
import { DatasetModal, chartEditPath } from "./datasets";
import {
  BI_DATABASES,
  BI_DATABASE_SCHEMAS,
  BI_DATABASE_TABLES,
  BI_RUN_SQL,
} from "../../core/data/queries/bi-studio";

const STORAGE_KEY = "cx-bi-sqllab";

export default function BiSqlLab() {
  const navigate = useNavigate();
  const saved = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }, []);
  const [databaseId, setDatabaseId] = useState<number | undefined>(saved.databaseId);
  const [schema, setSchema] = useState<string | undefined>(saved.schema);
  const [sql, setSql] = useState<string>(saved.sql || "SELECT 1");
  const [limit, setLimit] = useState<number>(1000);
  const [tableSearch, setTableSearch] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);

  const { data: dbs } = useQuery(BI_DATABASES);
  const { data: schemas } = useQuery(BI_DATABASE_SCHEMAS, { variables: { databaseId }, skip: !databaseId });
  const { data: tables, loading: loadingTables } = useQuery(BI_DATABASE_TABLES, { variables: { databaseId, schema }, skip: !databaseId || !schema });
  const [run, { data, loading, error, reset }] = useMutation(BI_RUN_SQL);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ databaseId, schema, sql }));
  }, [databaseId, schema, sql]);

  useEffect(() => {
    if (!databaseId && dbs?.biDatabases?.length) setDatabaseId(dbs.biDatabases[0].id);
  }, [dbs, databaseId]);

  const execute = async () => {
    if (!databaseId) return message.warning("Select a data source");
    reset();
    try {
      await run({ variables: { databaseId, sql, schema: schema || null, limit } });
    } catch {
      /* rendered below */
    }
  };

  const result = data?.biRunSql;
  const tableList = (tables?.biDatabaseTables || []).filter((t: any) => t.name.toLowerCase().includes(tableSearch.toLowerCase()));

  return (
    <StudioShell
      title="SQL Lab"
      actions={
        <>
          <Button icon={<i className="ti ti-device-floppy" />} disabled={!result || !databaseId} onClick={() => setSaveOpen(true)}>
            Save as dataset
          </Button>
          <Button type="primary" icon={<i className="ti ti-player-play" />} loading={loading} onClick={execute}>
            Run (Ctrl+Enter)
          </Button>
        </>
      }
    >
      <div className="grid gap-3" style={{ gridTemplateColumns: "260px 1fr" }}>
        <div className="bi-card p-3 flex flex-col gap-2" style={{ maxHeight: "calc(100vh - 230px)" }}>
          <Select
            placeholder="Data source"
            value={databaseId}
            onChange={(v) => {
              setDatabaseId(v);
              setSchema(undefined);
            }}
            options={(dbs?.biDatabases || []).map((d: any) => ({ value: d.id, label: d.name }))}
          />
          <Select
            showSearch
            allowClear
            placeholder="Schema"
            value={schema}
            onChange={setSchema}
            options={(schemas?.biDatabaseSchemas || []).map((s: string) => ({ value: s, label: s }))}
          />
          <Input size="small" allowClear placeholder="Filter tables" value={tableSearch} onChange={(e) => setTableSearch(e.target.value)} />
          <div className="overflow-auto flex-1">
            {loadingTables && <div className="text-gray-400 text-xs p-2">Loading tables…</div>}
            {tableList.map((t: any) => (
              <div
                key={t.name}
                className="px-2 py-1 rounded cursor-pointer hover:bg-gray-100 text-sm truncate"
                title="Click to insert a SELECT"
                onClick={() => setSql(`SELECT *\nFROM ${schema ? `${schema}.` : ""}${t.name}\nLIMIT 100`)}
              >
                <i className={`ti ${t.type === "view" ? "ti-eye" : "ti-table"} me-1 text-gray-400`} />
                {t.name}
              </div>
            ))}
            {!loadingTables && schema && tableList.length === 0 && <div className="text-gray-400 text-xs p-2">No tables</div>}
          </div>
        </div>

        <div className="flex flex-col gap-3 min-w-0">
          <div className="bi-card p-2">
            <Input.TextArea
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  execute();
                }
              }}
              rows={10}
              spellCheck={false}
              style={{ fontFamily: "Consolas, Menlo, monospace", fontSize: 13, border: "none", boxShadow: "none" }}
            />
            <div className="flex justify-end items-center gap-2 pt-2 border-t">
              <span className="text-xs text-gray-500">Row limit</span>
              <Select size="small" value={limit} onChange={setLimit} options={[100, 1000, 5000, 10000].map((v) => ({ value: v, label: v }))} />
            </div>
          </div>

          <div className="bi-card p-3 min-w-0">
            {error ? (
              <div className="text-red-600 whitespace-pre-wrap font-mono text-sm">{gqlError(error)}</div>
            ) : result ? (
              <>
                <div className="mb-2 text-sm text-gray-500">
                  {result.rowCount} row(s) {result.limitReached && <Tag color="orange">limit reached</Tag>}
                </div>
                <Table
                  size="small"
                  rowKey="__k"
                  dataSource={result.rows.map((r: any, i: number) => ({ ...r, __k: i }))}
                  columns={result.columns.map((c: any) => ({
                    title: c.name,
                    dataIndex: c.name,
                    ellipsis: true,
                    render: (v: any) => (v === null ? <span className="text-gray-400">NULL</span> : typeof v === "object" ? JSON.stringify(v) : String(v)),
                  }))}
                  scroll={{ x: "max-content", y: 400 }}
                  pagination={{ pageSize: 100, size: "small", showSizeChanger: false }}
                />
              </>
            ) : (
              <Empty description="Run a query to see results" />
            )}
          </div>
        </div>
      </div>

      {saveOpen && (
        <DatasetModal
          record={{ kind: "virtual", sql, databaseId, schema }}
          onClose={() => setSaveOpen(false)}
          onSaved={(ds) => {
            setSaveOpen(false);
            if (ds?.id) navigate(chartEditPath("new", ds.id));
          }}
        />
      )}
    </StudioShell>
  );
}
