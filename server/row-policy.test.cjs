const test = require("node:test");
const assert = require("node:assert/strict");
const { policies, validateRule, compileClause } = require("./src/utils/bi-studio/row-policy");
const actor = { userId: 17, roleId: 3 };
const rule = (input = {}) => validateRule({
  name: "Regional", datasets: [5], type: "Regular", users: [], roles: [3],
  clause: "region = 'East'", ...input,
});

test("Regular matches a role or a user, and Base excludes either", () => {
  const targets = { users: [17], roles: [4] };
  const rules = [rule(targets), rule({...targets, type: "Base", clause: "1 = 0"})];
  for (const who of [actor, {userId: 9, roleId: 4}])
    assert.equal(policies(rules, who)[0].clause, "((region = 'East'))");
  assert.equal(policies(rules, {userId: 9, roleId: 3})[0].clause, "((1 = 0))");
  assert.throws(() => policies(rules, {roleId: 4}));
});

test("keys use OR within a dataset, blank keys stay separate, user ID comes from session", () => {
  const result = policies([
    rule({groupKey: "area", datasets: [5, 6]}),
    rule({groupKey: "area", clause: "region IN ('West', 'North')"}),
    rule({clause: "owner_id = {{ current_user_id() }}"}),
    rule({type: "Base", roles: [], clause: "removed IS NULL"}),
  ], actor);
  assert.deepEqual(result, [
    {dataset: 5, clause: "((region = 'East') OR (region IN ('West', 'North'))) AND ((owner_id = 17)) AND ((removed IS NULL))"},
    {dataset: 6, clause: "((region = 'East'))"},
  ]);
});

test("predicates support parentheses and reject invalid rules and missing columns", () => {
  const clause = "(amount >= -1.5 OR owner IS NOT NULL) AND city LIKE 'O''Brien%'";
  assert.equal(compileClause(clause, 17), clause);
  assert.throws(() => compileClause("owner = 7", 17, new Set(["city"])));
  for (const value of ["", "x = 1; SELECT 1", "x = 1 --", "x IN (SELECT x FROM t)", "x = {{ other() }}", "x = 'bad"])
    assert.throws(() => rule({clause: value}));
  assert.throws(() => rule({roles: []}));
  assert.throws(() => rule({datasets: []}));
});

test("BI chart requests and guest tokens use the same dataset policy", async () => {
  const requests = [];
  const config = rule({clause: "owner_id = {{ current_user_id() }}"});
  const stubs = {
    "./src/models": {
      sequelize: {getQueryInterface: () => ({tableExists: async () => true})},
      legacy_bi_rule: {findAll: async () => [{id: 1, name: "Previous rule", definition: JSON.stringify({
        type: "Regular", roleIds: [actor.roleId], userIds: [], datasetIds: [7], clause: "team = 2"
      })}]},
      bi_row_rule: {findAll: async () => [{id: 1, definition: JSON.stringify(config)}]}
    },
    "./src/utils/bi-studio/report-access": {},
    "./src/utils/bi-studio/superset-api": {ss: {
      get: async () => ({result: {columns: []}}),
      post: async (_path, body) => { requests.push(body); return {result: [{data: []}]}; },
    }},
  };
  for (const [name, exports] of Object.entries(stubs)) require.cache[require.resolve(name)] = {loaded:true, exports};
  const { charts } = require("./src/utils/bi-studio/bi-service");
  const { guestRules } = require("./src/utils/bi-studio/row-rules");
  const preview = (datasetId, who) => charts.preview({datasetId, vizType: "table", rawColumns: ["region"]}, who);
  await preview(5, actor);
  await preview(6, actor);
  await preview(5, {...actor, userId: 19});
  await preview(5, {...actor, roleId: 4});
  assert.deepEqual(requests.map(r => r.queries[0].extras.where), ["((owner_id = 17))", "", "((owner_id = 19))", ""]);
  assert.deepEqual(await guestRules(actor), [{dataset: 5, clause: "((owner_id = 17))"}, {dataset:7, clause:"((team = 2))"}]);
  await assert.rejects(preview(5, {}));
  assert.equal(requests.length, 4);
});
