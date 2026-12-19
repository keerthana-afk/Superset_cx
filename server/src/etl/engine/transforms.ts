import { MappingRule, Row, TransformStep } from "../types";
import { formatDate, isValidDate, parseDate, startOfDay } from "../util/dates";

// ----------------------------------------------------------------------------
// Call Reason parsing — same rules as CallReasonRowMapper.java
// ----------------------------------------------------------------------------

// contact_reason is stored as a JSON array of strings, e.g. ["A / B / C : D : Query"]
export const readReasons = (raw: any): string[] => {
  if (raw === null || raw === undefined) return [];
  if (Array.isArray(raw)) return raw.filter((x) => x !== null && x !== undefined).map(String);
  const text = String(raw).trim();
  if (!text) return [];
  try {
    const node = JSON.parse(text);
    if (Array.isArray(node)) return node.filter((x) => x !== null && x !== undefined).map((x) => (typeof x === "string" ? x : JSON.stringify(x)));
    if (typeof node === "string") return [node];
    return [];
  } catch {
    return text.startsWith("[") ? [] : [text]; // plain text, not JSON: one reason
  }
};

const orUnknown = (s: string | null | undefined) => {
  const t = (s ?? "").trim();
  return t ? t : "unknown";
};

const cleanCategory = (s: string) => {
  let t = (s ?? "").trim();
  while (t.endsWith("/")) t = t.substring(0, t.length - 1).trim();
  return t ? t : "unknown";
};

// Splits ONE reason from the END: [category /] [Primary] : [Secondary] : [QRC]
export const splitReason = (reason: string): { category: string; primary: string; secondary: string; qrc: string } => {
  let category = "unknown";
  let primary = "unknown";
  let secondary = "unknown";
  let qrc = "";
  const lastColon = reason.lastIndexOf(":");
  if (lastColon >= 0) {
    qrc = reason.substring(lastColon + 1).trim();
    const before = reason.substring(0, lastColon);
    const secondColon = before.lastIndexOf(":");
    if (secondColon >= 0) {
      secondary = orUnknown(before.substring(secondColon + 1));
      const head = before.substring(0, secondColon);
      const slash = head.lastIndexOf("/");
      if (slash >= 0) {
        primary = orUnknown(head.substring(slash + 1));
        category = cleanCategory(head.substring(0, slash));
      } else {
        primary = orUnknown(head);
      }
    } else {
      const slash = before.lastIndexOf("/");
      if (slash >= 0) {
        secondary = orUnknown(before.substring(slash + 1));
        category = cleanCategory(before.substring(0, slash));
      } else {
        secondary = orUnknown(before);
      }
    }
  }
  return { category, primary, secondary, qrc };
};

// ----------------------------------------------------------------------------
// JSON helpers
// ----------------------------------------------------------------------------

const parseJsonValue = (v: any) => {
  if (v === null || v === undefined) return null;
  if (typeof v === "object") return v;
  const s = String(v).trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return undefined; // not JSON
  }
};

// path: a.b[0].c
export const jsonPath = (obj: any, path: string) => {
  const parts = String(path || "")
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .filter(Boolean);
  let cur = obj;
  for (const p of parts) {
    if (cur === null || cur === undefined) return null;
    cur = cur[p];
  }
  if (cur === undefined) return null;
  return cur;
};

// ----------------------------------------------------------------------------
// Transform catalogue (also used by the UI)
// ----------------------------------------------------------------------------

