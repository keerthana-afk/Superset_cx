import { TemplateVars } from "../types";
import { formatDate, isValidDate } from "../util/dates";

// {{ name }} or {{ name | fmt:MMM-yyyy | lower }}
const TOKEN = /(')?\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*((?:\|\s*[^}|]+\s*)*)\}\}(')?/g;

export const TEMPLATE_VARIABLES: { name: string; description: string }[] = [
  { name: "window_start", description: "Start of the load window (inclusive)" },
  { name: "window_end", description: "End of the load window (exclusive)" },
  { name: "window_end_inclusive", description: "window_end minus one second (for BETWEEN / 23:59:59 style)" },
  { name: "window_start_date", description: "window_start as yyyy-MM-dd" },
  { name: "window_end_date", description: "Last day inside the window as yyyy-MM-dd" },
  { name: "last_value", description: "Incremental watermark (last loaded value)" },
  { name: "last_moved_date", description: "Last day fully loaded (catch-up watermark)" },
  { name: "now", description: "Run time (app or source clock)" },
  { name: "today", description: "Today 00:00" },
  { name: "yesterday", description: "Yesterday 00:00" },
  { name: "run_id", description: "Current run id" },
];

const applyFilters = (value: any, filters: string[]): any => {
  let v = value;
  for (const raw of filters) {
    const f = raw.trim();
    if (!f) continue;
    const [name, ...rest] = f.split(":");
    const arg = rest.join(":").trim();
    switch (name.trim()) {
      case "fmt":
        v = isValidDate(v) ? formatDate(v, arg || "yyyy-MM-dd HH:mm:ss") : v;
        break;
      case "date":
        v = isValidDate(v) ? formatDate(v, "yyyy-MM-dd") : v;
        break;
      case "iso":
        v = isValidDate(v) ? formatDate(v, "yyyy-MM-ddTHH:mm:ss.SSS") : v;
        break;
      case "lower":
        v = v === null || v === undefined ? v : String(v).toLowerCase();
        break;
      case "upper":
        v = v === null || v === undefined ? v : String(v).toUpperCase();
        break;
      default:
        throw new Error(`Unknown template filter "${name.trim()}"`);
    }
  }
  return v;
};

const lookup = (vars: TemplateVars, name: string) => {
  if (!(name in vars)) {
    throw new Error(
      `Unknown placeholder {{${name}}}. Available: ${TEMPLATE_VARIABLES.map((v) => v.name).join(", ")}`,
    );
  }
  return vars[name];
};

const parseFilters = (s: string) => (s ? s.split("|").slice(1) : []);

// SQL: every placeholder becomes a bound parameter (quotes around it are dropped).
export const renderSql = (
  query: string,
  vars: TemplateVars,
  placeholder: (index: number) => string,
): { text: string; params: any[] } => {
  const params: any[] = [];
  const text = query.replace(TOKEN, (_m, q1, name, filters, q2) => {
    const value = applyFilters(lookup(vars, name), parseFilters(filters));
    params.push(value === undefined ? null : value);
    const ph = placeholder(params.length);
    // keep a lone quote that was not part of a '{{x}}' pair
    if (q1 && !q2) return q1 + ph;
    if (!q1 && q2) return ph + q2;
    return ph;
  });
  return { text, params };
};

const toText = (v: any) => (isValidDate(v) ? formatDate(v, "yyyy-MM-dd HH:mm:ss") : v === null || v === undefined ? "" : String(v));

// JSON documents (MongoDB Extended JSON, OpenSearch DSL).
// "{{x}}" as a whole JSON string becomes a typed JSON value; inside a longer string it is text.
export const renderJson = (text: string, vars: TemplateVars, dateMode: "ejson" | "string"): string => {
  const whole = /"\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*((?:\|\s*[^}|]+\s*)*)\}\}"/g;
  const first = text.replace(whole, (_m, name, filters) => {
    const fl = parseFilters(filters);
    const v = applyFilters(lookup(vars, name), fl);
    if (isValidDate(v)) {
      return dateMode === "ejson"
        ? JSON.stringify({ $date: v.toISOString() })
        : JSON.stringify(formatDate(v, "yyyy-MM-dd HH:mm:ss"));
    }
    if (v === null || v === undefined) return "null";
    return JSON.stringify(v);
  });
  return first.replace(TOKEN, (_m, _q1, name, filters) => {
    const v = applyFilters(lookup(vars, name), parseFilters(filters));
    return JSON.stringify(toText(v)).slice(1, -1);
  });
};

// Plain text (index names, folder names): every placeholder is formatted as text.
export const renderPlain = (text: string, vars: TemplateVars): string =>
  text.replace(TOKEN, (_m, q1, name, filters, q2) => {
    const v = applyFilters(lookup(vars, name), parseFilters(filters));
    return (q1 || "") + toText(v) + (q2 || "");
  });

// Source queries must read only. Allows SELECT / WITH / EXEC / CALL, one statement.
export const assertReadOnlySql = (sql: string) => {
  const stripped = sql
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""')
    .trim()
    .replace(/;\s*$/, "");
  if (!stripped) throw new Error("Source query is empty");
  if (stripped.includes(";")) throw new Error("Source query must be a single statement");
  const first = stripped.split(/\s+/)[0].toLowerCase();
  if (!["select", "with", "exec", "execute", "call", "("].includes(first) && !first.startsWith("(")) {
    throw new Error("Source query must start with SELECT, WITH, EXEC or CALL");
  }
  if (first === "with" && /\b(insert|update|delete|merge|drop|alter|truncate)\b/i.test(stripped)) {
    throw new Error("Source query must not modify data");
  }
};
