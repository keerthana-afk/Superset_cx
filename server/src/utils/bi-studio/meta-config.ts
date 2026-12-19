/**
 * Superset METADATA connection, managed from CX (BI Studio → Metadata Connection).
 *
 * Superset reads its metadata DB / cache settings only at start-up, so:
 *   1. CX stores them in general_settings (type SUPERSET_META; passwords are
 *      never sent back to the browser).
 *   2. "Apply" pushes them to Superset over the normal CX → Superset API
 *      connection (service account, Admin role): POST /api/v1/cx/apply.
 *      Superset stores them and restarts itself.
 *   3. On start Superset uses the pushed settings if they connect, otherwise
 *      the last settings that worked, otherwise superset/.env — so a wrong
 *      value never takes Superset down. GET /api/v1/cx/status reports which.
 * No extra tokens or URLs to configure.
 */
import crypto from "crypto";
import net from "net";
import { GraphQLError } from "graphql";
import mysql from "mysql2/promise";
// "pg" ships without type declarations in this project.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Client: PgClient } = require("pg");
import models from "../../models";
import { ss } from "./superset-api";

export const META_TYPE = "SUPERSET_META";
export const SECRET_MASK = "••••••••";

export type MetaEngine = "postgresql" | "mysql";
export type CacheEngine = "redis" | "none";

export type MetaConfig = {
  metaDb: {
    engine: MetaEngine;
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    sslmode: string; // postgres only: "" | disable | require | verify-ca | verify-full
  };
  cache: {
    engine: CacheEngine;
    host: string;
    port: number;
    password: string;
    dbIndex: number; // first of 4 consecutive Redis DBs used by Superset
  };
};

const FIELDS = {
  META_DB_ENGINE: "META_DB_ENGINE",
  META_DB_HOST: "META_DB_HOST",
  META_DB_PORT: "META_DB_PORT",
  META_DB_NAME: "META_DB_NAME",
  META_DB_USER: "META_DB_USER",
  META_DB_PASSWORD: "META_DB_PASSWORD",
  META_DB_SSLMODE: "META_DB_SSLMODE",
  CACHE_ENGINE: "CACHE_ENGINE",
  REDIS_HOST: "REDIS_HOST",
  REDIS_PORT: "REDIS_PORT",
  REDIS_PASSWORD: "REDIS_PASSWORD",
  REDIS_DB: "REDIS_DB",
  APPLIED_HASH: "APPLIED_HASH",
  APPLIED_AT: "APPLIED_AT",
} as const;

const SSL_MODES = ["", "disable", "require", "verify-ca", "verify-full"];
const DEFAULT_PORT: Record<MetaEngine, number> = { postgresql: 5432, mysql: 3306 };

const bad = (message: string) => new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });

// ── storage ────────────────────────────────────────────────────────────────
async function readRows(): Promise<Record<string, string>> {
  const rows = await models.general_settings.findAll({ where: { type: META_TYPE } });
  const out: Record<string, string> = {};
  for (const r of rows) out[r.field] = r.value ?? "";
  return out;
}

async function writeRows(values: Record<string, string>, userId?: number) {
  for (const [field, value] of Object.entries(values)) {
    const existing = await models.general_settings.findOne({ where: { type: META_TYPE, field } });
    if (existing) await existing.update({ value, updated_by: userId ?? existing.updated_by });
    else await models.general_settings.create({ type: META_TYPE, field, value, created_by: userId, updated_by: userId });
  }
}

