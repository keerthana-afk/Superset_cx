import { BSON, MongoClient } from "mongodb";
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
import { renderJson } from "../engine/template";
import { flattenDoc, inferColumns } from "./doc-common";

/*
 Query format (Extended JSON, placeholders allowed):
 {
   "collection": "interactions",
   "filter": { "start_time": { "$gte": "{{window_start}}", "$lt": "{{window_end}}" } },
   "projection": { "_id": 0 },
   "sort": { "start_time": 1 }
 }
 or { "collection": "x", "pipeline": [ ... ] }
*/
export class MongoConnector implements Connector {
  readonly type = "mongodb" as const;
  private client: MongoClient | null = null;

  constructor(private cfg: ConnectionConfig) {}

  private uri() {
    const o = this.cfg.options || {};
    if (o.uri) return String(o.uri);
    const cred = this.cfg.username
      ? `${encodeURIComponent(this.cfg.username)}:${encodeURIComponent(this.cfg.password || "")}@`
      : "";
    const params = new URLSearchParams();
    if (o.authSource) params.set("authSource", String(o.authSource));
    if (o.replicaSet) params.set("replicaSet", String(o.replicaSet));
    if (o.tls) params.set("tls", "true");
    const qs = params.toString();
    return `mongodb://${cred}${this.cfg.host || "localhost"}:${this.cfg.port || 27017}/${this.cfg.database || ""}${qs ? "?" + qs : ""}`;
  }

  async getDb() {
    if (!this.client) {
      const o = this.cfg.options || {};
      const client = new MongoClient(this.uri(), {
        serverSelectionTimeoutMS: Number(o.connectionTimeoutMs) || 15000,
        auth: o.uri && this.cfg.username ? { username: this.cfg.username, password: this.cfg.password || "" } : undefined,
        tlsAllowInvalidCertificates: o.tlsAllowInvalidCertificates === true,
      });
      await client.connect();
      this.client = client;
    }
    return this.client.db(this.cfg.database || undefined);
  }

  async test(): Promise<TestResult> {
    const db = await this.getDb();
    await db.command({ ping: 1 });
    const info = await db.admin().command({ buildInfo: 1 }).catch(() => ({ version: "" }) as any);
    return { ok: true, message: `Connected to ${db.databaseName}`, version: info.version ? `MongoDB ${info.version}` : null };
  }

