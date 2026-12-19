import IORedis from "ioredis";
import { Job, Queue, Worker } from "bullmq";
import { Op } from "sequelize";
import models from "../../models";
import { etlConfig } from "../config";
import { runJob } from "../engine/runner";
import { runRetention } from "../engine/retention";
import { describeError, RunOptions } from "../engine/run-context";
import { nextRunFor, nextRuns, resolveCron } from "./cron";

/*
 Scheduling model
   - Each active job / retention policy has a BullMQ job scheduler ("job:<id>", "retention:<id>").
   - Workers (this process unless ETL_WORKER_ENABLED=false, or `npm run etl:worker`) execute them.
   - A Redis lock per ETL job prevents overlapping runs across workers; the runner also checks the run table.
   - Without Redis the process falls back to in-process timers (single instance), so schedules still fire.
*/

const DEFAULT_LOCAL_FALLBACK = !["0", "false", "no", "off"].includes(String(process.env.ETL_LOCAL_FALLBACK || "true").toLowerCase());

type Payload =
  | { kind: "job"; jobId: number; trigger: RunOptions["trigger"]; runId?: number | null; override?: { start: string; end: string } | null; triggeredBy?: number | null }
  | { kind: "retention"; policyId: number }
  | { kind: "cleanup" };

const state = {
  started: false,
  mode: "stopped" as "stopped" | "redis" | "local",
  connection: null as IORedis | null,
  queue: null as Queue | null,
  worker: null as Worker | null,
  workerEnabled: false,
  workerEnabledSomewhere: false,
  lastError: null as string | null,
  localTimers: new Map<string, NodeJS.Timeout>(),
  localRunning: new Set<number>(),
};

const lockKey = (jobId: number) => `${etlConfig.queueName}:lock:job:${jobId}`;

const connect = async (): Promise<IORedis | null> => {
  const conn = new IORedis(etlConfig.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy: (times) => Math.min(times * 1000, 15000),
  });
  conn.on("error", (e) => {
    const msg = e?.message || String(e);
    if (state.lastError !== msg) console.warn(`[ETL] Redis: ${msg}`);
    state.lastError = msg;
  });
  try {
    await Promise.race([conn.connect(), new Promise((_, rej) => setTimeout(() => rej(new Error("Redis connect timeout")), 5000))]);
    await conn.ping();
    state.lastError = null;
    return conn;
  } catch (e: any) {
    state.lastError = e?.message || String(e);
    conn.disconnect();
    return null;
  }
};

// Lock held while a job runs; renewed so long runs keep it, released at the end.
const withLock = async <T>(jobId: number, fn: () => Promise<T>): Promise<T | null> => {
  const conn = state.connection;
  if (!conn) return fn();
  const key = lockKey(jobId);
  const token = `${etlConfig.workerId}:${Date.now()}:${Math.random()}`;
  const ok = await conn.set(key, token, "PX", etlConfig.lockTtlMs, "NX");
  if (!ok) return null;
  const renew = setInterval(() => {
    conn
      .eval(`if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end`, 1, key, token, String(etlConfig.lockTtlMs))
      .catch(() => undefined);
  }, Math.floor(etlConfig.lockTtlMs / 3));
  try {
    return await fn();
  } finally {
    clearInterval(renew);
    await conn.eval(`if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`, 1, key, token).catch(() => undefined);
  }
};

const recordSkipped = async (jobId: number, runId: number | null | undefined, trigger: string, message: string) => {
  const job: any = await models.etl_job.findByPk(jobId);
  const now = new Date();
  const values = { job_id: jobId, job_name: job?.name, trigger_type: trigger, status: "skipped", started_at: now, finished_at: now, duration_ms: 0, message, worker_id: etlConfig.workerId };
  if (runId) await models.etl_job_run.update(values, { where: { id: runId } });
  else await models.etl_job_run.create(values);
};

