import { ColumnInfo, ColumnKind, Row } from "../types";
import { isValidDate } from "../util/dates";

const isPlainObject = (v: any) =>
  v !== null && typeof v === "object" && !Array.isArray(v) && !isValidDate(v) && !Buffer.isBuffer(v) && !v._bsontype;

const scalar = (v: any) => {
  if (v && typeof v === "object" && v._bsontype) {
    // ObjectId, Decimal128, Long, ...
    if (typeof v.toHexString === "function") return v.toHexString();
    if (typeof v.toNumber === "function") return v.toNumber();
    return v.toString();
  }
  return v;
};

// Nested objects become dotted keys (customer.address.city). Arrays stay as arrays.
export const flattenDoc = (doc: any, prefix = "", out: Row = {}): Row => {
  for (const key of Object.keys(doc || {})) {
    const v = doc[key];
    const name = prefix ? `${prefix}.${key}` : key;
    if (isPlainObject(v)) flattenDoc(v, name, out);
    else if (Array.isArray(v)) out[name] = v.map(scalar);
    else out[name] = scalar(v);
  }
  return out;
};

const kindOfValue = (v: any): ColumnKind => {
  if (isValidDate(v)) return "datetime";
  if (typeof v === "number") return Number.isInteger(v) ? (Math.abs(v) > 2147483647 ? "bigint" : "integer") : "float";
  if (typeof v === "boolean") return "boolean";
  if (Array.isArray(v)) return "json";
  return "text";
};

// Column list from sample rows (first non-null value decides the kind).
export const inferColumns = (rows: Row[]): ColumnInfo[] => {
  const map = new Map<string, ColumnInfo>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      const v = row[key];
      const existing = map.get(key);
      if (!existing) {
        const kind = v === null || v === undefined ? "text" : kindOfValue(v);
        map.set(key, { name: key, dataType: kind, kind, nullable: true });
      } else if (existing.dataType === "text" && v !== null && v !== undefined && existing.kind === "text") {
        const kind = kindOfValue(v);
        if (kind !== "text") map.set(key, { ...existing, dataType: kind, kind });
      }
    }
  }
  return Array.from(map.values());
};
