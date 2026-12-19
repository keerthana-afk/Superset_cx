import { Client } from "@opensearch-project/opensearch";
import { ColumnInfo, ConnectionConfig, Connector, ExtractRequest, ExtractResult, ObjectInfo, Row, TestResult } from "../types";
import { renderJson } from "../engine/template";
import { flattenDoc, inferColumns } from "./doc-common";
import { kindOf } from "./sql-common";

/*
 Query format (placeholders allowed; index names can use filters, e.g. monthly indices):
 {
   "index": "{{window_start|fmt:MMM-yyyy|lower}}",
   "query": { "range": { "start_time": { "gte": "{{window_start}}", "lt": "{{window_end}}" } } },
   "_source": ["ucid", "start_time", "contact_reason"]
 }
*/
const OS_KIND: Record<string, string> = {
  date: "datetime",
  long: "bigint",
  integer: "int",
  short: "smallint",
  byte: "tinyint",
  double: "float",
  float: "float",
  half_float: "float",
  scaled_float: "decimal",
  boolean: "bit",
  keyword: "varchar",
  text: "nvarchar",
  ip: "varchar",
};

export class OpenSearchConnector implements Connector {
  readonly type = "opensearch" as const;
  private client: Client | null = null;

  constructor(private cfg: ConnectionConfig) {}

  getClient() {
    if (this.client) return this.client;
    const o = this.cfg.options || {};
    const protocol = o.protocol || "https";
    this.client = new Client({
      node: o.url || `${protocol}://${this.cfg.host || "localhost"}:${this.cfg.port || 9200}`,
      auth: this.cfg.username ? { username: this.cfg.username, password: this.cfg.password || "" } : undefined,
      ssl: { rejectUnauthorized: o.rejectUnauthorized === true },
      requestTimeout: Number(o.requestTimeoutMs) || 120000,
    } as any);
    return this.client;
  }

  async test(): Promise<TestResult> {
    const r: any = await this.getClient().info();
    const b = r.body || r;
    return { ok: true, message: `Connected to cluster ${b.cluster_name || ""}`.trim(), version: b.version?.number ? `OpenSearch ${b.version.number}` : null };
  }

  async listObjects(): Promise<ObjectInfo[]> {
    const r: any = await this.getClient().cat.indices({ format: "json" } as any);
    const rows: any[] = r.body || r;
    return rows
      .filter((x) => !String(x.index).startsWith("."))
      .map((x) => ({ name: x.index, kind: "index" as const, detail: x["docs.count"] ? `${x["docs.count"]} docs` : null }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async describe(object: string): Promise<ColumnInfo[]> {
    const r: any = await this.getClient().indices.getMapping({ index: object } as any);
    const body = r.body || r;
    const cols: ColumnInfo[] = [{ name: "_id", dataType: "varchar", kind: "text" }];
    const walk = (props: any, prefix: string) => {
      for (const key of Object.keys(props || {})) {
        const p = props[key];
        const name = prefix ? `${prefix}.${key}` : key;
        if (p.properties) walk(p.properties, name);
        else {
          const dt = OS_KIND[p.type] || "nvarchar";
          cols.push({ name, dataType: dt, kind: kindOf(dt) });
        }
      }
    };
    for (const idx of Object.keys(body)) walk(body[idx].mappings?.properties, "");
    return cols;
  }

  async extract(req: ExtractRequest): Promise<ExtractResult> {
    let q: any;
    if (req.query && req.query.trim()) {
      try {
        q = JSON.parse(renderJson(req.query, req.vars, "string"));
      } catch (e: any) {
        throw new Error(`OpenSearch query is not valid JSON: ${e.message}`);
      }
    } else q = {};
    const index = q.index || req.object;
    if (!index) throw new Error('OpenSearch query needs an "index"');
    const { index: _i, ignoreMissingIndex, ...rest } = q;
    const body: any = { ...rest };
    if (!body.query) body.query = { match_all: {} };
    const client = this.getClient();
    const limit = req.limit || 0;
    const size = limit ? Math.min(limit, req.batchSize) : req.batchSize;
    const sample: Row[] = [];
    let columns: ColumnInfo[] = [];

    async function* gen() {
      let scrollId: string | null = null;
      let seen = 0;
      try {
        let res: any;
        try {
          res = await client.search({ index, scroll: "2m", size, body } as any);
        } catch (e: any) {
          const type = e?.meta?.body?.error?.type || "";
          if (ignoreMissingIndex && type === "index_not_found_exception") return;
          throw new Error(e?.meta?.body?.error?.reason || e.message);
        }
        while (true) {
          const b = res.body || res;
          scrollId = b._scroll_id || scrollId;
          const hits: any[] = b.hits?.hits || [];
          if (!hits.length) return;
          let rows = hits.map((h) => flattenDoc({ _id: h._id, ...(h._source || {}) }));
          if (limit && seen + rows.length > limit) rows = rows.slice(0, limit - seen);
          if (sample.length < 50) {
            sample.push(...rows.slice(0, 50 - sample.length));
            columns = inferColumns(sample);
          }
          seen += rows.length;
          yield rows;
          if (limit && seen >= limit) return;
          res = await client.scroll({ scroll_id: scrollId, scroll: "2m" } as any);
        }
      } finally {
        if (scrollId) await client.clearScroll({ scroll_id: scrollId } as any).catch(() => undefined);
      }
    }
    return { columns: () => columns, batches: gen() };
  }

  async close() {
    if (this.client) {
      const c = this.client;
      this.client = null;
      await c.close().catch(() => undefined);
    }
  }
}