export const TRANSFORM_CATALOG: { op: string; label: string; args?: { name: string; label: string; type: "string" | "number" | "boolean" | "list" | "json" }[] }[] = [
  { op: "trim", label: "Trim spaces" },
  { op: "upper", label: "Upper case" },
  { op: "lower", label: "Lower case" },
  { op: "default", label: "Default when empty", args: [{ name: "value", label: "Default value", type: "string" }] },
  { op: "null_if_empty", label: "Empty text → NULL" },
  { op: "empty_if_null", label: "NULL → empty text" },
  { op: "constant", label: "Constant value", args: [{ name: "value", label: "Value", type: "string" }] },
  { op: "now", label: "Current date/time" },
  { op: "replace", label: "Find / replace", args: [{ name: "find", label: "Find", type: "string" }, { name: "with", label: "Replace with", type: "string" }, { name: "regex", label: "Regular expression", type: "boolean" }] },
  { op: "regex_extract", label: "Regex extract", args: [{ name: "pattern", label: "Pattern", type: "string" }, { name: "group", label: "Group", type: "number" }] },
  { op: "substring", label: "Substring", args: [{ name: "start", label: "Start (0-based)", type: "number" }, { name: "length", label: "Length", type: "number" }] },
  { op: "split_part", label: "Split and take part", args: [{ name: "delimiter", label: "Delimiter", type: "string" }, { name: "index", label: "Index (0-based, negative from end)", type: "number" }] },
  { op: "truncate", label: "Cut to length", args: [{ name: "length", label: "Max length", type: "number" }] },
  { op: "concat", label: "Concatenate columns", args: [{ name: "columns", label: "Columns", type: "list" }, { name: "separator", label: "Separator", type: "string" }] },
  { op: "map_values", label: "Map values", args: [{ name: "mapping", label: "Mapping (JSON object)", type: "json" }, { name: "default", label: "Default", type: "string" }] },
  { op: "json_extract", label: "JSON field extract", args: [{ name: "path", label: "Path (a.b[0].c)", type: "string" }] },
  { op: "json_array_join", label: "JSON array → text", args: [{ name: "separator", label: "Separator", type: "string" }] },
  { op: "contact_reason", label: "Call Reason parse", args: [{ name: "part", label: "Part (category | primary | secondary | qrc | joined)", type: "string" }] },
  { op: "parse_date", label: "Parse date/time" },
  { op: "format_date", label: "Format date", args: [{ name: "pattern", label: "Pattern (yyyy-MM-dd HH:mm:ss)", type: "string" }] },
  { op: "floor_minutes", label: "Floor to N minutes (interval)", args: [{ name: "minutes", label: "Minutes", type: "number" }] },
  { op: "lag", label: "Previous value in group", args: [{ name: "partitionBy", label: "Group by columns", type: "list" }, { name: "partitionByDate", label: "Also group by date of this value", type: "boolean" }] },
  { op: "cast", label: "Convert type", args: [{ name: "type", label: "string | int | bigint | float | decimal | bool | datetime | date", type: "string" }] },
];

export const castValue = (v: any, type: string) => {
  if (v === null || v === undefined) return null;
  switch ((type || "").toLowerCase()) {
    case "string":
    case "text":
      return isValidDate(v) ? formatDate(v) : typeof v === "object" ? JSON.stringify(v) : String(v);
    case "int":
    case "integer": {
      if (typeof v === "string" && v.trim() === "") return null;
      const n = Number(v);
      return Number.isFinite(n) ? Math.trunc(n) : null;
    }
    case "bigint": {
      if (typeof v === "string" && /^-?\d+$/.test(v.trim())) return v.trim();
      const n = Number(v);
      return Number.isFinite(n) ? Math.trunc(n) : null;
    }
    case "float":
    case "decimal":
    case "number": {
      if (typeof v === "string" && v.trim() === "") return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    }
    case "bool":
    case "boolean":
      if (typeof v === "boolean") return v;
      if (typeof v === "number") return v !== 0;
      return ["1", "true", "yes", "y"].includes(String(v).trim().toLowerCase());
    case "datetime":
    case "timestamp":
      return parseDate(v);
    case "date": {
      const d = parseDate(v);
      return d ? startOfDay(d) : null;
    }
    default:
      return v;
  }
};

export interface TransformContext {
  row: Row;
  get: (column: string) => any;
  state: Map<string, any>;
  ruleIndex: number;
  now: Date;
}

