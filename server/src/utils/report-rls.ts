import { GraphQLError } from "graphql";

type Rule = { filter_by: string; values: string[] };

function invalid(): never {
  throw new GraphQLError("Invalid row-level security rule. Check the column and allowed values.");
}

export function reportRules(input: unknown): Rule[] {
  if (input == null) return [];
  if (typeof input === "string") {
    try { input = JSON.parse(input); } catch { invalid(); }
  }
  if (!Array.isArray(input)) invalid();
  return input.map(rule => {
    const column = rule?.filter_by;
    const values = rule?.values;
    // Embedded reports interpolate identifiers into SQL. Accept simple names only.
    if (typeof column !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(column) ||
        !Array.isArray(values) || !values.length ||
        values.some(v => typeof v !== "string" || !v.trim() || /[\\\x00]/.test(v) ||
          ["<NULL>", "<empty string>"].includes(v))) invalid();
    return { filter_by: column, values };
  });
}

export function requiredFilters(rules: Rule[], columns: string[]) {
  return rules.map(({ filter_by, values }) => {
    if (!columns.includes(filter_by)) {
      throw new GraphQLError("This dataset is missing a required row-level security column.");
    }
    return { column: filter_by, op: "IN" as const, value: values };
  });
}
