import sql from "mssql";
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
import { assertIdentifier, BatchQueue, kindOf } from "./sql-common";
import { isValidDate } from "../util/dates";

const quote = (s: string) => `[${assertIdentifier(s).replace(/]/g, "]]")}]`;

export const splitObjectName = (object: string): TableRef => {
  const parts = String(object || "")
    .split(".")
    .map((p) => p.replace(/^\[|\]$/g, "").replace(/^"|"$/g, "").trim())
    .filter(Boolean);
  if (parts.length >= 2) return { schema: parts[parts.length - 2], table: parts[parts.length - 1] };
  return { schema: null, table: parts[0] || "" };
};

const typeFor = (col: ColumnInfo): any => {
  const t = (col.dataType || "").toLowerCase();
  const size = col.size === null || col.size === undefined || col.size < 0 ? sql.MAX : col.size;
  switch (t) {
    case "int":
      return sql.Int;
    case "bigint":
      return sql.BigInt;
    case "smallint":
      return sql.SmallInt;
    case "tinyint":
      return sql.TinyInt;
    case "bit":
      return sql.Bit;
    case "decimal":
    case "numeric":
      return sql.Decimal(col.precision || 18, col.scale ?? 0);
    case "money":
      return sql.Money;
    case "smallmoney":
      return sql.SmallMoney;
    case "float":
      return sql.Float;
    case "real":
      return sql.Real;
    case "datetime":
      return sql.DateTime;
    case "datetime2":
      return sql.DateTime2(col.scale ?? 7);
    case "smalldatetime":
      return sql.SmallDateTime;
    case "date":
      return sql.Date;
    case "datetimeoffset":
      return sql.DateTimeOffset(col.scale ?? 7);
    case "char":
    case "varchar":
      return sql.VarChar(size);
    case "text":
      return sql.VarChar(sql.MAX);
    case "nchar":
    case "nvarchar":
      return sql.NVarChar(size);
    case "uniqueidentifier":
      return sql.UniqueIdentifier;
    case "binary":
    case "varbinary":
    case "image":
      return sql.VarBinary(sql.MAX);
    default:
      // ntext, xml, time, sql_variant ... sent as text and converted by SQL Server
      return sql.NVarChar(sql.MAX);
  }
};

const paramType = (v: any): any => {
  if (v === null || v === undefined) return sql.NVarChar(sql.MAX);
  if (isValidDate(v)) return sql.DateTime2(3);
  if (typeof v === "number") return Number.isInteger(v) && Math.abs(v) < 2147483648 ? sql.Int : sql.Float;
  if (typeof v === "boolean") return sql.Bit;
  return sql.NVarChar(sql.MAX);
};

const createTypeFor = (c: ColumnInfo): string => {
  if (c.dataType === "uniqueidentifier") return "UNIQUEIDENTIFIER";
  if (c.dataType === "datetime2") return "DATETIME2(3)";
  if (c.dataType === "datetimeoffset") return "DATETIMEOFFSET(3)";
  if (c.dataType === "smallint") return "SMALLINT";
  switch (c.kind) {
    case "integer":
      return "INT";
    case "bigint":
      return "BIGINT";
    case "decimal":
      return `DECIMAL(${c.precision || 18},${c.scale ?? 2})`;
    case "float":
      return "FLOAT";
    case "boolean":
      return "BIT";
    case "datetime":
      return "DATETIME";
    case "date":
      return "DATE";
    case "time":
      return "TIME";
    case "binary":
      return "VARBINARY(MAX)";
    case "text":
      return c.size && c.size > 0 && c.size <= 4000 ? `NVARCHAR(${c.size})` : "NVARCHAR(MAX)";
    default:
      return "NVARCHAR(MAX)";
  }
};

export class MssqlConnector implements Connector {
  readonly type = "mssql" as const;
  private pool: sql.ConnectionPool | null = null;

  constructor(private cfg: ConnectionConfig) {}

