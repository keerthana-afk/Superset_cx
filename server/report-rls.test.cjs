const test = require("node:test");
const assert = require("node:assert/strict");
const { reportRules, requiredFilters } = require("./src/utils/report-rls");
const { buildQueryContext } = require("./src/utils/bi-studio/chart-spec");
const rules = [{ filter_by: "region", values: ["North", "South, East"] }, { filter_by: "team", values: ["A"] }];
test("security constraints survive conflicting viewer filters", () => {
  const required = requiredFilters(reportRules(JSON.stringify(rules)), ["region", "team"]);
  const ctx = buildQueryContext({datasetId: 1, vizType: "table", dimensions: ["region"], metrics: [], rawColumns: []},
    [{column: "region", op: "IN", value: ["West"]}, ...required]);
  assert.deepEqual(ctx.queries[0].filters, [
    {col:"region", op:"IN", val:["West"]},
    {col:"region", op:"IN", val:["North","South, East"]},
    {col:"team", op:"IN", val:["A"]},
  ]);
});
test("invalid restrictions cannot silently grant access", () => {
  for (const input of ["{", "null", {}, [null], [{filter_by:"region",values:[]}], [{filter_by:"a OR b",values:["A"]}]])
    assert.throws(() => reportRules(input));
  assert.throws(() => requiredFilters(rules, ["region"]));
  assert.deepEqual(reportRules(null), []);
});
test("individual rules take precedence and revoked access is checked again", async () => {
  let assignments = [{dashboard: {source: "superset", slug: "42"}, filters: JSON.stringify(rules)}];
  let folders = [{folder: {toJSON: () => ({id: 1, name: "Reports", folder_dashboards: []})}}];
  const models = {
    role_dashboard: {findAll: async ({where}) => where.role_id === 7 ? assignments : []},
    role_folder: {findAll: async () => folders},
    user_report_access: {findAll: async ({where}) => where.user_id === 19 ? [{dashboard_id: 3}] : []},
    dashboard: {findAll: async () => [{source:"superset",slug:"42"}]},
  };
  const stubs = {
    "./src/models": models,
    "./src/resolvers/dashboard-reports/report-folders": {resolveFolderDashboards: async () => [{source:"superset", slug:"42"}]},
  };
  for (const [name, exports] of Object.entries(stubs)) require.cache[require.resolve(name)] = {loaded:true, exports};
  const { dashboardRules } = require("./src/utils/bi-studio/report-access");
  assert.deepEqual(await dashboardRules(42, 7), rules);
  assert.deepEqual(await dashboardRules(42, 7, 19), rules);
  assert.deepEqual(await dashboardRules(42, 8), []);
  assignments = [];
  folders = [];
  await assert.rejects(dashboardRules(42, 7));
  assert.deepEqual(await dashboardRules(42, 7, 19), []);
  await assert.rejects(dashboardRules(42, 7, 20));
  await assert.rejects(dashboardRules(42));
});