const executeJob = async (p: Extract<Payload, { kind: "job" }>, attempt: number, maxAttempts: number) => {
  if (p.runId) {
    const queued: any = await models.etl_job_run.findByPk(p.runId);
    if (queued?.status === "cancelled") return { status: "cancelled" };
  }
  const opts: RunOptions = {
    trigger: attempt > 1 ? "retry" : p.trigger,
    triggeredBy: p.triggeredBy ?? null,
    override: p.override ? { start: new Date(p.override.start), end: new Date(p.override.end) } : null,
    attempt,
    runId: attempt > 1 ? null : p.runId ?? null,
  };
  const result = await withLock(p.jobId, () => runJob(p.jobId, opts));
  if (result === null) {
    await recordSkipped(p.jobId, opts.runId, opts.trigger, "Skipped: the previous run of this job is still running (no overlapping runs)");
    return { status: "skipped" };
  }
  if (result.status === "failed" && attempt < maxAttempts) {
    // BullMQ retries with the job's backoff
    throw new Error(result.error || "Run failed");
  }
  return result;
};

const processQueueJob = async (job: Job<Payload>) => {
  const p = job.data;
  if (p.kind === "job") return executeJob(p, job.attemptsMade + 1, job.opts.attempts || 1);
  if (p.kind === "retention") {
    const policy: any = await models.etl_retention_policy.findByPk(p.policyId);
    if (!policy || !policy.is_active) return { status: "skipped" };
    return runRetention(p.policyId);
  }
  if (p.kind === "cleanup") return cleanupHistory();
  return null;
};

export const cleanupHistory = async () => {
  const before = new Date(Date.now() - etlConfig.runHistoryDays * 86400000);
  const old: any[] = await models.etl_job_run.findAll({ where: { created_at: { [Op.lt]: before } }, attributes: ["id"], limit: 5000 });
  const ids = old.map((r) => r.id);
  if (ids.length) {
    await models.etl_run_log.destroy({ where: { run_id: { [Op.in]: ids } } });
    await models.etl_job_run.destroy({ where: { id: { [Op.in]: ids } } });
  }
  return { removed: ids.length };
};

// Runs left "running" by a process that died are closed so the job is not blocked.
const recoverStaleRuns = async () => {
  const runs: any[] = await models.etl_job_run.findAll({ where: { status: { [Op.in]: ["running", "cancelling", "queued"] } } });
  const now = Date.now();
  for (const r of runs) {
    const job: any = await models.etl_job.findByPk(r.job_id);
    const timeoutMs = (Number(job?.timeout_sec) || 3600) * 1000;
    const started = new Date(r.started_at || r.created_at).getTime();
    const sameHostDead = r.worker_id && r.worker_id !== etlConfig.workerId && String(r.worker_id).split(":")[0] === etlConfig.workerId.split(":")[0];
    const expired = now - started > timeoutMs + 5 * 60000;
    if (sameHostDead || expired || r.status === "cancelling") {
      await r.update({
        status: r.status === "cancelling" ? "cancelled" : "failed",
        finished_at: new Date(),
        error_message: r.status === "cancelling" ? null : "The worker running this job stopped before it finished",
      });
    }
  }
};

const templateFor = (job: any) => ({
  name: "run-job",
  data: { kind: "job", jobId: job.id, trigger: "schedule" } as Payload,
  opts: {
    attempts: Math.max(1, (Number(job.max_retries) || 0) + 1),
    backoff: { type: "fixed", delay: Math.max(5, Number(job.retry_delay_sec) || 60) * 1000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 1000 },
  },
});

