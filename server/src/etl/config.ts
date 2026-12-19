import dotenv from "dotenv";
import os from "os";

dotenv.config();

const bool = (v: string | undefined, def: boolean) =>
  v === undefined || v === "" ? def : ["1", "true", "yes", "on"].includes(v.trim().toLowerCase());

const int = (v: string | undefined, def: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : def;
};

export const etlConfig = {
  redisUrl: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  queueName: process.env.ETL_QUEUE_NAME || "cx-etl",
  workerEnabled: bool(process.env.ETL_WORKER_ENABLED, true),
  workerConcurrency: int(process.env.ETL_WORKER_CONCURRENCY, 4),
  workerId: `${os.hostname()}:${process.pid}`,
  timezone: process.env.ETL_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
  // Secrets: prefer a dedicated key, fall back to the app's crypto key.
  secretKey: process.env.ETL_SECRET_KEY || process.env.CRYPTO_SECRET_KEY || "",
  lockTtlMs: int(process.env.ETL_LOCK_TTL_MS, 120000),
  logFlushMs: int(process.env.ETL_LOG_FLUSH_MS, 2000),
  previewLimit: int(process.env.ETL_PREVIEW_LIMIT, 100),
  defaultBatchSize: int(process.env.ETL_BATCH_SIZE, 500),
  runHistoryDays: int(process.env.ETL_RUN_HISTORY_DAYS, 90),
  // CSV folders the UI may point at. Empty = any absolute path the server can read.
  allowedCsvRoots: (process.env.ETL_CSV_ALLOWED_ROOTS || "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean),
  cacheBridge: {
    autostart: bool(process.env.ETL_CACHE_BRIDGE_AUTOSTART, false),
    url: process.env.ETL_CACHE_BRIDGE_URL || "http://127.0.0.1:7071",
    token: process.env.ETL_CACHE_BRIDGE_TOKEN || "",
    jar: process.env.CACHE_JDBC_JAR || "",
    java: process.env.ETL_JAVA_BIN || "java",
  },
};

export type EtlConfig = typeof etlConfig;
