import { GraphQLError } from "graphql";

export type Rule = {
  name: string; type: "Regular" | "Base"; datasets: number[]; roles: number[];
  users: number[]; groupKey: string; clause: string; description: string;
};
export type Principal = { userId?: number; roleId?: number };

function fail(message: string): never { throw new GraphQLError(message); }
const validId = (v: unknown) => Number.isSafeInteger(v) && Number(v) > 0;

export function validateRule(input: any): Rule {
  const ids = (key: string) => {
    const list = input?.[key];
    if (!Array.isArray(list) || !list.every(validId)) fail("Invalid " + key);
    return Array.from(new Set<number>(list));
  };
  const text = (key: string, max: number) => {
    const value = input?.[key] ?? "";
    if (typeof value !== "string" || value.length > max) fail("Invalid " + key);
    return value.trim();
  };
  const rule: Rule = {
    name: text("name", 150), type: input?.type, datasets: ids("datasets"),
    roles: ids("roles"), users: ids("users"), groupKey: text("groupKey", 100),
    clause: text("clause", 4000), description: text("description", 2000),
  };
  if (!rule.name || !rule.datasets.length || !["Regular", "Base"].includes(rule.type))
    fail("Choose a rule name, filter type and dataset.");
  if (rule.type === "Regular" && !rule.roles.length && !rule.users.length)
    fail("Select a role or user for a Regular rule.");
  compileClause(rule.clause, 1);
  return rule;
}

// Rebuild a predicate from recognized tokens. No raw SQL or template execution.
export function compileClause(source: string, userId: number, columns?: Set<string>): string {
  const invalid = (): never => fail("Invalid clause. Example: region IN ('East', 'West') AND owner_id = {{ current_user_id() }}");
  const token = /\s*(\{\{\s*current_user_id\(\)\s*\}\}|[A-Za-z_][A-Za-z_0-9]*|-?\d+(?:\.\d+)?|'(?:''|[^'\\{}\x00-\x1f])*'|<>|!=|<=|>=|[(),=<>])/y;
  const tokens: string[] = [];
  while (token.lastIndex < source.length) {
    const match = token.exec(source);
    if (!match) return invalid();
    tokens.push(match[1]);
  }
  let i = 0;
  const accept = (word: string) => tokens[i]?.toUpperCase() === word && !!tokens[i++];
  const expect = (word: string) => { if (!accept(word)) invalid(); };
  const value = (): string => {
    const v = tokens[i++];
    if (v?.startsWith("{{") && validId(userId)) return String(userId);
    return /^('|-?\d)/.test(v || "") ? v : invalid();
  };
  function expression(depth: number): string {
    if (depth > 24) return invalid();
    const parts: string[] = [];
    do {
      if (accept("(")) {
        parts.push("(" + expression(depth + 1) + ")");
        expect(")");
      } else {
        const col = tokens[i++];
        if (!col || !/^(?:[A-Za-z_]\w*|[01])$/.test(col)) return invalid();
        if (columns && !/^[01]$/.test(col) && !columns.has(col)) fail("Unknown dataset column: " + col);
        parts.push(col);
        if (accept("IS")) {
          parts.push(accept("NOT") ? "IS NOT NULL" : "IS NULL");
          expect("NULL");
        } else {
          const prefix = accept("NOT") ? "NOT " : "";
          if (accept("IN")) {
            expect("(");
            const values = [value()];
            while (accept(",")) values.push(value());
            expect(")");
            parts.push(prefix + "IN (" + values.join(", ") + ")");
          } else if (accept("LIKE")) parts.push(prefix + "LIKE", value());
          else {
            const op = tokens[i++];
            if (prefix || !["=", "!=", "<>", "<", ">", "<=", ">="].includes(op)) return invalid();
            parts.push(op, value());
          }
        }
      }
      if (accept("AND")) parts.push("AND");
      else if (accept("OR")) parts.push("OR");
      else break;
    } while (true);
    return parts.join(" ");
  }
  const sql = expression(0);
  if (i !== tokens.length) return invalid();
  return sql;
}

export function policies(rows: Rule[], actor: Principal) {
  const user = Number(actor.userId), role = Number(actor.roleId);
  if (!validId(user) || !validId(role)) fail("Missing authenticated report identity");
  const byDataset = new Map<number, Map<string, string[]>>();
  for (const [index, rule] of rows.entries()) {
    const selected = rule.roles.includes(role) || rule.users.includes(user);
    if ((rule.type === "Regular") !== selected) continue;
    const key = rule.groupKey ? "group:" + rule.groupKey : "rule:" + index;
    for (const id of rule.datasets) {
      const groups = byDataset.get(id) ?? new Map<string, string[]>();
      const clauses = groups.get(key) || [];
      clauses.push("(" + compileClause(rule.clause, user) + ")");
      groups.set(key, clauses);
      byDataset.set(id, groups);
    }
  }
  return Array.from(byDataset, ([dataset, groups]) => ({
    dataset, clause: Array.from(groups.values(), list => "(" + list.join(" OR ") + ")").join(" AND "),
  }));
}
