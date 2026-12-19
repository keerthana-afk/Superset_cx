import {
  ColumnInfo,
  ConnectionConfig,
  Connector,
  ExtractRequest,
  ExtractResult,
  Loader,
  ObjectInfo,
  Row,
  TableRef,
  TestResult,
} from "../types";
import { assertReadOnlySql, renderSql } from "../engine/template";
import { assertIdentifier, kindOf } from "./sql-common";
import { splitObjectName } from "./mssql";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Pool, types: pgTypes } = require("pg");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Cursor = require("pg-cursor");

const quote = (s: string) => `"${assertIdentifier(s).replace(/"/g, '""')}"`;

const OID_TYPES: Record<number, string> = {
  16: "boolean",
  20: "bigint",
  21: "smallint",
  23: "integer",
  17: "bytea",
  25: "text",
  114: "json",
  700: "real",
  701: "double precision",
  1042: "character",
  1043: "character varying",
  1082: "date",
  1083: "time",
  1266: "time with time zone",
  1114: "timestamp",
  1184: "timestamptz",
  1700: "numeric",
  2950: "uuid",
  3802: "jsonb",
};

const queryColumn = (field: { name: string; dataTypeID: number; dataTypeModifier: number }): ColumnInfo => {
  const dataType = OID_TYPES[field.dataTypeID] || `PostgreSQL type OID ${field.dataTypeID}`;
  const col: ColumnInfo = { name: field.name, dataType, kind: kindOf(dataType) };
  const modifier = field.dataTypeModifier;
  if (modifier >= 4 && dataType === "numeric") {
    col.precision = ((modifier - 4) >> 16) & 0xffff;
    const scale = (modifier - 4) & 0x7ff;
    col.scale = (scale ^ 0x400) - 0x400;
  }
  if (modifier >= 4 && (dataType === "character varying" || dataType === "character")) col.size = modifier - 4;
  if (modifier >= 0 && ["time", "time with time zone", "timestamp", "timestamptz"].includes(dataType)) col.scale = modifier;
  return col;
};

const createTypeFor = (c: ColumnInfo): string => {
  switch (c.kind) {
    case "integer":
      return "INTEGER";
    case "bigint":
      return "BIGINT";
    case "decimal":
      return c.precision ? `NUMERIC(${c.precision},${c.scale ?? 2})` : "NUMERIC";
    case "float":
      return "DOUBLE PRECISION";
    case "boolean":
      return "BOOLEAN";
    case "datetime":
      return "TIMESTAMP";
    case "date":
      return "DATE";
    case "time":
      return "TIME";
    case "binary":
      return "BYTEA";
    case "json":
      return "JSONB";
    default:
      return "TEXT";
  }
};

export class PostgresConnector implements Connector {
  readonly type = "postgres" as const;
  private pool: any = null;

  constructor(private cfg: ConnectionConfig) {}

  getPool() {
    if (this.pool) return this.pool;
    const o = this.cfg.options || {};
    this.pool = new Pool({
      host: this.cfg.host || "localhost",
      port: Number(this.cfg.port) || 5432,
      database: this.cfg.database || undefined,
      user: this.cfg.username || undefined,
      password: this.cfg.password || undefined,
      ssl: o.ssl ? { rejectUnauthorized: o.rejectUnauthorized === true } : undefined,
      max: 4,
      connectionTimeoutMillis: Number(o.connectionTimeoutMs) || 15000,
      idleTimeoutMillis: 30000,
    });
    this.pool.on("error", () => undefined);
    return this.pool;
  }

  async test(): Promise<TestResult> {
    const r = await this.getPool().query("SELECT version() AS v, current_database() AS db");
    return { ok: true, message: `Connected to ${r.rows[0].db}`, version: String(r.rows[0].v).split(",")[0] };
  }

  async listObjects(): Promise<ObjectInfo[]> {
    const r = await this.getPool().query(
      `SELECT table_schema AS s, table_name AS n, table_type AS t FROM information_schema.tables
       WHERE table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1, 2`,
    );
    return r.rows.map((x: any) => ({ schema: x.s, name: x.n, kind: /VIEW/i.test(x.t) ? "view" : "table" }));
  }

