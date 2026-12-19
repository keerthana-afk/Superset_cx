import models from "../../models";
import { policies, Principal, validateRule } from "./row-policy";

export async function listRules() {
  const rows = await models.bi_row_rule.findAll({ raw: true, order: [["id", "ASC"]] });
  return rows.map((row: { id: number; definition: string }) =>
    ({ id: row.id, ...validateRule(JSON.parse(row.definition)) }));
}

export async function guestRules(actor: Principal) {
  return policies(await listRules(), actor);
}

export async function datasetWhere(id: number, actor: Principal) {
  if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0) throw new Error("Missing dataset");
  return (await guestRules(actor)).find(rule => rule.dataset === Number(id))?.clause || "";
}
