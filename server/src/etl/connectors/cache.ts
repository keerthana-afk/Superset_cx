import { ColumnInfo, ConnectionConfig, Connector, ExtractRequest, ExtractResult, ObjectInfo, Row, TestResult } from "../types";
import { assertReadOnlySql, renderSql } from "../engine/template";
import { kindOf } from "./sql-common";
import { formatDate, isValidDate, parseDate } from "../util/dates";
import { etlConfig } from "../config";
import { splitObjectName } from "./mssql";

/*
 InterSystems Cache (AACC CCMS_STAT) through the local Java JDBC bridge
 (server/etl-bridge/cache/CacheBridge.java). Node sends the decrypted credentials with
 each request; the bridge keeps nothing and only listens on 127.0.0.1.
*/
export class CacheConnector implements Connector {
  readonly type = "cache" as const;

  constructor(private cfg: ConnectionConfig) {}

  private bridgeUrl() {
    return String(this.cfg.options?.bridgeUrl || etlConfig.cacheBridge.url).replace(/\/+$/, "");
  }

  private jdbcUrl() {
    const o = this.cfg.options || {};
    if (o.jdbcUrl) return String(o.jdbcUrl);
    return `jdbc:Cache://${this.cfg.host || "localhost"}:${this.cfg.port || 1972}/${this.cfg.database || "CCMS_STAT"}`;
  }

  private auth() {
    return { url: this.jdbcUrl(), user: this.cfg.username || "", password: this.cfg.password || "" };
  }

  private async post(path: string, body: any) {
    let res: Response;
    try {
      res = await fetch(`${this.bridgeUrl()}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Bridge-Token": etlConfig.cacheBridge.token },
        body: JSON.stringify(body),
      });
    } catch (e: any) {
      throw new Error(
        `Cache JDBC bridge is not reachable at ${this.bridgeUrl()} (${e?.cause?.code || e.message}). Start it or set ETL_CACHE_BRIDGE_AUTOSTART=true.`,
      );
    }
    return res;
  }

  private async json(path: string, body: any) {
    const res = await this.post(path, { ...this.auth(), ...body });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error || `Bridge error ${res.status}`);
    return data;
  }

  async test(): Promise<TestResult> {
    const d = await this.json("/test", {});
    return { ok: true, message: `Connected to ${d.catalog || this.cfg.database || "Cache"}`, version: d.version || null };
  }

  async listObjects(): Promise<ObjectInfo[]> {
    const d = await this.json("/tables", { schema: this.cfg.options?.schema || null });
    return (d.tables || []).map((t: any) => ({
      schema: t.schema,
      name: t.name,
      kind: /VIEW/i.test(t.type) ? "view" : "table",
    }));
  }

  async describe(object: string): Promise<ColumnInfo[]> {
    const ref = splitObjectName(object);
    const d = await this.json("/columns", { schema: ref.schema, table: ref.table });
    return (d.columns || []).map((c: any) => ({
      name: c.name,
      dataType: String(c.typeName || "").toLowerCase(),
      size: c.size ?? null,
      nullable: c.nullable !== false,
      kind: kindOf(String(c.typeName || "")),
    }));
  }

  async extract(req: ExtractRequest): Promise<ExtractResult> {
    let sql: string;
    let params: any[] = [];
    if (req.query && req.query.trim()) {
      const r = renderSql(req.query.trim().replace(/;\s*$/, ""), req.vars, () => "?");
      assertReadOnlySql(r.text);
      sql = r.text;
      params = r.params;
    } else if (req.object) {
      const ref = splitObjectName(req.object);
      sql = `SELECT ${req.limit ? `TOP ${Number(req.limit)} ` : ""}* FROM ${ref.schema ? ref.schema + "." : ""}${ref.table}`;
    } else throw new Error("A query or a table is required");

    const wire = params.map((v) => {
      if (v === null || v === undefined) return { t: "null" };
      if (isValidDate(v)) return { t: "ts", v: formatDate(v, "yyyy-MM-dd HH:mm:ss.SSS") };
      if (typeof v === "number") return { t: "n", v };
      return { t: "s", v: String(v) };
    });
    const res = await this.post("/query", {
      ...this.auth(),
      sql,
      params: wire,
      fetchSize: Math.max(100, req.batchSize),
      maxRows: req.limit || 0,
    });
    if (!res.ok || !res.body) {
      const data: any = await res.json().catch(() => ({}));
      throw new Error(data.error || `Bridge error ${res.status}`);
    }
    let columns: ColumnInfo[] = [];
    let dateIdx: number[] = [];
    const body = res.body as any;
    const batchSize = req.batchSize;

    async function* gen() {
      const decoder = new TextDecoder("utf-8");
      let buf = "";
      let batch: Row[] = [];
      const handle = (line: string): Row | null => {
        if (!line) return null;
        const msg = JSON.parse(line);
        if (Array.isArray(msg)) {
          const row: Row = {};
          columns.forEach((c, i) => (row[c.name] = msg[i]));
          for (const i of dateIdx) row[columns[i].name] = parseDate(msg[i]);
          return row;
        }
        if (msg.columns) {
          columns = msg.columns.map((c: any) => ({ name: c.name, dataType: String(c.typeName || "").toLowerCase(), kind: kindOf(String(c.typeName || "")) }));
          dateIdx = columns.map((c, i) => (c.kind === "datetime" || c.kind === "date" ? i : -1)).filter((i) => i >= 0);
          return null;
        }
        if (msg.error) throw new Error(`Cache: ${msg.error}`);
        return null;
      };
      try {
        for await (const chunk of body) {
          buf += decoder.decode(chunk, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            const row = handle(line);
            if (row) {
              batch.push(row);
              if (batch.length >= batchSize) {
                yield batch;
                batch = [];
              }
            }
          }
        }
        const last = handle(buf.trim());
        if (last) batch.push(last);
        if (batch.length) yield batch;
      } finally {
        try {
          await body.cancel?.();
        } catch {
          /* ignore */
        }
      }
    }
    return { columns: () => columns, batches: gen() };
  }

  async close() {}
}

export const cacheBridgeHealth = async (): Promise<{ ok: boolean; message: string }> => {
  try {
    const res = await fetch(`${etlConfig.cacheBridge.url.replace(/\/+$/, "")}/health`, {
      headers: { "X-Bridge-Token": etlConfig.cacheBridge.token },
      signal: AbortSignal.timeout(3000),
    });
    const d: any = await res.json().catch(() => ({}));
    return { ok: res.ok && d.ok === true, message: d.driver ? `Driver ${d.driver}` : res.ok ? "Running" : `HTTP ${res.status}` };
  } catch (e: any) {
    return { ok: false, message: "Not running" };
  }
};
