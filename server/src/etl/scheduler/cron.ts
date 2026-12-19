import { CronExpressionParser } from "cron-parser";
import { etlConfig } from "../config";

export type ScheduleType = "manual" | "every_5_min" | "every_15_min" | "hourly" | "daily" | "weekly" | "monthly" | "custom";

export const SCHEDULE_PRESETS: { type: ScheduleType; label: string; cron: string | null }[] = [
  { type: "manual", label: "Manual only", cron: null },
  { type: "every_5_min", label: "Every 5 minutes", cron: "0 */5 * * * *" },
  { type: "every_15_min", label: "Every 15 minutes", cron: "0 */15 * * * *" },
  { type: "hourly", label: "Hourly", cron: "0 0 * * * *" },
  { type: "daily", label: "Daily", cron: "0 0 6 * * *" },
  { type: "weekly", label: "Weekly (Sunday)", cron: "0 0 6 * * 0" },
  { type: "monthly", label: "Monthly (1st)", cron: "0 0 6 1 * *" },
  { type: "custom", label: "Custom cron", cron: null },
];

// Accepts 5-field Unix, 6-field (seconds first) and Quartz syntax ("?" and an optional year field).
export const normalizeCron = (expr: string): string => {
  let parts = String(expr || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 7) parts = parts.slice(0, 6); // Quartz year
  if (parts.length < 5 || parts.length > 6) throw new Error("A cron expression needs 5 or 6 fields");
  return parts.map((p) => (p === "?" ? "*" : p)).join(" ");
};

export const resolveCron = (scheduleType: string | null | undefined, cronExpression?: string | null): string | null => {
  if (!scheduleType || scheduleType === "manual") return null;
  if (scheduleType === "custom") return cronExpression ? normalizeCron(cronExpression) : null;
  // A preset type may carry an edited time (e.g. daily at 06:22): keep the stored expression when present.
  if (cronExpression) return normalizeCron(cronExpression);
  return SCHEDULE_PRESETS.find((p) => p.type === scheduleType)?.cron ?? null;
};

export const nextRuns = (cron: string, tz?: string | null, count = 1, from = new Date()): Date[] => {
  const it = CronExpressionParser.parse(normalizeCron(cron), { currentDate: from, tz: tz || etlConfig.timezone });
  const out: Date[] = [];
  for (let i = 0; i < count; i++) out.push(it.next().toDate());
  return out;
};

export const validateCron = (cron: string, tz?: string | null) => {
  try {
    const runs = nextRuns(cron, tz, 5);
    return { valid: true, normalized: normalizeCron(cron), message: null as string | null, nextRuns: runs };
  } catch (e: any) {
    return { valid: false, normalized: null, message: e?.message || String(e), nextRuns: [] as Date[] };
  }
};

export const nextRunFor = (job: { schedule_type?: string | null; cron_expression?: string | null; timezone?: string | null; status?: string | null }, from = new Date()) => {
  if (job.status !== "active") return null;
  try {
    const cron = resolveCron(job.schedule_type, job.cron_expression);
    return cron ? nextRuns(cron, job.timezone, 1, from)[0] : null;
  } catch {
    return null;
  }
};
