import { Op } from "sequelize";
import models from "../../models";
import { etlConfig } from "../config";
import { nextRunFor } from "../scheduler/cron";
import { RunLogger } from "./run-logger";

export type TriggerType = "schedule" | "manual" | "retry" | "backfill";
export type RunStatus = "queued" | "running" | "success" | "failed" | "skipped" | "cancelled" | "cancelling" | "partial";

export interface RunOptions {
  trigger: TriggerType;
  triggeredBy?: number | null;
  override?: { start: Date; end: Date } | null;
  attempt?: number;
  runId?: number | null; // pre-created queued run
}

export interface RunCounts {
  extracted: number;
  inserted: number;
  updated: number;
  deleted: number;
  failed: number;
}

export interface RunSummary extends RunCounts {
  runId: number | null;
  status: RunStatus;
  message: string | null;
  error: string | null;
}

export const emptyCounts = (): RunCounts => ({ extracted: 0, inserted: 0, updated: 0, deleted: 0, failed: 0 });

export class CancelledError extends Error {
  constructor(message = "Run cancelled") {
    super(message);
    this.name = "CancelledError";
  }
}

export class RunContext {
  public counts = emptyCounts();
  private lastCheck = Date.now();
  private lastProgress = 0;
  public readonly startedAt: Date;

  constructor(
    public run: any,
    public job: any,
    public log: RunLogger,
  ) {
    this.startedAt = run.started_at ? new Date(run.started_at) : new Date();
  }

  get runId(): number {
    return this.run.id;
  }

  // Called between batches: honours cancel requests (from any process) and the job timeout.
  async checkpoint(force = false) {
    const timeoutMs = Math.max(30, Number(this.job.timeout_sec) || 3600) * 1000;
    if (Date.now() - this.startedAt.getTime() > timeoutMs) {
      throw new Error(`Run exceeded its timeout of ${Math.round(timeoutMs / 1000)} s`);
    }
    if (!force && Date.now() - this.lastCheck < 3000) return;
    this.lastCheck = Date.now();
    const fresh: any = await models.etl_job_run.findByPk(this.runId, { attributes: ["id", "status"] });
    if (fresh?.status === "cancelling") throw new CancelledError();
    if (Date.now() - this.lastProgress > 5000) {
      this.lastProgress = Date.now();
      await this.run
        .update({
          rows_extracted: this.counts.extracted,
          rows_inserted: this.counts.inserted,
          rows_updated: this.counts.updated,
          rows_deleted: this.counts.deleted,
        })
        .catch(() => undefined);
    }
  }
}

// Creates (or claims) the run row. Returns null when another run of the same job is still active.
export const beginRun = async (job: any, opts: RunOptions, extra: Record<string, any> = {}): Promise<{ run: any; overlap: boolean }> => {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - Math.max(60, Number(job.timeout_sec) || 3600) * 1000 - 60000);
  const active: any = await models.etl_job_run.findOne({
    where: {
      job_id: job.id,
      status: { [Op.in]: ["running", "cancelling"] },
      started_at: { [Op.gt]: staleBefore },
      ...(opts.runId ? { id: { [Op.ne]: opts.runId } } : {}),
    },
  });
  const base = {
    job_id: job.id,
    job_name: job.name,
    trigger_type: opts.trigger,
    attempt: opts.attempt || 1,
    worker_id: etlConfig.workerId,
    triggered_by: opts.triggeredBy ?? null,
    ...extra,
  };
  if (active) {
    const msg = `Skipped: run #${active.id} of this job is still running (no overlapping runs)`;
    const values = { ...base, status: "skipped", started_at: now, finished_at: now, duration_ms: 0, message: msg };
    const run = opts.runId ? await updateRun(opts.runId, values) : await models.etl_job_run.create(values);
    return { run, overlap: true };
  }
  const values = { ...base, status: "running", started_at: now };
  const run = opts.runId ? await updateRun(opts.runId, values) : await models.etl_job_run.create(values);
  return { run, overlap: false };
};

const updateRun = async (id: number, values: Record<string, any>) => {
  const run: any = await models.etl_job_run.findByPk(id);
  if (!run) return models.etl_job_run.create(values);
  await run.update(values);
  return run;
};

export const finishRun = async (ctx: RunContext, status: RunStatus, message: string | null, error: string | null): Promise<RunSummary> => {
  const finished = new Date();
  const c = ctx.counts;
  await ctx.log.close();
  await ctx.run.update({
    status,
    finished_at: finished,
    duration_ms: finished.getTime() - ctx.startedAt.getTime(),
    rows_extracted: c.extracted,
    rows_inserted: c.inserted,
    rows_updated: c.updated,
    rows_deleted: c.deleted,
    rows_failed: c.failed,
    message: message ? String(message).slice(0, 4000) : null,
    error_message: error ? String(error).slice(0, 8000) : null,
  });
  if (status !== "skipped" || ctx.job.last_status == null) {
    await ctx.job
      .update({ last_run_at: ctx.startedAt, last_status: status, next_run_at: nextRunFor(ctx.job) })
      .catch((e: any) => console.error(`[ETL] Could not update job ${ctx.job.id}: ${e?.message || e}`));
  }
  return { runId: ctx.runId, status, message, error, ...c };
};

export const describeError = (e: any): string => {
  if (!e) return "Unknown error";
  const parts = [e.message || String(e)];
  if (e.originalError?.message && e.originalError.message !== e.message) parts.push(e.originalError.message);
  if (e.precedingErrors?.length) parts.push(...e.precedingErrors.map((p: any) => p.message));
  if (e.code && !parts[0].includes(e.code)) parts.push(`code ${e.code}`);
  return parts.join(" | ");
};
