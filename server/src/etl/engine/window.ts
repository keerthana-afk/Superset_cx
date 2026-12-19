import { LoadStrategy, TemplateVars, Window } from "../types";
import { addDays, formatDate, startOfDay } from "../util/dates";

export type WindowMode = "none" | "current_day" | "previous_day" | "last_week_sunday" | "last_month_first" | "catch_up" | "custom";

export const defaultWindowMode = (strategy: LoadStrategy, cfg: Record<string, any>): WindowMode => {
  switch (strategy) {
    case "current_day_replace":
      return "current_day";
    case "previous_day_replace":
      return (["previous_day", "last_week_sunday", "last_month_first"].includes(cfg.anchor) ? cfg.anchor : "previous_day") as WindowMode;
    case "catch_up":
      return "catch_up";
    default:
      return (cfg.window as WindowMode) || "none";
  }
};

export interface WindowInput {
  strategy: LoadStrategy;
  cfg: Record<string, any>;
  now: Date;
  lastMovedDate?: Date | null;
  override?: { start: Date; end: Date } | null;
}

export const computeWindow = ({ strategy, cfg, now, lastMovedDate, override }: WindowInput): Window => {
  if (override) {
    const start = startOfDay(override.start);
    const end = override.end > override.start ? override.end : addDays(start, 1);
    return { start, end, lastDay: addDays(startOfDay(new Date(end.getTime() - 1)), 0) };
  }

  // Same day-of-week / day-of-month guards as the Java weekly and monthly loaders
  const runOn = String(cfg.runOn || "always");
  if (runOn === "sunday" && now.getDay() !== 0) return { start: null, end: null, skip: "Not Sunday — weekly job skipped" };
  if (runOn === "first_of_month" && now.getDate() !== 1) return { start: null, end: null, skip: "Not the 1st of the month — monthly job skipped" };

  const today = startOfDay(now);
  const mode = defaultWindowMode(strategy, cfg);
  switch (mode) {
    case "current_day":
      return { start: today, end: addDays(today, 1), lastDay: today };
    case "previous_day":
      return { start: addDays(today, -1), end: today, lastDay: addDays(today, -1) };
    case "last_week_sunday": {
      // Java: today.minusWeeks(1).with(previousOrSame(SUNDAY))
      const d = addDays(today, -7);
      const sunday = addDays(d, -d.getDay());
      return { start: sunday, end: addDays(sunday, 1), lastDay: sunday };
    }
    case "last_month_first": {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      return { start: first, end: addDays(first, 1), lastDay: first };
    }
    case "catch_up": {
      // [LastMovedDate + 1, today) — up to yesterday, today is incomplete
      const yesterday = addDays(today, -1);
      const from = lastMovedDate ? addDays(startOfDay(lastMovedDate), 1) : yesterday;
      if (from > yesterday) {
        return { start: null, end: null, skip: `Nothing to load: already loaded up to ${formatDate(yesterday, "yyyy-MM-dd")}` };
      }
      let end = today;
      const maxDays = Number(cfg.maxCatchUpDays) || 0;
      if (maxDays > 0 && (end.getTime() - from.getTime()) / 86400000 > maxDays) end = addDays(from, maxDays);
      return { start: from, end, lastDay: addDays(end, -1) };
    }
    case "custom": {
      const startOffset = Number(cfg.startOffsetDays) || 0;
      const length = Math.max(1, Number(cfg.lengthDays) || 1);
      const start = addDays(today, startOffset);
      return { start, end: addDays(start, length), lastDay: addDays(start, length - 1) };
    }
    default:
      return { start: null, end: null };
  }
};

export const templateVars = (
  window: Window,
  now: Date,
  extra: { lastValue?: any; lastMovedDate?: Date | null; runId?: number | null } = {},
): TemplateVars => {
  const today = startOfDay(now);
  return {
    window_start: window.start,
    window_end: window.end,
    window_end_inclusive: window.end ? new Date(window.end.getTime() - 1000) : null,
    window_start_date: window.start ? formatDate(window.start, "yyyy-MM-dd") : null,
    window_end_date: window.lastDay ? formatDate(window.lastDay, "yyyy-MM-dd") : null,
    last_value: extra.lastValue ?? null,
    last_moved_date: extra.lastMovedDate ?? null,
    now,
    today,
    yesterday: addDays(today, -1),
    run_id: extra.runId ?? null,
  };
};