  async listObjects(): Promise<ObjectInfo[]> {
    const db = await this.getDb();
    const cols = await db.listCollections({}, { nameOnly: true }).toArray();
    return cols
      .filter((c) => !c.name.startsWith("system."))
      .map((c) => ({ name: c.name, kind: "collection" as const }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async describe(object: string): Promise<ColumnInfo[]> {
    const db = await this.getDb();
    const docs = await db.collection(object).find({}).limit(50).toArray();
    return inferColumns(docs.map((d) => flattenDoc(d)));
  }

  async now(): Promise<Date> {
    const db = await this.getDb();
    const hello: any = await db.command({ hello: 1 }).catch(() => ({}));
    return hello.localTime instanceof Date ? hello.localTime : new Date();
  }

  parseQuery(req: ExtractRequest) {
    if (req.query && req.query.trim()) {
      const text = renderJson(req.query, req.vars, "ejson");
      let q: any;
      try {
        q = BSON.EJSON.parse(text, { relaxed: true });
      } catch (e: any) {
        throw new Error(`MongoDB query is not valid JSON: ${e.message}`);
      }
      if (!q.collection && req.object) q.collection = req.object;
      if (!q.collection) throw new Error('MongoDB query needs a "collection"');
      return q;
    }
    if (req.object) return { collection: req.object, filter: {} };
    throw new Error("A query or a collection is required");
  }

  async extract(req: ExtractRequest): Promise<ExtractResult> {
    const db = await this.getDb();
    const q = this.parseQuery(req);
    const coll = db.collection(q.collection);
    const limit = req.limit || q.limit || 0;
    const cursor = Array.isArray(q.pipeline)
      ? coll.aggregate(limit ? [...q.pipeline, { $limit: limit }] : q.pipeline, { allowDiskUse: true, batchSize: req.batchSize })
      : coll.find(q.filter || {}, {
          projection: q.projection,
          sort: q.sort,
          limit: limit || undefined,
          batchSize: req.batchSize,
        });
    const sample: Row[] = [];
    let columns: ColumnInfo[] = [];

    async function* gen() {
      try {
        let batch: Row[] = [];
        for await (const doc of cursor as any) {
          const row = flattenDoc(doc);
          if (sample.length < 50) {
            sample.push(row);
            columns = inferColumns(sample);
          }
          batch.push(row);
          if (batch.length >= req.batchSize) {
            yield batch;
            batch = [];
          }
        }
        if (batch.length) yield batch;
      } finally {
        await cursor.close().catch(() => undefined);
      }
    }
    return { columns: () => columns, batches: gen() };
  }

  async openLoader(): Promise<Loader> {
    return new MongoLoader(await this.getDb());
  }

  async close() {
    if (this.client) {
      const c = this.client;
      this.client = null;
      await c.close().catch(() => undefined);
    }
  }
}

// MongoDB target: no multi-document transaction unless the server is a replica set, so
// writes are applied directly (documented limitation).
export class MongoLoader implements Loader {
  readonly dialect = "mongodb" as const;
  constructor(private db: any) {}

  quote(s: string) {
    return s;
  }
  qualified(ref: TableRef) {
    return ref.table;
  }
  placeholder(i: number) {
    return `$${i}`;
  }
  async begin() {}
  async commit() {}
  async rollback() {}
  async release() {}

  async getColumns(ref: TableRef) {
    const docs = await this.db.collection(ref.table).find({}).limit(50).toArray();
    return inferColumns(docs.map((d: any) => flattenDoc(d))).filter((c) => c.name !== "_id");
  }

  async createTable(ref: TableRef) {
    const exists = await this.db.listCollections({ name: ref.table }).hasNext();
    if (!exists) await this.db.createCollection(ref.table);
  }

  async countWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date) {
    return this.db.collection(ref.table).countDocuments({ [column.name]: { $gte: start, $lt: end } });
  }

  async deleteWindow(ref: TableRef, column: ColumnInfo, start: Date, end: Date) {
    const r = await this.db.collection(ref.table).deleteMany({ [column.name]: { $gte: start, $lt: end } });
    return r.deletedCount || 0;
  }

  async countAll(ref: TableRef) {
    return this.db.collection(ref.table).countDocuments({});
  }

  async deleteAll(ref: TableRef) {
    const r = await this.db.collection(ref.table).deleteMany({});
    return r.deletedCount || 0;
  }

  async deleteByKeys(ref: TableRef, keys: ColumnInfo[], rows: Row[]) {
    if (!rows.length) return 0;
    const r = await this.db
      .collection(ref.table)
      .deleteMany({ $or: rows.map((row) => Object.fromEntries(keys.map((k) => [k.name, row[k.name]]))) });
    return r.deletedCount || 0;
  }

  async insertBatch(ref: TableRef, columns: ColumnInfo[], rows: any[][]) {
    if (!rows.length) return 0;
    const docs = rows.map((row) => {
      const doc: Row = {};
      columns.forEach((c, i) => (doc[c.name] = row[i]));
      return doc;
    });
    const r = await this.db.collection(ref.table).insertMany(docs, { ordered: true });
    return r.insertedCount || 0;
  }

  async exec(): Promise<{ rowsAffected: number; rows: Row[] }> {
    throw new Error("SQL statements are not supported on a MongoDB target");
  }

  async callProcedure(): Promise<number> {
    throw new Error("Stored procedures are not supported on a MongoDB target");
  }
}