  async getPool(): Promise<sql.ConnectionPool> {
    if (this.pool) return this.pool;
    const o = this.cfg.options || {};
    const pool = new sql.ConnectionPool({
      server: String(this.cfg.host || "localhost"),
      port: this.cfg.port ? Number(this.cfg.port) : o.instanceName ? undefined : 1433,
      database: this.cfg.database || undefined,
      user: this.cfg.username || undefined,
      password: this.cfg.password || undefined,
      connectionTimeout: Number(o.connectionTimeoutMs) || 15000,
      requestTimeout: Number(o.requestTimeoutMs) || 30 * 60 * 1000,
      pool: { max: 4, min: 0, idleTimeoutMillis: 30000 },
      options: {
        encrypt: o.encrypt === true,
        trustServerCertificate: o.trustServerCertificate !== false,
        instanceName: o.instanceName || undefined,
        useUTC: false,
        enableArithAbort: true,
      },
    } as any);
    pool.on("error", () => undefined);
    await pool.connect();
    this.pool = pool;
    return pool;
  }

  async test(): Promise<TestResult> {
    const pool = await this.getPool();
    const r = await pool.request().query("SELECT @@VERSION AS v, DB_NAME() AS db");
    const v = String(r.recordset?.[0]?.v || "").split("\n")[0];
    return { ok: true, message: `Connected to ${r.recordset?.[0]?.db || "server"}`, version: v };
  }

  async listObjects(): Promise<ObjectInfo[]> {
    const pool = await this.getPool();
    const r = await pool
      .request()
      .query(
        "SELECT TABLE_SCHEMA AS s, TABLE_NAME AS n, TABLE_TYPE AS t FROM INFORMATION_SCHEMA.TABLES ORDER BY TABLE_SCHEMA, TABLE_NAME",
      );
    return r.recordset.map((x: any) => ({
      schema: x.s,
      name: x.n,
      kind: String(x.t).toUpperCase().includes("VIEW") ? "view" : "table",
    }));
  }

  async describe(object: string): Promise<ColumnInfo[]> {
    const pool = await this.getPool();
    return describeMssql(pool.request(), splitObjectName(object));
  }

  async now(): Promise<Date> {
    const pool = await this.getPool();
    const r = await pool.request().query("SELECT GETDATE() AS now");
    return r.recordset[0].now;
  }

  async extract(req: ExtractRequest): Promise<ExtractResult> {
    const pool = await this.getPool();
    let text: string;
    let params: any[] = [];
    if (req.query && req.query.trim()) {
      const r = renderSql(req.query.trim().replace(/;\s*$/, ""), req.vars, (i) => `@p${i}`);
      assertReadOnlySql(r.text);
      text = r.text;
      params = r.params;
    } else if (req.object) {
      const ref = splitObjectName(req.object);
      text = `SELECT ${req.limit ? `TOP (${Number(req.limit)}) ` : ""}* FROM ${ref.schema ? quote(ref.schema) + "." : ""}${quote(ref.table)}`;
    } else {
      throw new Error("A query or a table is required");
    }

    const request = pool.request();
    (request as any).stream = true;
    params.forEach((v, i) => request.input(`p${i + 1}`, paramType(v), v));

    let columns: ColumnInfo[] = [];
    let seen = 0;
    let cancelled = false;
    const queue = new BatchQueue(req.batchSize, (paused) => (paused ? request.pause() : request.resume()));

    request.on("recordset", (cols: any) => {
      if (columns.length) return; // only the first result set
      columns = Object.values(cols).map((c: any) => {
        const dt = String(c.type?.declaration || c.type?.name || "nvarchar").toLowerCase();
        return { name: c.name, dataType: dt, size: c.length ?? null, precision: c.precision ?? null, scale: c.scale ?? null, nullable: c.nullable, kind: kindOf(dt) } as ColumnInfo;
      });
    });
    request.on("row", (row: Row) => {
      if (cancelled) return;
      queue.push(row);
      seen++;
      if (req.limit && seen >= req.limit) {
        cancelled = true;
        request.cancel();
        queue.end();
      }
    });
    request.on("error", (err: any) => {
      if (cancelled && /cancel/i.test(String(err?.message || err?.code))) return;
      queue.fail(err);
    });
    request.on("done", () => queue.end());
    request.query(text);

    async function* gen() {
      try {
        yield* queue.iterate();
      } finally {
        if (!cancelled) {
          cancelled = true;
          try {
            request.cancel();
          } catch {
            /* ignore */
          }
        }
      }
    }
    return { columns: () => columns, batches: gen() };
  }

  async openLoader(): Promise<Loader> {
    const pool = await this.getPool();
    return new MssqlLoader(pool);
  }