// ---------- local fallback (no Redis) ----------
const localSchedule = (key: string, cron: string, tz: string | null | undefined, fire: () => Promise<any>) => {
  const prev = state.localTimers.get(key);
  if (prev) clearTimeout(prev);
  const arm = () => {
    let next: Date;
    try {
      next = nextRuns(cron, tz, 1)[0];
    } catch (e) {
      console.error(`[ETL] Invalid schedule for ${key}: ${describeError(e)}`);
      return;
    }
    const delay = Math.max(1000, Math.min(next.getTime() - Date.now(), 2 ** 31 - 1));
    const t = setTimeout(async () => {
      if (next.getTime() - Date.now() > 1000) return arm(); // long delays are split
      try {
        await fire();
      } catch (e) {
        console.error(`[ETL] ${key}: ${describeError(e)}`);
      }
      if (state.localTimers.get(key) === t) arm();
    }, delay);
    t.unref?.();
    state.localTimers.set(key, t);
  };
  arm();
};

const runLocal = async (p: Payload, maxAttempts = 1, delayMs = 60000) => {
  if (p.kind !== "job") return processQueueJob({ data: p, attemptsMade: 0, opts: {} } as any);
  if (state.localRunning.has(p.jobId)) {
    await recordSkipped(p.jobId, p.runId, p.trigger, "Skipped: the previous run of this job is still running (no overlapping runs)");
    return;
  }
  state.localRunning.add(p.jobId);
  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await executeJob(p, attempt, maxAttempts);
      } catch {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  } finally {
    state.localRunning.delete(p.jobId);
  }
};

// ---------- public API ----------
export const syncJobSchedule = async (jobOrId: any) => {
  const job: any = typeof jobOrId === "number" ? await models.etl_job.findByPk(jobOrId) : jobOrId;
  const key = `job:${typeof jobOrId === "number" ? jobOrId : job?.id}`;
  const cron = job && job.status === "active" ? resolveCron(job.schedule_type, job.cron_expression) : null;
  if (state.mode === "redis" && state.queue) {
    if (cron) await state.queue.upsertJobScheduler(key, { pattern: cron, tz: job.timezone || etlConfig.timezone }, templateFor(job) as any);
    else await state.queue.removeJobScheduler(key);
  } else if (state.mode === "local") {
    const t = state.localTimers.get(key);
    if (t) clearTimeout(t);
    state.localTimers.delete(key);
    if (cron) {
      localSchedule(key, cron, job.timezone, () =>
        runLocal({ kind: "job", jobId: job.id, trigger: "schedule" }, Math.max(1, (Number(job.max_retries) || 0) + 1), Math.max(5, Number(job.retry_delay_sec) || 60) * 1000),
      );
    }
  }
  if (job) await job.update({ next_run_at: nextRunFor(job) }).catch(() => undefined);
};

export const syncRetentionSchedule = async (policyOrId: any) => {
  const policy: any = typeof policyOrId === "number" ? await models.etl_retention_policy.findByPk(policyOrId) : policyOrId;
  const key = `retention:${typeof policyOrId === "number" ? policyOrId : policy?.id}`;
  const cron = policy && policy.is_active && policy.cron_expression ? resolveCron("custom", policy.cron_expression) : null;
  if (state.mode === "redis" && state.queue) {
    if (cron) {
      await state.queue.upsertJobScheduler(key, { pattern: cron, tz: etlConfig.timezone }, {
        name: "run-retention",
        data: { kind: "retention", policyId: policy.id },
        opts: { attempts: 1, removeOnComplete: { count: 200 }, removeOnFail: { count: 200 } },
      } as any);
    } else await state.queue.removeJobScheduler(key);
  } else if (state.mode === "local") {
    const t = state.localTimers.get(key);
    if (t) clearTimeout(t);
    state.localTimers.delete(key);
    if (cron) localSchedule(key, cron, null, () => runRetention(policy.id));
  }
};