const toInt = (v: any, fallback: number) => {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

function fromRows(rows: Record<string, string>): MetaConfig | null {
  if (!rows[FIELDS.META_DB_HOST]) return null;
  const engine = (rows[FIELDS.META_DB_ENGINE] === "mysql" ? "mysql" : "postgresql") as MetaEngine;
  return {
    metaDb: {
      engine,
      host: rows[FIELDS.META_DB_HOST],
      port: toInt(rows[FIELDS.META_DB_PORT], DEFAULT_PORT[engine]),
      database: rows[FIELDS.META_DB_NAME] || "superset_meta",
      username: rows[FIELDS.META_DB_USER] || "",
      password: rows[FIELDS.META_DB_PASSWORD] || "",
      sslmode: engine === "postgresql" ? rows[FIELDS.META_DB_SSLMODE] || "" : "",
    },
    cache: {
      engine: rows[FIELDS.CACHE_ENGINE] === "none" ? "none" : "redis",
      host: rows[FIELDS.REDIS_HOST] || "redis",
      port: toInt(rows[FIELDS.REDIS_PORT], 6379),
      password: rows[FIELDS.REDIS_PASSWORD] || "",
      dbIndex: Math.max(0, parseInt(rows[FIELDS.REDIS_DB] || "1", 10) || 0),
    },
  };
}

export const configHash = (cfg: MetaConfig | null) =>
  cfg ? crypto.createHash("sha256").update(JSON.stringify(cfg)).digest("hex").slice(0, 16) : "";

const mask = (cfg: MetaConfig): MetaConfig => ({
  metaDb: { ...cfg.metaDb, password: cfg.metaDb.password ? SECRET_MASK : "" },
  cache: { ...cfg.cache, password: cfg.cache.password ? SECRET_MASK : "" },
});

/** Merge browser input with the stored config (masked password = keep stored). */
function normalizeInput(input: any, stored: MetaConfig | null): MetaConfig {
  const db = input?.metaDb || {};
  const cache = input?.cache || {};
  const engine: MetaEngine = db.engine === "mysql" ? "mysql" : "postgresql";
  const host = String(db.host || "").trim();
  if (!host) throw bad("Metadata database host is required");
  if (/[\s/@]/.test(host)) throw bad("Host must be a hostname or IP address only");
  const database = String(db.database || "").trim();
  if (!database) throw bad("Database name is required");
  const username = String(db.username || "").trim();
  if (!username) throw bad("Username is required");
  const sslmode = engine === "postgresql" ? String(db.sslmode || "") : "";
  if (!SSL_MODES.includes(sslmode)) throw bad("Invalid SSL mode");

  const cacheEngine: CacheEngine = cache.engine === "none" ? "none" : "redis";
  const redisHost = String(cache.host || "").trim();
  if (cacheEngine === "redis" && !redisHost) throw bad("Redis host is required");
  if (/[\s/@]/.test(redisHost)) throw bad("Redis host must be a hostname or IP address only");

  const keep = (v: any, prev?: string) => (v === SECRET_MASK || v === undefined || v === null ? prev || "" : String(v));

  return {
    metaDb: {
      engine,
      host,
      port: toInt(db.port, DEFAULT_PORT[engine]),
      database,
      username,
      password: keep(db.password, stored?.metaDb.password),
      sslmode,
    },
    cache: {
      engine: cacheEngine,
      host: redisHost || "redis",
      port: toInt(cache.port, 6379),
      password: keep(cache.password, stored?.cache.password),
      dbIndex: Math.min(12, Math.max(0, parseInt(String(cache.dbIndex ?? 1), 10) || 0)),
    },
  };
}

/** What the running Superset reports it is using (null when not configured). */
async function supersetRuntime(): Promise<any | null> {
  try {
    const status = await ss.get("/api/v1/cx/status");
    return { reachable: true, endpoint: true, ...status };
  } catch (err: any) {
    const code = err?.extensions?.code;
    if (code === "BI_NOT_CONFIGURED") return { reachable: false, notConfigured: true, message: err.message };
    if (code === "NOT_FOUND") return { reachable: true, endpoint: false, status: 404 };
    return { reachable: false, message: err?.message || String(err) };
  }
}

/** Shape the running Superset settings like the form (no password). */
function runtimeAsConfig(runtime: any): MetaConfig | null {
  if (!runtime?.endpoint || !runtime.metaDb?.host) return null;
  const engine: MetaEngine = runtime.metaDb.engine === "mysql" ? "mysql" : "postgresql";
  return {
    metaDb: {
      engine,
      host: runtime.metaDb.host,
      port: toInt(runtime.metaDb.port, DEFAULT_PORT[engine]),
      database: runtime.metaDb.database || "",
      username: runtime.metaDb.username || "",
      password: "",
      sslmode: runtime.metaDb.sslmode || "",
    },
    cache: {
      engine: runtime.cache?.engine === "none" ? "none" : "redis",
      host: runtime.cache?.host || "redis",
      port: toInt(runtime.cache?.port, 6379),
      password: "",
      dbIndex: Number(runtime.cache?.dbIndex ?? 1),
    },
  };
}

// ── public API used by the resolver ───────────────────────────────────────
export async function getMetaConfigStatus() {
  const rows = await readRows();
  const cfg = fromRows(rows);
  const hash = configHash(cfg);
  const runtime = await supersetRuntime();
  const appliedHash = runtime?.activeHash || "";
  return {
    configured: !!cfg,
    // Form values: saved settings, or (first visit) what Superset runs with now.
    config: cfg ? mask(cfg) : runtimeAsConfig(runtime),
    hash,
    lastAppliedAt: rows[FIELDS.APPLIED_AT] || null,
    // Applied = the running Superset uses exactly the saved settings.
    applied: !!cfg && appliedHash === hash,
    // Superset was given these settings but could not connect and fell back.
    fellBack: !!cfg && runtime?.desiredHash === hash && appliedHash !== hash,
    runtime,
  };
}

export async function saveMetaConfig(input: any, userId?: number) {
  const stored = fromRows(await readRows());
  const cfg = normalizeInput(input, stored);
  await writeRows(
    {
      [FIELDS.META_DB_ENGINE]: cfg.metaDb.engine,
      [FIELDS.META_DB_HOST]: cfg.metaDb.host,
      [FIELDS.META_DB_PORT]: String(cfg.metaDb.port),
      [FIELDS.META_DB_NAME]: cfg.metaDb.database,
      [FIELDS.META_DB_USER]: cfg.metaDb.username,
      [FIELDS.META_DB_PASSWORD]: cfg.metaDb.password,
      [FIELDS.META_DB_SSLMODE]: cfg.metaDb.sslmode,
      [FIELDS.CACHE_ENGINE]: cfg.cache.engine,
      [FIELDS.REDIS_HOST]: cfg.cache.host,
      [FIELDS.REDIS_PORT]: String(cfg.cache.port),
      [FIELDS.REDIS_PASSWORD]: cfg.cache.password,
      [FIELDS.REDIS_DB]: String(cfg.cache.dbIndex),
    },
    userId,
  );
  return getMetaConfigStatus();
}

/** Connects to the metadata DB and reports whether it already holds a Superset schema. */
export async function testMetaDb(input: any) {
  const stored = fromRows(await readRows());
  const { metaDb } = normalizeInput({ metaDb: input, cache: { engine: "none" } }, stored);
  const started = Date.now();
  try {
    let version = "";
    let schemaVersion: string | null = null;
    let counts: { dashboards?: number; charts?: number } = {};

    if (metaDb.engine === "postgresql") {
      const ssl =
        metaDb.sslmode && metaDb.sslmode !== "disable"
          ? { rejectUnauthorized: metaDb.sslmode.startsWith("verify") }
          : undefined;
      const client = new PgClient({
        host: metaDb.host,
        port: metaDb.port,
        database: metaDb.database,
        user: metaDb.username,
        password: metaDb.password,
        ssl,
        connectionTimeoutMillis: 8000,
      });
      await client.connect();
      try {
        version = (await client.query("select version() as v")).rows[0]?.v || "";
        const has = (await client.query("select to_regclass('public.alembic_version') is not null as has")).rows[0]?.has;
        if (has) {
          schemaVersion = (await client.query("select version_num from alembic_version limit 1")).rows[0]?.version_num || null;
          const c = await client.query(
            "select (select count(*) from dashboards)::int as d, (select count(*) from slices)::int as s",
          ).catch(() => null);
          if (c) counts = { dashboards: c.rows[0].d, charts: c.rows[0].s };
        }
      } finally {
        await client.end().catch(() => undefined);
      }
    } else {
      const conn = await mysql.createConnection({
        host: metaDb.host,
        port: metaDb.port,
        database: metaDb.database,
        user: metaDb.username,
        password: metaDb.password,
        connectTimeout: 8000,
      });
      try {
        const [v]: any = await conn.query("select version() as v");
        version = `MySQL ${v?.[0]?.v || ""}`;
        const [t]: any = await conn.query(
          "select count(*) as c from information_schema.tables where table_schema = database() and table_name = 'alembic_version'",
        );
        if (Number(t?.[0]?.c) > 0) {
          const [a]: any = await conn.query("select version_num from alembic_version limit 1");
          schemaVersion = a?.[0]?.version_num || null;
          const [c]: any = await conn
            .query("select (select count(*) from dashboards) as d, (select count(*) from slices) as s")
            .catch(() => [null]);
          if (c) counts = { dashboards: Number(c[0].d), charts: Number(c[0].s) };
        }
      } finally {
        await conn.end().catch(() => undefined);
      }
    }

    return {
      ok: true,
      ms: Date.now() - started,
      serverVersion: version.split(" on ")[0].slice(0, 120),
      supersetSchema: !!schemaVersion,
      schemaVersion,
      ...counts,
      message: schemaVersion
        ? "Connected. This database already contains BI data."
        : "Connected. The database is empty; it will be set up automatically when you apply.",
    };
  } catch (err: any) {
    return { ok: false, ms: Date.now() - started, message: err?.message || String(err) };
  }
}

/** Minimal Redis check over RESP: optional AUTH, then PING. */
export async function testRedis(input: any) {
  const stored = fromRows(await readRows());
  const { cache } = normalizeInput(
    { metaDb: { host: "x", database: "x", username: "x" }, cache: { ...input, engine: "redis" } },
    stored,
  );
  const started = Date.now();
  const commands: string[][] = [];
  if (cache.password) commands.push(["AUTH", cache.password]);
  commands.push(["SELECT", String(cache.dbIndex)], ["PING"]);
  const payload = commands.map((c) => `*${c.length}\r\n${c.map((a) => `$${Buffer.byteLength(a)}\r\n${a}\r\n`).join("")}`).join("");

  // "host.docker.internal" is how the BI engine (in Docker) reaches a Redis on
  // the Docker host, e.g. Memurai on 127.0.0.1. CX runs on that host, so it
  // checks 127.0.0.1 directly (the name may not resolve here, or resolve to a
  // LAN address a loopback-only Redis does not listen on).
  const viaDockerHost = cache.host.toLowerCase() === "host.docker.internal";
  const connectHost = viaDockerHost ? "127.0.0.1" : cache.host;

  return new Promise<any>((resolve) => {
    const socket = net.connect({ host: connectHost, port: cache.port });
    let buf = "";
    const done = (res: any) => {
      socket.destroy();
      resolve({ ...res, ms: Date.now() - started });
    };
    socket.setTimeout(5000, () => done({ ok: false, message: `Timed out connecting to ${connectHost}:${cache.port}` }));
    socket.on("connect", () => socket.write(payload));
    socket.on("error", (e: any) => {
      // "redis" is the Redis container bundled with the BI engine: its name only
      // resolves inside Docker, so CX (running outside) cannot check it. Not an error.
      if (cache.host === "redis" && ["ENOTFOUND", "EAI_AGAIN"].includes(e?.code)) {
        return done({
          ok: true,
          bundled: true,
          message: "Uses the Redis installed with the BI engine. It can't be checked from here, but the BI engine connects to it directly.",
        });
      }
      done({ ok: false, message: e.message });
    });
    socket.on("data", (chunk) => {
      buf += chunk.toString();
      const lines = buf.split("\r\n").filter(Boolean);
      const err = lines.find((l) => l.startsWith("-"));
      if (err) return done({ ok: false, message: err.slice(1) });
      if (lines.length >= commands.length) {
        done(
          lines[lines.length - 1] === "+PONG"
            ? {
                ok: true,
                message: viaDockerHost
                  ? `Connected to the Redis on this server (127.0.0.1:${cache.port}). The BI engine reaches it as host.docker.internal.`
                  : "Connected (PONG)",
              }
            : { ok: false, message: lines.join(" ") },
        );
      }
    });
  });
}

const OLD_ENGINE =
  "The installed BI engine is an older version without this feature. Ask your administrator to update it once (docker compose build && docker compose up -d).";

/**
 * Starts copying the metadata DB in use to another database (runs inside
 * Superset in the background). The current DB is only read; CX switches over
 * with the normal Save & Apply once the copy reports "done".
 */
export async function startMetaMigration(input: any) {
  const stored = fromRows(await readRows());
  const { metaDb } = normalizeInput({ metaDb: input?.metaDb, cache: { engine: "none" } }, stored);
  try {
    await ss.post("/api/v1/cx/migrate", {
      target: metaDb,
      replace: !!input?.replace,
      skipLogs: input?.skipLogs !== false,
    });
    return { ok: true, message: "Copy started" };
  } catch (err: any) {
    if (err?.extensions?.code === "NOT_FOUND") return { ok: false, message: OLD_ENGINE };
    return { ok: false, message: err?.message || String(err) };
  }
}

/** Progress of the metadata copy (state: idle | starting | running | done | failed). */
export async function metaMigrationStatus() {
  try {
    return { supported: true, ...(await ss.get("/api/v1/cx/migrate/status")) };
  } catch (err: any) {
    if (err?.extensions?.code === "NOT_FOUND") return { supported: false, state: "idle" };
    return { supported: true, state: "unknown", error: err?.message || String(err) };
  }
}

/** Goes back to the installation defaults (superset/.env): Superset forgets the CX settings and restarts. */
export async function resetMetaConfig() {
  try {
    await ss.post("/api/v1/cx/reset", {});
  } catch (err: any) {
    if (err?.extensions?.code === "NOT_FOUND") return { ok: false, message: OLD_ENGINE };
    return { ok: false, message: err?.message || String(err) };
  }
  await models.general_settings.destroy({ where: { type: META_TYPE } });
  return { ok: true, message: "The BI engine is restarting with the installation defaults" };
}

/** Pushes the saved settings to Superset; Superset stores them and restarts. */
export async function applyToSuperset() {
  const cfg = fromRows(await readRows());
  if (!cfg) throw bad("Save the metadata connection first");
  try {
    const res = await ss.post("/api/v1/cx/apply", { config: cfg, hash: configHash(cfg), restart: true });
    await writeRows({ [FIELDS.APPLIED_AT]: new Date().toISOString() });
    return { ok: true, message: res?.message || "Superset is restarting" };
  } catch (err: any) {
    const code = err?.extensions?.code;
    if (code === "NOT_FOUND") {
      return { ok: false, message: "This Superset version does not support it yet. Ask your administrator to update the BI engine (docker compose build && docker compose up -d)." };
    }
    return { ok: false, message: err?.message || String(err) };
  }
}
