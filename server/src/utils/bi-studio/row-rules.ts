import models, { sequelize } from "../../models";
import { policies, Principal, validateRule } from "./row-policy";

export async function listRules() {
  const rows = await models.bi_row_rule.findAll({ raw: true, order: [["id", "ASC"]] });
  const rules = rows.map((row: { id: number; definition: string }) =>
    ({ id: row.id, ...validateRule(JSON.parse(row.definition)) }));
  // Keep both sources active on shared databases. Negative IDs distinguish older records.
  if (await sequelize.getQueryInterface().tableExists("bi_rls_rules")) {
    const existing = await models.legacy_bi_rule.findAll({ raw: true, order: [["id", "ASC"]] });
    for (const row of existing) {
      const input = JSON.parse(row.definition);
      rules.push({ id: -row.id, ...validateRule({ ...input, name: row.name,
        datasets: input.datasetIds, roles: input.roleIds, users: input.userIds }) });
    }
  }
  return rules;
}

export async function guestRules(actor: Principal) {
  return policies(await listRules(), actor);
}

export async function datasetWhere(id: number, actor: Principal) {
  if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) throw new Error("Missing dataset");
  return (await guestRules(actor)).find(rule => rule.dataset === Number(id))?.clause || "";
}