const applyStep = (value: any, step: TransformStep, ctx: TransformContext, stepIndex: number): any => {
  const a = step.args || {};
  switch (step.op) {
    case "trim":
      return typeof value === "string" ? value.trim() : value;
    case "upper":
      return value === null || value === undefined ? value : String(value).toUpperCase();
    case "lower":
      return value === null || value === undefined ? value : String(value).toLowerCase();
    case "default":
      return value === null || value === undefined || (typeof value === "string" && value.trim() === "") ? a.value ?? null : value;
    case "null_if_empty":
      return typeof value === "string" && value.trim() === "" ? null : value;
    case "empty_if_null":
      return value === null || value === undefined ? "" : value;
    case "constant":
      return a.value ?? null;
    case "now":
      return ctx.now;
    case "replace": {
      if (value === null || value === undefined) return value;
      const s = String(value);
      if (a.regex) return s.replace(new RegExp(String(a.find || ""), "g"), String(a.with ?? ""));
      return s.split(String(a.find ?? "")).join(String(a.with ?? ""));
    }
    case "regex_extract": {
      if (value === null || value === undefined) return null;
      const m = String(value).match(new RegExp(String(a.pattern || "")));
      if (!m) return null;
      const g = Number.isFinite(Number(a.group)) ? Number(a.group) : 1;
      return m[g] ?? null;
    }
    case "substring": {
      if (value === null || value === undefined) return value;
      const s = String(value);
      const start = Number(a.start) || 0;
      return a.length === undefined || a.length === null || a.length === "" ? s.substring(start) : s.substr(start, Number(a.length));
    }
    case "split_part": {
      if (value === null || value === undefined) return null;
      const parts = String(value).split(String(a.delimiter ?? ","));
      let idx = Number(a.index) || 0;
      if (idx < 0) idx = parts.length + idx;
      const p = parts[idx];
      return p === undefined ? null : p.trim();
    }
    case "truncate": {
      if (value === null || value === undefined) return value;
      const n = Number(a.length);
      const s = String(value);
      return n > 0 && s.length > n ? s.substring(0, n) : s;
    }
    case "concat": {
      const cols: string[] = Array.isArray(a.columns) ? a.columns : String(a.columns || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      return cols
        .map((c) => ctx.get(c))
        .filter((x) => x !== null && x !== undefined && x !== "")
        .map((x) => (isValidDate(x) ? formatDate(x) : String(x)))
        .join(a.separator ?? " ");
    }
    case "map_values": {
      let mapping = a.mapping;
      if (typeof mapping === "string") {
        try {
          mapping = JSON.parse(mapping);
        } catch {
          mapping = {};
        }
      }
      const key = value === null || value === undefined ? "" : String(value);
      if (mapping && Object.prototype.hasOwnProperty.call(mapping, key)) return mapping[key];
      return a.default !== undefined && a.default !== "" ? a.default : value;
    }
    case "json_extract": {
      const obj = parseJsonValue(value);
      if (obj === null || obj === undefined) return null; // Java: invalid JSON → NULL
      const v = jsonPath(obj, a.path);
      if (v === null || v === undefined) return null;
      return typeof v === "object" ? JSON.stringify(v) : String(v);
    }
    case "json_array_join":
      return readReasons(value).join(a.separator ?? ", ");
    case "contact_reason": {
      const reasons = readReasons(value);
      const part = String(a.part || "joined").toLowerCase();
      if (part === "joined") return reasons.join(", ");
      if (!reasons.length) return null; // Java leaves category/primary/secondary/QRC NULL when there is no reason
      const r = splitReason(reasons[0]);
      return part === "category" ? r.category : part === "primary" ? r.primary : part === "secondary" ? r.secondary : r.qrc;
    }
    case "parse_date":
      return parseDate(value);
    case "format_date": {
      const d = parseDate(value);
      return d ? formatDate(d, a.pattern || "yyyy-MM-dd HH:mm:ss") : value === undefined ? null : value;
    }
    case "floor_minutes": {
      const d = parseDate(value);
      if (!d) return null;
      const n = Math.max(1, Number(a.minutes) || 15);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), Math.floor(d.getMinutes() / n) * n, 0, 0);
    }
    case "lag": {
      // previous value of this column for the same group; rows must arrive ordered (ORDER BY in the source query)
      const groupCols: string[] = Array.isArray(a.partitionBy)
        ? a.partitionBy
        : String(a.partitionBy || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      const parts = groupCols.map((c) => String(ctx.get(c)));
      if (a.partitionByDate) {
        const d = parseDate(value);
        parts.unshift(d ? formatDate(d, "yyyy-MM-dd") : "");
      }
      const key = `lag:${ctx.ruleIndex}:${stepIndex}:${parts.join("|")}`;
      const prev = ctx.state.has(key) ? ctx.state.get(key) : null;
      if (value !== null && value !== undefined) ctx.state.set(key, value);
      return prev;
    }
    case "cast":
      return castValue(value, a.type);
    default:
      throw new Error(`Unknown transform "${step.op}"`);
  }
};

export const applyRule = (rule: MappingRule, ctx: TransformContext, cast = castValue): any => {
  let value = rule.source ? ctx.get(rule.source) : null;
  (rule.transforms || []).forEach((step, i) => {
    value = applyStep(value, step, ctx, i);
  });
  if (rule.type) value = cast(value, rule.type);
  return value;
};

// Case/space-insensitive source column lookup, built once per source shape.
export const makeGetter = (row: Row) => {
  const exact = row;
  let index: Map<string, string> | null = null;
  return (column: string) => {
    if (column in exact) return exact[column];
    if (!index) {
      index = new Map();
      for (const k of Object.keys(exact)) index.set(k.replace(/[^a-zA-Z0-9]/g, "").toLowerCase(), k);
    }
    const k = index.get(String(column).replace(/[^a-zA-Z0-9]/g, "").toLowerCase());
    return k === undefined ? null : exact[k];
  };
};