  async describe(object: string): Promise<ColumnInfo[]> {
    return describePg((t: string, p: any[]) => this.getPool().query(t, p), splitObjectName(object));
  }

  async now(): Promise<Date> {
    const r = await this.getPool().query("SELECT LOCALTIMESTAMP AS now");
    return r.rows[0].now;
  }

  async extract(req: ExtractRequest): Promise<ExtractResult> {
    let text: string;
    let params: any[] = [];
    let table: TableRef | null = null;
    if (req.query && req.query.trim()) {
      const r = renderSql(req.query.trim().replace(/;\s*$/, ""), req.vars, (i) => `$${i}`);
      assertReadOnlySql(r.text);
      text = r.text;
      params = r.params;
    } else if (req.object) {
      const ref = splitObjectName(req.object);
      table = ref;
      text = `SELECT * FROM ${ref.schema ? quote(ref.schema) + "." : ""}${quote(ref.table)}`;
    } else throw new Error("A query or a table is required");

    const pool = this.getPool();
    let columns: ColumnInfo[] = [];
    const batchSize = req.batchSize;
    const limit = req.limit || 0;

    async function* gen() {
      const client = await pool.connect();
      let cursor: any;
      let discard = false;
      let seen = 0;
      try {
        await client.query("BEGIN READ ONLY");
        if (table) columns = await describePg((sql, values) => client.query(sql, values), table);
        const cursorOptions = req.preserveJsonText ? {
          types: {
            getTypeParser: (oid: number, format: string) =>
              (oid === 114 || oid === 3802) && format !== "binary" ? (value: string) => value : pgTypes.getTypeParser(oid, format),
          },
        } : undefined;
        cursor = client.query(new Cursor(text, params, cursorOptions));
        while (true) {
          const want = limit ? Math.min(batchSize, limit - seen) : batchSize;
          if (want <= 0) return;
          const rows: Row[] = await cursor.read(want);
          if (!columns.length && cursor._result?.fields) {
            columns = cursor._result.fields.map(queryColumn);
          }
          if (!rows.length) return;
          seen += rows.length;
          yield rows;
          if (rows.length < want) return;
        }
      } catch (error) {
        discard = true;
        throw error;
      } finally {
        try {
          if (!discard) {
            if (cursor) await cursor.close();
            await client.query("ROLLBACK");
          }
        } catch {
          discard = true;
        }
        client.release(discard);
      }
    }
    return { columns: () => columns, batches: gen() };
  }

  async openLoader(): Promise<Loader> {
    const client = await this.getPool().connect();
    return new PostgresLoader(client);
  }

  async close() {
    if (this.pool) {
      const p = this.pool;
      this.pool = null;
      await p.end().catch(() => undefined);
    }
  }
}

const describePg = async (q: (t: string, p: any[]) => Promise<any>, ref: TableRef): Promise<ColumnInfo[]> => {
  const r = await q(
    `SELECT column_name AS name, data_type AS dt, character_maximum_length AS len, numeric_precision AS prec,
            COALESCE(numeric_scale, datetime_precision) AS scale, is_nullable AS nullable,
            (is_identity = 'YES' OR column_default LIKE 'nextval(%') AS ident
     FROM information_schema.columns
     WHERE table_name = $1 AND table_schema = COALESCE($2, (
       SELECT n.nspname FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relname = $1 AND pg_catalog.pg_table_is_visible(c.oid)
     ))
     ORDER BY ordinal_position`,
    [ref.table, ref.schema || null],
  );
  return r.rows.map((x: any) => ({
    name: x.name,
    dataType: String(x.dt).toLowerCase(),
    size: x.len === null ? null : Number(x.len),
    precision: x.prec === null ? null : Number(x.prec),
    scale: x.scale === null ? null : Number(x.scale),
    nullable: x.nullable === "YES",
    identity: x.ident === true,
    kind: kindOf(String(x.dt)),
  }));
};

export class PostgresLoader implements Loader {
  readonly dialect = "postgres" as const;
  constructor(private client: any) {}

  private q(text: string, params: any[] = []) {
    return this.client.query(text, params);
  }

  quote(identifier: string) {
    return quote(identifier);
  }

