const test = require("node:test");
const assert = require("node:assert/strict");

// Keep requests inside this test process while exercising the real query builder.
const stub = (name, exports) => {
  const id = require.resolve("./src/utils/bi-studio/" + name);
  require.cache[id] = { id, filename: id, loaded: true, exports };
};
let controls = [], query;
const actor = { canManage: true };
const items = [1, 2].map(chartId => ({ type: "chart", chartId, i: String(chartId) }));
stub("superset-api", { ss: {
  get: async path => ({ result: path.endsWith("/charts") ? [] : {
    published: true, position_json: { CX_LAYOUT: { items, filters: controls } }
  } }),
  post: async (_, ctx) => { query = ctx.queries[0]; return { result: [] }; }
} });
stub("dashboard-permissions", { dashboardAccess: () => ({ canView: true, canFilter: true, canDownload: true }) });
stub("report-access", {});
stub("row-rules", { datasetWhere: async () => "team = 42" });
const { charts, dashboards, datasets } = require("./src/utils/bi-studio/bi-service");
datasets.getCached = async () => ({ columns: [{ name: "created", isTemporal: true }] });
charts.get = async () => ({ spec: {
  datasetId: 1, vizType: "table", rawColumns: ["created"], time: { column: "created", range: "Last year" }
} });

test("automatic yesterday and clear override the chart range and retain RLS", async () => {
  controls = [];
  const [date] = (await dashboards.get(1, actor)).filters;
  const now = new Date();
  const day = offset => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset)).toISOString().slice(0, 10);
  assert.deepEqual(date.defaults, [day(-1), day(0)]);
  await dashboards.chartData(1, 1, [], actor);
  assert.deepEqual(query.filters.map(f => [f.col, f.op, f.val]), [["created", ">=", day(-1)], ["created", "<", day(0)]]);
  await dashboards.chartData(1, 1, [{ id: date.id, value: [] }], actor);
  assert.deepEqual(query.filters, []);
  assert.equal(query.extras.where, "team = 42");
});

test("disabled default, chart scope, custom CSV dates and invalid dates", async () => {
  controls = [{ id: "dates", range: true, preset: "off", column: "", datasetId: 0, scope: [1] }];
  const custom = [{ id: "dates", value: ["2024-02-29", "2024-03-01"] }];
  await dashboards.chartData(1, 1, [], actor);
  assert.deepEqual(query.filters, []);
  await dashboards.downloadChart(1, 1, custom, actor);
  assert.deepEqual(query.filters.map(f => f.val), custom[0].value);
  await dashboards.chartData(1, 2, custom, actor);
  assert.equal(query.filters[0].val, "Last year");
  await assert.rejects(dashboards.chartData(1, 1, [{ id: "dates", value: ["2024-02-30", "2024-03-02"] }], actor), /Invalid date/);
});

test("required value controls reject clearing and constrain option queries", async () => {
  controls = [{ id: "city", column: "city", datasetId: 1, required: true, initial: "Pune", search: "Pu", sort: "countDesc" }];
  await assert.rejects(dashboards.chartData(1, 1, [{ id: "city", op: "IN", value: [""] }], actor), /Invalid dashboard/);
  await dashboards.filterValues(1, "city", null, actor);
  assert.equal(query.extras.where, "team = 42");
  assert.equal(query.filters[0].val, "%Pu%");
  assert.deepEqual(query.orderby, [[query.metrics[0], false]]);
});