export const syncAllSchedules = async () => {
  const jobs: any[] = await models.etl_job.findAll();
  const policies: any[] = await models.etl_retention_policy.findAll();
  const wanted = new Set<string>(["system:cleanup"]);
  for (const j of jobs) {
    await syncJobSchedule(j).catch((e) => console.error(`[ETL] Schedule for job ${j.id}: ${describeError(e)}`));
    if (j.status === "active" && resolveCronSafe(j)) wanted.add(`job:${j.id}`);
  }
  for (const p of policies) {
    await syncRetentionSchedule(p).catch((e) => console.error(`[ETL] Schedule for retention ${p.id}: ${describeError(e)}`));
    if (p.is_active && p.cron_expression) wanted.add(`retention:${p.id}`);
  }
  if (state.mode === "redis" && state.queue) {
    await state.queue.upsertJobScheduler("system:cleanup", { pattern: "0 30 3 * * *", tz: etlConfig.timezone }, { name: "cleanup", data: { kind: "cleanup" } } as any);
    // drop schedulers of deleted jobs
    const existing = await state.queue.getJobSchedulers(0, -1);
    for (const s of existing) {
      const id = (s as any).key || (s as any).id;
      if (id && !wanted.has(id)) await state.queue.removeJobScheduler(id);
    }
  } else if (state.mode === "local") {
    localSchedule("system:cleanup", "0 30 3 * * *", null, cleanupHistory);
  }
};

const resolveCronSafe = (j: any) => {
  try {
    return resolveCron(j.schedule_type, j.cron_expression);
  } catch {
    return null;
  }
};

export const removeJobSchedule = async (jobId: number) => {
  const key = `job:${jobId}`;
  if (state.queue) await state.queue.removeJobScheduler(key).catch(() => undefined);
  const t = state.localTimers.get(key);
  if (t) clearTimeout(t);
  state.localTimers.delete(key);
};

export const removeRetentionSchedule = async (policyId: number) => {
  const key = `retention:${policyId}`;
  if (state.queue) await state.queue.removeJobScheduler(key).catch(() => undefined);
  const t = state.localTimers.get(key);
  if (t) clearTimeout(t);
  state.localTimers.delete(key);
};

// "Run now" / backfill: creates a queued run row so the UI can follow it immediately.
export const enqueueRun = async (jobId: number, opts: { trigger: RunOptions["trigger"]; triggeredBy?: number | null; override?: { start: Date; end: Date } | null }) => {
  const job: any = await models.etl_job.findByPk(jobId);
  if (!job) throw new Error("Job not found");
  if (job.status === "disabled") throw new Error("The job is disabled");
  const run: any = await models.etl_job_run.create({
    job_id: job.id,
    job_name: job.name,
    trigger_type: opts.trigger,
    status: "queued",
    window_start: opts.override?.start || null,
    window_end: opts.override?.end || null,
    triggered_by: opts.triggeredBy ?? null,
  });
  const payload: Payload = {
    kind: "job",
    jobId: job.id,
    trigger: opts.trigger,
    runId: run.id,
    triggeredBy: opts.triggeredBy ?? null,
    override: opts.override ? { start: opts.override.start.toISOString(), end: opts.override.end.toISOString() } : null,
  };
  if (state.mode === "redis" && state.queue && state.workerEnabledSomewhere) {
    await state.queue.add("run-job", payload, { attempts: 1, removeOnComplete: { count: 500 }, removeOnFail: { count: 1000 } });
  } else {
    // No queue: run in this process in the background
    void runLocal(payload).catch((e) => console.error(`[ETL] Run ${run.id}: ${describeError(e)}`));
  }
  return run;
};

export const enqueueRetention = async (policyId: number) => {
  if (state.mode === "redis" && state.queue && state.workerEnabledSomewhere) {
    await state.queue.add("run-retention", { kind: "retention", policyId }, { attempts: 1, removeOnComplete: { count: 200 } });
    return { queued: true };
  }
  void runRetention(policyId).catch((e) => console.error(`[ETL] Retention ${policyId}: ${describeError(e)}`));
  return { queued: true };
};

