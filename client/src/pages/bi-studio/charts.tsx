import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Button, Input, Popconfirm, Table, Tag, Tooltip, message } from "antd";
import { useNavigate } from "react-router-dom";
import StudioShell, { gqlError } from "./studio-shell";
import { ExportButton, ImportButton } from "./components/transfer";
import { chartEditPath } from "./datasets";
import { VIZ_OPTIONS } from "./chart-utils";
import { BI_CHARTS, BI_DELETE_CHART } from "../../core/data/queries/bi-studio";

export default function BiCharts() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const { data, loading, refetch } = useQuery(BI_CHARTS, {
    variables: { search: search || null, page, pageSize: 25 },
    fetchPolicy: "network-only",
  });
  const [remove] = useMutation(BI_DELETE_CHART);
  const [selected, setSelected] = useState<number[]>([]);
  const result = data?.biCharts || { count: 0, items: [] };

  return (
    <StudioShell
      title="Charts"
      actions={
        <>
          <Input.Search allowClear placeholder="Search charts" onSearch={(v) => { setPage(0); setSearch(v); }} style={{ width: 240 }} />
          <ImportButton kind="chart" onDone={refetch} />
          <ExportButton kind="chart" ids={selected} />
          <Button type="primary" icon={<i className="ti ti-plus" />} onClick={() => navigate(chartEditPath("new"))}>
            New Chart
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
              render: (v, r: any) => {
                const viz = VIZ_OPTIONS.find((o) => o.value === r.vizType);
                return (
                  <a className="font-medium" onClick={() => navigate(chartEditPath(r.id))}>
                    <i className={`${viz?.icon || "ti ti-chart-infographic"} me-2 text-gray-400`} />
                    {v}
                  </a>
                );
              },
            },
            {
              title: "Type",
              dataIndex: "vizType",
              render: (v, r: any) =>
                r.cxManaged ? (
                  <>
                    <Tag>{VIZ_OPTIONS.find((o) => o.value === v)?.label || v}</Tag>
                    {r.native && (
                      <Tooltip title="Built in Superset (e.g. imported). Shown here automatically; saving it in the chart builder stores it as a CX chart.">
                        <Tag color="blue">from Superset</Tag>
                      </Tooltip>
                    )}
                  </>
                ) : (
                  <Tooltip title={`This Superset chart can't be shown in CX${r.unsupportedReason ? `: ${r.unsupportedReason}` : ""}`}>
                    <Tag color="default">not supported: {v}</Tag>
                  </Tooltip>
                ),
            },
            { title: "Dataset", dataIndex: "datasetName" },
            {
              title: "Dashboards",
              dataIndex: "dashboards",
              render: (d: any[]) => (d || []).map((x) => <Tag key={x.id}>{x.title}</Tag>),
            },
            { title: "Modified", dataIndex: "changedOn" },
            {
              title: "",
              width: 130,
              render: (_, r: any) => (
                <div className="flex gap-1 justify-end">
                  <Button size="small" type="text" title="Edit chart" aria-label={`Edit chart: ${r.name}`}
                    icon={<i className="ti ti-edit" />} onClick={() => navigate(chartEditPath(r.id))} />
                  <ExportButton kind="chart" ids={[r.id]} iconOnly />
                  <Popconfirm
                    title="Delete this chart?"
                    description="It will be removed from all dashboards."
                    onConfirm={async () => {
                      try {
                        await remove({ variables: { id: r.id } });
                        message.success("Chart deleted");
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
    </StudioShell>
  );
}