  qualified(ref: TableRef) {
    return `${ref.schema ? quote(ref.schema) + "." : ""}${quote(ref.table)}`;
  }

  placeholder(i: number) {
    return `$${i}`;
  }

  async begin() {
    await this.q("BEGIN");
  }

  async commit() {
    await this.q("COMMIT");
  }

  async rollback() {
    await this.q("ROLLBACK").catch(() => undefined);
  }

  async release() {
    this.client.release();
  }

  getColumns(ref: TableRef) {
    return describePg((t, p) => this.q(t, p), ref);
  }

  async createTable(ref: TableRef, columns: ColumnInfo[]) {
    await this.q(`CREATE TABLE ${this.qualified(ref)} (${columns.map((c) => `${quote(c.name)} ${createTypeFor(c)} NULL`).join(", ")})`);
  }

  private dateExpr(column: ColumnInfo, style?: string | null) {
    const c = quote(column.name);
    if (column.kind !== "text") return c;
    const fmt = style && style !== "101" ? style : "MM/DD/YYYY HH24:MI:SS";
    return `to_timestamp(${c}, '${fmt.replace(/'/g, "''")}')`;
  }

  async countWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, style?: string | null) {
    const e = this.dateExpr(column, style);
    const r = await this.q(`SELECT COUNT(*) AS n FROM ${this.qualified(ref)} WHERE ${e} >= $1 AND ${e} < $2`, [start, end]);
    return Number(r.rows[0].n);
  }

  async deleteWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, style?: string | null) {
    const e = this.dateExpr(column, style);
    const r = await this.q(`DELETE FROM ${this.qualified(ref)} WHERE ${e} >= $1 AND ${e} < $2`, [start, end]);
    return r.rowCount || 0;
  }

  async countAll(ref: TableRef) {
    const r = await this.q(`SELECT COUNT(*) AS n FROM ${this.qualified(ref)}`);
    return Number(r.rows[0].n);
  }

  async deleteAll(ref: TableRef) {
    const r = await this.q(`DELETE FROM ${this.qualified(ref)}`);
    return r.rowCount || 0;
  }

  async deleteByKeys(ref: TableRef, keys: ColumnInfo[], rows: Row[]) {
    if (!rows.length) return 0;
    const per = Math.max(1, Math.floor(30000 / keys.length));
    let total = 0;
    for (let i = 0; i < rows.length; i += per) {
      const chunk = rows.slice(i, i + per);
      const params: any[] = [];
      const tuples = chunk.map((row) => "(" + keys.map((k) => `$${params.push(row[k.name])}`).join(", ") + ")");
      const r = await this.q(
        `DELETE FROM ${this.qualified(ref)} WHERE (${keys.map((k) => quote(k.name)).join(", ")}) IN (${tuples.join(", ")})`,
        params,
      );
      total += r.rowCount || 0;
    }
    return total;
  }

  async insertBatch(ref: TableRef, columns: ColumnInfo[], rows: any[][]) {
    if (!rows.length) return 0;
    const per = Math.max(1, Math.min(1000, Math.floor(30000 / Math.max(1, columns.length))));
    const colSql = columns.map((c) => quote(c.name)).join(", ");
    let total = 0;
    for (let i = 0; i < rows.length; i += per) {
      const chunk = rows.slice(i, i + per);
      const params: any[] = [];
      const values = chunk.map((row) => "(" + row.map((v) => `$${params.push(v)}`).join(", ") + ")");
      const r = await this.q(`INSERT INTO ${this.qualified(ref)} (${colSql}) VALUES ${values.join(", ")}`, params);
      total += r.rowCount || 0;
    }
    return total;
  }

  async exec(text: string, params: any[] = []) {
    const r = await this.q(text, params);
    return { rowsAffected: r.rowCount || 0, rows: r.rows || [] };
  }

  async callProcedure(name: string, params: { name?: string; value: any }[]) {
    if (!/^[\w."]+$/.test(name)) throw new Error(`Invalid procedure name: ${name}`);
    const r = await this.q(`CALL ${name}(${params.map((_, i) => `$${i + 1}`).join(", ")})`, params.map((p) => p.value));
    return r.rowCount || 0;
  }
}