  async close() {
    if (this.pool) {
      const p = this.pool;
      this.pool = null;
      await p.close().catch(() => undefined);
    }
  }
}

const describeMssql = async (request: sql.Request, ref: TableRef): Promise<ColumnInfo[]> => {
  request.input("t", sql.NVarChar(256), ref.table);
  request.input("s", sql.NVarChar(256), ref.schema || null);
  const r = await request.query(`
    SELECT c.COLUMN_NAME AS name, c.DATA_TYPE AS dt, c.CHARACTER_MAXIMUM_LENGTH AS len,
           c.NUMERIC_PRECISION AS prec, COALESCE(c.NUMERIC_SCALE, c.DATETIME_PRECISION) AS scale,
           c.IS_NULLABLE AS nullable,
           sc.is_identity AS ident, sc.is_computed AS computed,
           sc.generated_always_type AS generated, sc.default_object_id AS default_id
    FROM INFORMATION_SCHEMA.COLUMNS c
    LEFT JOIN sys.columns sc ON sc.object_id = OBJECT_ID(QUOTENAME(c.TABLE_SCHEMA) + '.' + QUOTENAME(c.TABLE_NAME))
                            AND sc.name = c.COLUMN_NAME
    WHERE c.TABLE_NAME = @t AND c.TABLE_SCHEMA = COALESCE(@s, SCHEMA_NAME())
    ORDER BY c.ORDINAL_POSITION`);
  return r.recordset.map((x: any) => ({
    name: x.name,
    dataType: String(x.dt).toLowerCase(),
    size: x.len === null ? null : Number(x.len),
    precision: x.prec === null ? null : Number(x.prec),
    scale: x.scale === null ? null : Number(x.scale),
    nullable: x.nullable === "YES",
    identity: Boolean(x.ident),
    generated: Boolean(x.computed) || Number(x.generated) > 0 || ["timestamp", "rowversion"].includes(x.dt),
    hasDefault: Number(x.default_id) > 0,
    kind: kindOf(String(x.dt)),
  }));
};

export class MssqlLoader implements Loader {
  readonly dialect = "mssql" as const;
  private tx: sql.Transaction | null = null;

  constructor(private pool: sql.ConnectionPool) {}

  private req(): sql.Request {
    return this.tx ? new sql.Request(this.tx) : this.pool.request();
  }

  quote(identifier: string) {
    return quote(identifier);
  }

  private bind(request: sql.Request, name: string, column: ColumnInfo, value: any) {
    // Tedious converts decimal parameters through JavaScript Number. SQL Server
    // can convert a bound decimal string directly at full column precision.
    request.input(name, column.kind === "decimal" && typeof value === "string" ? sql.NVarChar(sql.MAX) : typeFor(column), value);
  }

  qualified(ref: TableRef) {
    return `${ref.schema ? quote(ref.schema) + "." : ""}${quote(ref.table)}`;
  }

  placeholder(i: number) {
    return `@p${i}`;
  }

  async begin() {
    this.tx = new sql.Transaction(this.pool);
    await this.tx.begin();
  }

  async commit() {
    if (this.tx) await this.tx.commit();
    this.tx = null;
  }

  async rollback() {
    if (this.tx) {
      try {
        await this.tx.rollback();
      } catch {
        /* already aborted by the server */
      }
    }
    this.tx = null;
  }

  async release() {
    /* pool is closed by the connector */
  }

  getColumns(ref: TableRef) {
    return describeMssql(this.req(), ref);
  }

  async createTable(ref: TableRef, columns: ColumnInfo[]) {
    const cols = columns.map((c) => `${quote(c.name)} ${createTypeFor(c)} NULL`).join(", ");
    await this.req().query(`CREATE TABLE ${this.qualified(ref)} (${cols})`);
  }

  private dateExpr(column: ColumnInfo, style?: string | null) {
    const c = quote(column.name);
    if (column.kind === "text") return `TRY_CONVERT(datetime2, ${c}, ${Number(style) || 101})`;
    return c;
  }

