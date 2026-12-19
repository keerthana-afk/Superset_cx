import { ColumnInfo, ColumnKind, Row } from "../types";
import { formatDate, isValidDate, parseDate } from "../util/dates";

export const kindOf = (dataType: string): ColumnKind => {
  const t = (dataType || "").toLowerCase();
  if (/^(n?varchar|n?char|n?text|character varying|character|varchar2|string|longtext|mediumtext|tinytext|citext|uniqueidentifier|uuid|xml|enum|set)/.test(t)) return "text";
  if (/^(bigint|int8|bigserial)/.test(t)) return "bigint";
  if (/^(int|integer|int4|smallint|int2|tinyint|mediumint|serial|smallserial)/.test(t)) return "integer";
  if (/^(decimal|numeric|money|smallmoney)/.test(t)) return "decimal";
  if (/^(float|real|double|float4|float8)/.test(t)) return "float";
  if (/^(bit|bool|boolean)/.test(t)) return "boolean";
  if (/^(datetime|datetime2|smalldatetime|datetimeoffset|timestamp|timestamptz)/.test(t)) return "datetime";
  if (t === "date") return "date";
  if (/^time/.test(t)) return "time";
  if (/^(binary|varbinary|image|bytea|blob|longblob|mediumblob|tinyblob)/.test(t)) return "binary";
  if (/^(json|jsonb)/.test(t)) return "json";
  return "other";
};

export const normalizeName = (name: string) => String(name || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

export interface CoerceOptions {
  textDateFormat: string; // dates written into text columns
  nullToEmptyForText: boolean;
  truncateText: boolean;
}

export interface CoerceStats {
  truncated: number;
  nonNumeric: number;
}

const toNumber = (v: any): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "boolean") return v ? 1 : 0;
  const s = String(v).trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

// Converts one value to what the target column can hold (same rules as the Java bind()).
export const coerceValue = (v: any, col: ColumnInfo, opts: CoerceOptions, stats: CoerceStats): any => {
  if (v === undefined) v = null;
  if (col.kind === "text" || col.kind === "json" || col.kind === "other") {
    if (v === null) return opts.nullToEmptyForText && col.kind === "text" ? "" : null;
    let s: string;
    if (isValidDate(v)) s = formatDate(v, opts.textDateFormat);
    else if (Buffer.isBuffer(v)) s = v.toString("utf8");
    else if (typeof v === "object") s = JSON.stringify(v);
    else s = String(v);
    const size = col.size ?? -1;
    if (opts.truncateText && size > 0 && size <= 8000 && s.length > size) {
      s = s.substring(0, size);
      stats.truncated++;
    }
    return s;
  }
  if (v === null) return null;
  if (typeof v === "string" && v.trim() === "") return null;
  switch (col.kind) {
    case "integer": {
      const n = toNumber(v);
      if (n === null) {
        stats.nonNumeric++;
        return null;
      }
      return Math.trunc(n);
    }
    case "bigint": {
      if (typeof v === "string" && /^-?\d+$/.test(v.trim())) return v.trim();
      const n = toNumber(v);
      if (n === null) {
        stats.nonNumeric++;
        return null;
      }
      return Math.trunc(n);
    }
    case "decimal":
    case "float": {
      const n = toNumber(v);
      if (n === null) stats.nonNumeric++;
      return n;
    }
    case "boolean":
      if (typeof v === "boolean") return v;
      if (typeof v === "number") return v !== 0;
      return ["1", "true", "yes", "y"].includes(String(v).trim().toLowerCase());
    case "datetime":
    case "date": {
      const d = parseDate(v);
      return d;
    }
    case "time":
      return isValidDate(v) ? formatDate(v, "HH:mm:ss") : String(v);
    case "binary":
      return Buffer.isBuffer(v) ? v : Buffer.from(String(v));
    default:
      return v;
  }
};

// Simple async queue that turns push-style driver streams into an async generator of batches.
export class BatchQueue {
  private items: Row[][] = [];
  private waiters: ((v: IteratorResult<Row[]>) => void)[] = [];
  private errorWaiters: ((e: any) => void)[] = [];
  private done = false;
  private error: any = null;
  private current: Row[] = [];

  constructor(
    private batchSize: number,
    private onBackpressure?: (paused: boolean) => void,
  ) {}

  push(row: Row) {
    this.current.push(row);
    if (this.current.length >= this.batchSize) this.flushCurrent();
  }

  private flushCurrent() {
    if (!this.current.length) return;
    const batch = this.current;
    this.current = [];
    const w = this.waiters.shift();
    this.errorWaiters.shift();
    if (w) w({ value: batch, done: false });
    else {
      this.items.push(batch);
      if (this.items.length >= 2) this.onBackpressure?.(true);
    }
  }

  end() {
    this.flushCurrent();
    this.done = true;
    while (this.waiters.length) {
      this.errorWaiters.shift();
      this.waiters.shift()!({ value: undefined as any, done: true });
    }
  }

  fail(err: any) {
    this.error = err;
    this.done = true;
    while (this.errorWaiters.length) {
      this.waiters.shift();
      this.errorWaiters.shift()!(err);
    }
  }

  async *iterate(): AsyncGenerator<Row[]> {
    while (true) {
      if (this.items.length) {
        const b = this.items.shift()!;
        if (this.items.length < 2) this.onBackpressure?.(false);
        yield b;
        continue;
      }
      if (this.error) throw this.error;
      if (this.done) return;
      const next = await new Promise<IteratorResult<Row[]>>((resolve, reject) => {
        this.waiters.push(resolve);
        this.errorWaiters.push(reject);
        this.onBackpressure?.(false);
      });
      if (next.done) return;
      yield next.value;
    }
  }
}

export const assertIdentifier = (name: string, what = "identifier") => {
  if (!name || typeof name !== "string" || name.length > 128 || /[\u0000\]\[`"]/.test(name)) {
    throw new Error(`Invalid ${what}: ${name}`);
  }
  return name;
};
