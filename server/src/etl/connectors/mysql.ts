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
import { splitObjectName } from "./mssql";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const mysql = require("mysql2");

const quote = (s: string) => "`" + assertIdentifier(s).replace(/`/g, "``") + "`";

const TYPE_NAMES: Record<number, string> = {
  0: "decimal",
  1: "tinyint",
  2: "smallint",
  3: "int",
  4: "float",
  5: "double",
  7: "timestamp",
  8: "bigint",
  9: "mediumint",
  10: "date",
  11: "time",
  12: "datetime",
  13: "year",
  15: "varchar",
  16: "bit",
  245: "json",
  246: "decimal",
  252: "text",
  253: "varchar",
  254: "char",
};

const createTypeFor = (c: ColumnInfo): string => {
  switch (c.kind) {
    case "integer":
      return "INT";
    case "bigint":
      return "BIGINT";
    case "decimal":
      return `DECIMAL(${c.precision || 18},${c.scale ?? 2})`;
    case "float":
      return "DOUBLE";
    case "boolean":
      return "TINYINT(1)";
    case "datetime":
      return "DATETIME(3)";
    case "date":
      return "DATE";
    case "time":
      return "TIME";
    case "binary":
      return "LONGBLOB";
    case "json":
      return "JSON";
    default:
      return c.size && c.size > 0 && c.size <= 1000 ? `VARCHAR(${c.size})` : "LONGTEXT";
  }
};

export class MysqlConnector implements Connector {
  readonly type = "mysql" as const;
  private pool: any = null;

  constructor(private cfg: ConnectionConfig) {}

  getPool() {
    if (this.pool) return this.pool;
    const o = this.cfg.options || {};
    this.pool = mysql.createPool({
      host: this.cfg.host || "localhost",
      port: Number(this.cfg.port) || 3306,
      database: this.cfg.database || undefined,
      user: this.cfg.username || undefined,
      password: this.cfg.password || undefined,
      ssl: o.ssl ? { rejectUnauthorized: o.rejectUnauthorized === true } : undefined,
      connectionLimit: 4,
      connectTimeout: Number(o.connectionTimeoutMs) || 15000,
      timezone: "local",
      supportBigNumbers: true,
      bigNumberStrings: true,
      multipleStatements: false,
    });
    return this.pool;
  }

  private async q(text: string, params: any[] = []) {
    const [rows] = await this.getPool().promise().query(text, params);
    return rows as any;
  }

  async test(): Promise<TestResult> {
    const rows = await this.q("SELECT VERSION() AS v, DATABASE() AS db");
    return { ok: true, message: `Connected to ${rows[0].db || "server"}`, version: `MySQL ${rows[0].v}` };
  }

  async listObjects(): Promise<ObjectInfo[]> {
    const rows = await this.q(
      "SELECT TABLE_SCHEMA AS s, TABLE_NAME AS n, TABLE_TYPE AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME",
    );
    return rows.map((x: any) => ({ schema: x.s, name: x.n, kind: /VIEW/i.test(x.t) ? "view" : "table" }));
  }

  async describe(object: string): Promise<ColumnInfo[]> {
    return describeMysql((t, p) => this.q(t, p), splitObjectName(object));
  }

  async now(): Promise<Date> {
    const rows = await this.q("SELECT NOW(3) AS now");
    return rows[0].now;
  }

  async extract(req: ExtractRequest): Promise<ExtractResult> {
    let text: string;
    let params: any[] = [];
    if (req.query && req.query.trim()) {
      const r = renderSql(req.query.trim().replace(/;\s*$/, ""), req.vars, () => "?");
      assertReadOnlySql(r.text);
      text = r.text;
      params = r.params;
    } else if (req.object) {
      const ref = splitObjectName(req.object);
      text = `SELECT * FROM ${ref.schema ? quote(ref.schema) + "." : ""}${quote(ref.table)}${req.limit ? ` LIMIT ${Number(req.limit)}` : ""}`;
    } else throw new Error("A query or a table is required");

    const conn: any = await new Promise((resolve, reject) =>
      this.getPool().getConnection((err: any, c: any) => (err ? reject(err) : resolve(c))),
    );
    let columns: ColumnInfo[] = [];
    let seen = 0;
    let stopped = false;
    const queue = new BatchQueue(req.batchSize, (paused) => (paused ? conn.pause() : conn.resume()));
    const query = conn.query({ sql: text, values: params });
    query.on("fields", (fields: any[]) => {
      if (columns.length || !fields) return;
      columns = fields.map((f: any) => {
        const dt = TYPE_NAMES[f.columnType ?? f.type] || "varchar";
        return { name: f.name, dataType: dt, kind: kindOf(dt) } as ColumnInfo;
      });
    });
    query.on("result", (row: Row) => {
      if (stopped) return;
      queue.push(row);
      seen++;
      if (req.limit && seen >= req.limit) {
        stopped = true;
        queue.end();
      }
    });
    let finished = false;
    query.on("error", (err: any) => {
      finished = true;
      queue.fail(err);
    });
    query.on("end", () => {
      finished = true;
      queue.end();
    });

    async function* gen() {
      try {
        yield* queue.iterate();
      } finally {
        try {
          if (finished) conn.release();
          else conn.destroy(); // still streaming (stopped early): do not return a busy connection
        } catch {
          /* ignore */
        }
      }
    }
    return { columns: () => columns, batches: gen() };
  }

  async openLoader(): Promise<Loader> {
    const conn = await this.getPool().promise().getConnection();
    return new MysqlLoader(conn);
  }

  async close() {
    if (this.pool) {
      const p = this.pool;
      this.pool = null;
      await new Promise<void>((resolve) => p.end(() => resolve()));
    }
  }
}

const describeMysql = async (q: (t: string, p: any[]) => Promise<any>, ref: TableRef): Promise<ColumnInfo[]> => {
  const rows = await q(
    `SELECT COLUMN_NAME AS name, DATA_TYPE AS dt, CHARACTER_MAXIMUM_LENGTH AS len, NUMERIC_PRECISION AS prec,
            COALESCE(NUMERIC_SCALE, DATETIME_PRECISION) AS scale, IS_NULLABLE AS nullable, EXTRA AS extra
     FROM information_schema.COLUMNS
     WHERE TABLE_NAME = ? AND TABLE_SCHEMA = COALESCE(?, DATABASE())
     ORDER BY ORDINAL_POSITION`,
    [ref.table, ref.schema || null],
  );
  return rows.map((x: any) => ({
    name: x.name,
    dataType: String(x.dt).toLowerCase(),
    size: x.len === null ? null : Number(x.len),
    precision: x.prec === null ? null : Number(x.prec),
    scale: x.scale === null ? null : Number(x.scale),
    nullable: x.nullable === "YES",
    identity: /auto_increment/i.test(String(x.extra || "")),
    kind: String(x.dt).toLowerCase() === "tinyint" && Number(x.prec) === 3 ? kindOf("tinyint") : kindOf(String(x.dt)),
  }));
};

export class MysqlLoader implements Loader {
  readonly dialect = "mysql" as const;
  constructor(private conn: any) {}

  private async q(text: string, params: any[] = []) {
    const [res] = await this.conn.query(text, params);
    return res as any;
  }

  quote(identifier: string) {
    return quote(identifier);
  }

  qualified(ref: TableRef) {
    return `${ref.schema ? quote(ref.schema) + "." : ""}${quote(ref.table)}`;
  }

  placeholder() {
    return "?";
  }

  async begin() {
    await this.conn.beginTransaction();
  }

  async commit() {
    await this.conn.commit();
  }

  async rollback() {
    await this.conn.rollback().catch(() => undefined);
  }

  async release() {
    this.conn.release();
  }

  getColumns(ref: TableRef) {
    return describeMysql((t, p) => this.q(t, p), ref);
  }

  async createTable(ref: TableRef, columns: ColumnInfo[]) {
    await this.q(`CREATE TABLE ${this.qualified(ref)} (${columns.map((c) => `${quote(c.name)} ${createTypeFor(c)} NULL`).join(", ")})`);
  }

  private dateExpr(column: ColumnInfo, style?: string | null) {
    const c = quote(column.name);
    if (column.kind !== "text") return c;
    const fmt = style && style !== "101" ? style : "%m/%d/%Y %H:%i:%s";
    return `STR_TO_DATE(${c}, '${fmt.replace(/'/g, "''")}')`;
  }

  async countWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, style?: string | null) {
    const e = this.dateExpr(column, style);
    const rows = await this.q(`SELECT COUNT(*) AS n FROM ${this.qualified(ref)} WHERE ${e} >= ? AND ${e} < ?`, [start, end]);
    return Number(rows[0].n);
  }

  async deleteWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date, style?: string | null) {
    const e = this.dateExpr(column, style);
    const res = await this.q(`DELETE FROM ${this.qualified(ref)} WHERE ${e} >= ? AND ${e} < ?`, [start, end]);
    return res.affectedRows || 0;
  }

  async countAll(ref: TableRef) {
    const rows = await this.q(`SELECT COUNT(*) AS n FROM ${this.qualified(ref)}`);
    return Number(rows[0].n);
  }

  async deleteAll(ref: TableRef) {
    const res = await this.q(`DELETE FROM ${this.qualified(ref)}`);
    return res.affectedRows || 0;
  }

  async deleteByKeys(ref: TableRef, keys: ColumnInfo[], rows: Row[]) {
    if (!rows.length) return 0;
    const per = Math.max(1, Math.floor(30000 / keys.length));
    let total = 0;
    for (let i = 0; i < rows.length; i += per) {
      const chunk = rows.slice(i, i + per);
      const params: any[] = [];
      const tuples = chunk.map((row) => "(" + keys.map((k) => (params.push(row[k.name]), "?")).join(", ") + ")");
      const res = await this.q(
        `DELETE FROM ${this.qualified(ref)} WHERE (${keys.map((k) => quote(k.name)).join(", ")}) IN (${tuples.join(", ")})`,
        params,
      );
      total += res.affectedRows || 0;
    }
    return total;
  }

  async insertBatch(ref: TableRef, columns: ColumnInfo[], rows: any[][]) {
    if (!rows.length) return 0;
    const per = Math.max(1, Math.min(1000, Math.floor(30000 / Math.max(1, columns.length))));
    let total = 0;
    for (let i = 0; i < rows.length; i += per) {
      const chunk = rows.slice(i, i + per);
      const res = await this.q(
        `INSERT INTO ${this.qualified(ref)} (${columns.map((c) => quote(c.name)).join(", ")}) VALUES ?`,
        [chunk],
      );
      total += res.affectedRows || 0;
    }
    return total;
  }

  async exec(text: string, params: any[] = []) {
    const res = await this.q(text, params);
    if (Array.isArray(res)) return { rowsAffected: 0, rows: res };
    return { rowsAffected: res.affectedRows || 0, rows: [] };
  }

  async callProcedure(name: string, params: { name?: string; value: any }[]) {
    if (!/^[\w.`]+$/.test(name)) throw new Error(`Invalid procedure name: ${name}`);
    const res = await this.q(`CALL ${name}(${params.map(() => "?").join(", ")})`, params.map((p) => p.value));
    return Array.isArray(res) ? 0 : res.affectedRows || 0;
  }
}