  async countWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, style?: string | null) {
    const r = this.req();
    r.input("s", sql.DateTime2(3), start);
    r.input("e", sql.DateTime2(3), end);
    const e = this.dateExpr(column, style);
    const res = await r.query(`SELECT COUNT_BIG(*) AS n FROM ${this.qualified(ref)} WHERE ${e} >= @s AND ${e} < @e`);
    return Number(res.recordset[0].n);
  }

  async deleteWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, style?: string | null) {
    const r = this.req();
    r.input("s", sql.DateTime2(3), start);
    r.input("e", sql.DateTime2(3), end);
    const e = this.dateExpr(column, style);
    const res = await r.query(`DELETE FROM ${this.qualified(ref)} WHERE ${e} >= @s AND ${e} < @e`);
    return res.rowsAffected.reduce((a, b) => a + b, 0);
  }

  async countAll(ref: TableRef) {
    const res = await this.req().query(`SELECT COUNT_BIG(*) AS n FROM ${this.qualified(ref)}`);
    return Number(res.recordset[0].n);
  }

  async deleteAll(ref: TableRef) {
    const res = await this.req().query(`DELETE FROM ${this.qualified(ref)}`);
    return res.rowsAffected.reduce((a, b) => a + b, 0);
  }

  async deleteByKeys(ref: TableRef, keys: ColumnInfo[], rows: Row[]) {
    if (!rows.length) return 0;
    const per = Math.max(1, Math.min(500, Math.floor(2000 / keys.length)));
    let total = 0;
    for (let i = 0; i < rows.length; i += per) {
      const chunk = rows.slice(i, i + per);
      const r = this.req();
      let where: string;
      if (keys.length === 1) {
        const k = keys[0];
        chunk.forEach((row, j) => this.bind(r, `k${j}`, k, row[k.name]));
        where = `${quote(k.name)} IN (${chunk.map((_, j) => `@k${j}`).join(", ")})`;
      } else {
        const parts: string[] = [];
        chunk.forEach((row, j) => {
          parts.push(
            "(" +
              keys
                .map((k, x) => {
                  this.bind(r, `k${j}_${x}`, k, row[k.name]);
                  return `${quote(k.name)} = @k${j}_${x}`;
                })
                .join(" AND ") +
              ")",
          );
        });
        where = parts.join(" OR ");
      }
      const res = await r.query(`DELETE FROM ${this.qualified(ref)} WHERE ${where}`);
      total += res.rowsAffected.reduce((a, b) => a + b, 0);
    }
    return total;
  }

  async insertBatch(ref: TableRef, columns: ColumnInfo[], rows: any[][]) {
    if (!rows.length) return 0;
    const per = Math.max(1, Math.min(1000, Math.floor(2000 / Math.max(1, columns.length))));
    const colSql = columns.map((c) => quote(c.name)).join(", ");
    let total = 0;
    for (let i = 0; i < rows.length; i += per) {
      const chunk = rows.slice(i, i + per);
      const r = this.req();
      const values = chunk.map((row, j) => {
        return (
          "(" +
          columns
            .map((c, x) => {
              this.bind(r, `v${j}_${x}`, c, row[x]);
              return `@v${j}_${x}`;
            })
            .join(", ") +
          ")"
        );
      });
      const res = await r.query(`INSERT INTO ${this.qualified(ref)} (${colSql}) VALUES ${values.join(", ")}`);
      total += res.rowsAffected.reduce((a, b) => a + b, 0);
    }
    return total;
  }

  async exec(text: string, params: any[] = []) {
    const r = this.req();
    params.forEach((v, i) => r.input(`p${i + 1}`, paramType(v), v));
    const res = await r.query(text);
    return { rowsAffected: res.rowsAffected.reduce((a, b) => a + b, 0), rows: (res.recordset || []) as Row[] };
  }

  async callProcedure(name: string, params: { name?: string; value: any }[]) {
    if (!/^[\w.\[\]]+$/.test(name)) throw new Error(`Invalid procedure name: ${name}`);
    const r = this.req();
    const named = params.length > 0 && params.every((p) => p.name);
    if (named) {
      params.forEach((p) => r.input(String(p.name).replace(/^@/, ""), paramType(p.value), p.value));
      const res = await r.execute(name);
      return res.rowsAffected.reduce((a, b) => a + b, 0);
    }
    params.forEach((p, i) => r.input(`p${i + 1}`, paramType(p.value), p.value));
    const res = await r.query(`EXEC ${name} ${params.map((_, i) => `@p${i + 1}`).join(", ")}`);
    return res.rowsAffected.reduce((a, b) => a + b, 0);
  }
}