export const requestCancel = async (runId: number) => {
  const run: any = await models.etl_job_run.findByPk(runId);
  if (!run) throw new Error("Run not found");
  if (run.status === "queued") {
    await run.update({ status: "cancelled", finished_at: new Date(), message: "Cancelled before it started" });
  } else if (run.status === "running") {
    await run.update({ status: "cancelling" });
  } else {
    throw new Error(`Run is already ${run.status}`);
  }
  return run;
};

export const schedulerStatus = async () => {
  let schedulers: any[] = [];
  let counts: Record<string, number> = {};
  if (state.mode === "redis" && state.queue) {
    try {
      schedulers = await state.queue.getJobSchedulers(0, -1);
      counts = await state.queue.getJobCounts("waiting", "active", "delayed", "failed", "completed");
    } catch (e) {
      state.lastError = describeError(e);
    }
  }
  return {
    mode: state.mode,
    redisUrl: etlConfig.redisUrl.replace(/\/\/[^@]*@/, "//***@"),
    redisConnected: state.mode === "redis" && state.connection?.status === "ready",
    workerEnabled: state.workerEnabled,
    workerId: etlConfig.workerId,
    concurrency: etlConfig.workerConcurrency,
    timezone: etlConfig.timezone,
    lastError: state.lastError,
    queueCounts: counts,
    schedulers: state.mode === "redis"
      ? schedulers.map((s: any) => ({ key: s.key || s.id, pattern: s.pattern || null, next: s.next ? new Date(s.next) : null, tz: s.tz || null }))
      : Array.from(state.localTimers.keys()).map((key) => ({ key, pattern: null, next: null, tz: null })),
  };
};

export const initEtlScheduler = async (opts: { worker?: boolean } = {}) => {
  if (state.started) return;
  state.started = true;
  state.workerEnabled = opts.worker ?? etlConfig.workerEnabled;
  state.workerEnabledSomewhere = state.workerEnabled || process.env.ETL_EXTERNAL_WORKER === "true";
  try {
    await recoverStaleRuns();
  } catch (e) {
    console.warn(`[ETL] Stale run recovery skipped: ${describeError(e)}`);
  }
  const conn = await connect();
  if (conn) {
    state.connection = conn;
    state.queue = new Queue(etlConfig.queueName, { connection: conn as any });
    if (state.workerEnabled) {
      state.worker = new Worker(etlConfig.queueName, processQueueJob as any, {
        connection: conn.duplicate() as any,
        concurrency: etlConfig.workerConcurrency,
        lockDuration: etlConfig.lockTtlMs,
      });
      state.worker.on("failed", (job, err) => console.warn(`[ETL] Queue job ${job?.name}#${job?.id} failed (attempt ${job?.attemptsMade}): ${err?.message}`));
      state.worker.on("error", (err) => (state.lastError = err?.message || String(err)));
    }
    state.mode = "redis";
    console.log(`[ETL] Scheduler ready (Redis ${etlConfig.redisUrl.replace(/\/\/[^@]*@/, "//***@")}, worker ${state.workerEnabled ? "on" : "off"})`);
  } else if (DEFAULT_LOCAL_FALLBACK && state.workerEnabled) {
    state.mode = "local";
    console.warn(`[ETL] Redis unavailable (${state.lastError}). Using in-process schedules for this instance only.`);
  } else {
    state.mode = "stopped";
    console.warn(`[ETL] Redis unavailable (${state.lastError}). Schedules are paused; "Run now" still works.`);
  }
  await syncAllSchedules().catch((e) => console.error(`[ETL] Schedule sync failed: ${describeError(e)}`));
};

export const shutdownEtlScheduler = async () => {
  for (const t of state.localTimers.values()) clearTimeout(t);
  state.localTimers.clear();
  await state.worker?.close().catch(() => undefined);
  await state.queue?.close().catch(() => undefined);
  state.connection?.disconnect();
  state.worker = null;
  state.queue = null;
  state.connection = null;
  state.mode = "stopped";
  state.started = false;
};
