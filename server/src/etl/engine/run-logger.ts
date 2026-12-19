import models from "../../models";
import { etlConfig } from "../config";

type Level = "info" | "warn" | "error" | "debug";

export class RunLogger {
  private buffer: { run_id: number; level: Level; message: string; logged_at: Date }[] = [];
  private timer: NodeJS.Timeout | null = null;
  private flushing: Promise<void> = Promise.resolve();
  public warnings = 0;

  constructor(
    public runId: number,
    private prefix = "",
  ) {
    this.timer = setInterval(() => void this.flush(), etlConfig.logFlushMs);
    this.timer.unref();
  }

  private add(level: Level, message: string) {
    const text = String(message).slice(0, 8000);
    this.buffer.push({ run_id: this.runId, level, message: text, logged_at: new Date() });
    if (level === "warn") this.warnings++;
    const line = `[ETL run ${this.runId}${this.prefix ? " " + this.prefix : ""}] ${text}`;
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else if (process.env.ETL_VERBOSE === "true") console.log(line);
  }

  info(m: string) {
    this.add("info", m);
  }
  warn(m: string) {
    this.add("warn", m);
  }
  error(m: string) {
    this.add("error", m);
  }
  debug(m: string) {
    this.add("debug", m);
  }

  flush(): Promise<void> {
    if (!this.buffer.length) return this.flushing;
    const items = this.buffer;
    this.buffer = [];
    this.flushing = this.flushing
      .then(() => models.etl_run_log.bulkCreate(items))
      .then(() => undefined)
      .catch((e: any) => console.error(`[ETL] Could not write run logs: ${e?.message || e}`));
    return this.flushing;
  }

  async close() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.flush();
  }
}
