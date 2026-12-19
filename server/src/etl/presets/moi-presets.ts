import models from "../../models";
import { MappingRule } from "../types";
import {
  ACTIVITY_CODE_COLS,
  AGENT_BY_SKILLSET_COLS,
  AGENT_LOGIN_COLS,
  AGENT_PERFORMANCE_COLS,
  APPLICATION_COLS,
  CSR_COLS,
  SKILLSET_COLS,
} from "./aacc-columns";

/*
 Job templates that reproduce the Java MOI_Added_CallReasonDaily scheduler.
 They are installed DISABLED: the Java service must be stopped for a table before the
 matching CX job is activated, otherwise both write the same rows.
*/

export type PresetRole = "aacc" | "journey" | "moiDb" | "target";

export interface PresetJob {
  key: string;
  group: string;
  name: string;
  description: string;
  roles: { source?: PresetRole; target: PresetRole };
  job: Record<string, any>;
}

const direct = (cols: string[]): MappingRule[] => cols.map((c) => ({ source: c, target: c }));

const ts = (col: string) =>
  `${col} >= {{window_start|fmt:yyyy-MM-dd HH:mm:ss}} AND ${col} < {{window_end|fmt:yyyy-MM-dd HH:mm:ss}} ORDER BY ${col} ASC`;

const aaccQuery = (table: string, cols: string[], dateCol = "Timestamp") => `SELECT ${cols.join(", ")} FROM ${table} WHERE ${ts(dateCol)}`;

const aaccTarget = (table: string) => ({ schema: "dbo", table, nullToEmptyForText: true, truncateText: true, textDateFormat: "MM/dd/yyyy HH:mm:ss" });

const legacyLog = (table: string) => ({ enabled: true, schema: "dbo", writeJobTable: false, writeDataMovementLog: true, dataMovementJobId: table });

const AACC_TABLES: { suffix: string; cols: string[] }[] = [
  { suffix: "SkillsetStat", cols: SKILLSET_COLS },
  { suffix: "ActivityCodeStat", cols: ACTIVITY_CODE_COLS },
  { suffix: "AgentPerformanceStat", cols: AGENT_PERFORMANCE_COLS },
  { suffix: "AgentBySkillsetStat", cols: AGENT_BY_SKILLSET_COLS },
  { suffix: "ApplicationStat", cols: APPLICATION_COLS },
];

const presets: PresetJob[] = [];

// ---- AACC daily (cronExpression1 = 0 5 5 * * ?) ----
for (const t of AACC_TABLES) {
  for (const prefix of ["d", "i"]) {
    const table = `${prefix}${t.suffix}`;
    presets.push({
      key: `aacc_daily_${table}`,
      group: "AACC daily",
      name: `AACC ${table} — yesterday`,
      description:
        prefix === "d"
          ? `Copies yesterday from Cache ${table}. Java inserted only; this job replaces yesterday so a re-run cannot duplicate rows.`
          : `Deletes yesterday in ${table} and reloads the full day (the 15-minute job only covers today).`,
      roles: { source: "aacc", target: "target" },
      job: {
        source_config: { query: aaccQuery(table, t.cols), batchSize: 500 },
        target_config: aaccTarget(table),
        mappings: direct(t.cols),
        load_strategy: "previous_day_replace",
        strategy_config: { anchor: "previous_day", dateColumn: "Timestamp", emptyResultProtection: true },
        schedule_type: "daily",
        cron_expression: "0 5 5 * * *",
        legacy_tracking: legacyLog(table),
      },
    });
  }
}

presets.push({
  key: "aacc_daily_eAgentLoginStat",
  group: "AACC daily",
  name: "AACC eAgentLoginStat — yesterday",
  description: "Yesterday's agent login events plus prevtimestamp (previous event of the same agent, same day) and interval_15_min, as the Java/Python loader computed them.",
  roles: { source: "aacc", target: "target" },
  job: {
    source_config: { query: aaccQuery("eAgentLoginStat", AGENT_LOGIN_COLS), batchSize: 500 },
    target_config: aaccTarget("eAgentLoginStat"),
    mappings: [
      ...direct(AGENT_LOGIN_COLS),
      { source: "Timestamp", target: "prevtimestamp", transforms: [{ op: "lag", args: { partitionBy: ["AgentLogin"], partitionByDate: true } }] },
      { source: "Timestamp", target: "interval_15_min", transforms: [{ op: "floor_minutes", args: { minutes: 15 } }] },
    ],
    load_strategy: "previous_day_replace",
    strategy_config: { anchor: "previous_day", dateColumn: "Timestamp", emptyResultProtection: true },
    schedule_type: "daily",
    cron_expression: "0 5 5 * * *",
    legacy_tracking: legacyLog("eAgentLoginStat"),
  },
});

presets.push({
  key: "aacc_daily_eCSRStat",
  group: "AACC daily",
  name: "AACC eCSRStat — yesterday",
  description: "Deletes yesterday in eCSRStat (by ApplicationStartStamp) and reloads the full day.",
  roles: { source: "aacc", target: "target" },
  job: {
    source_config: { query: aaccQuery("eCSRStat", CSR_COLS, "ApplicationStartStamp"), batchSize: 500 },
    target_config: aaccTarget("eCSRStat"),
    mappings: direct(CSR_COLS),
    load_strategy: "previous_day_replace",
    strategy_config: { anchor: "previous_day", dateColumn: "ApplicationStartStamp", emptyResultProtection: true },
    schedule_type: "daily",
    cron_expression: "0 5 5 * * *",
    legacy_tracking: legacyLog("eCSRStat"),
  },
});

// ---- AACC weekly (Sunday, for the Sunday one week back) and monthly (1st, for the 1st of last month) ----
for (const t of AACC_TABLES) {
  presets.push({
    key: `aacc_weekly_w${t.suffix}`,
    group: "AACC weekly",
    name: `AACC w${t.suffix} — weekly`,
    description: "Runs on Sunday and loads the Sunday one week back (Java: today.minusWeeks(1).with(previousOrSame(SUNDAY))).",
    roles: { source: "aacc", target: "target" },
    job: {
      source_config: { query: aaccQuery(`w${t.suffix}`, t.cols), batchSize: 500 },
      target_config: aaccTarget(`w${t.suffix}`),
      mappings: direct(t.cols),
      load_strategy: "previous_day_replace",
      strategy_config: { anchor: "last_week_sunday", dateColumn: "Timestamp", emptyResultProtection: true },
      schedule_type: "weekly",
      cron_expression: "0 5 5 * * 0",
      legacy_tracking: legacyLog(`w${t.suffix}`),
    },
  });
  presets.push({
    key: `aacc_monthly_m${t.suffix}`,
    group: "AACC monthly",
    name: `AACC m${t.suffix} — monthly`,
    description: "Runs on the 1st and loads the 1st of the previous month.",
    roles: { source: "aacc", target: "target" },
    job: {
      source_config: { query: aaccQuery(`m${t.suffix}`, t.cols), batchSize: 500 },
      target_config: aaccTarget(`m${t.suffix}`),
      mappings: direct(t.cols),
      load_strategy: "previous_day_replace",
      strategy_config: { anchor: "last_month_first", dateColumn: "Timestamp", emptyResultProtection: true },
      schedule_type: "monthly",
      cron_expression: "0 5 5 1 * *",
      legacy_tracking: legacyLog(`m${t.suffix}`),
    },
  });
}

// ---- AACC 15-minute interval (whole current day, delete + insert) ----
for (const t of AACC_TABLES) {
  const table = `i${t.suffix}`;
  presets.push({
    key: `aacc_interval_${table}`,
    group: "AACC 15 minutes",
    name: `AACC ${table} — every 15 min (today)`,
    description: "Every 15 minutes: deletes today's rows and reloads the whole current day in one transaction. Updates JobTableData like IntervalScheduler.",
    roles: { source: "aacc", target: "target" },
    job: {
      source_config: { query: aaccQuery(table, t.cols), batchSize: 500 },
      target_config: aaccTarget(table),
      mappings: direct(t.cols),
      load_strategy: "current_day_replace",
      strategy_config: { dateColumn: "Timestamp", emptyResultProtection: true },
      schedule_type: "every_15_min",
      cron_expression: "0 */15 * * * *",
      legacy_tracking: { enabled: true, schema: "dbo", jobTableName: table, profile: "interval", writeJobTable: true, writeDataMovementLog: false },
    },
  });
}

presets.push({
  key: "aacc_5min_eCSRStat",
  group: "AACC 5 minutes",
  name: "AACC eCSRStat — every 5 min (today)",
  description: "Every 5 minutes: replaces today's eCSRStat rows (ApplicationStartStamp). JobTableData key eCSRStat_5min.",
  roles: { source: "aacc", target: "target" },
  job: {
    source_config: { query: `SELECT * FROM eCSRStat WHERE ${ts("ApplicationStartStamp")}`, batchSize: 500 },
    target_config: aaccTarget("eCSRStat"),
    mappings: [], // all source columns, matched by name (Java copied SELECT *)
    load_strategy: "current_day_replace",
    strategy_config: { dateColumn: "ApplicationStartStamp", emptyResultProtection: true },
    schedule_type: "every_5_min",
    cron_expression: "0 */5 * * * *",
    legacy_tracking: { enabled: true, schema: "dbo", jobTableName: "eCSRStat_5min", profile: "interval", writeJobTable: true, writeDataMovementLog: false },
  },
});

// ---- Call Reason (customer_journey → ct_callreason_details) ----
const callReasonRules: MappingRule[] = [
  { source: "id", target: "Id", type: "bigint" },
  { source: "from", target: "from" },
  { source: "to", target: "to" },
  { source: "start_time", target: "start_time" },
  { source: "end_time", target: "end_time" },
  { source: "duration", target: "duration", type: "string" },
  { source: "agent_id", target: "agent_id", type: "string" },
  { source: "agent_name", target: "agent_name" },
  { source: "skill_name", target: "skill_name" },
  { source: "contact_reason", target: "contact_reason", transforms: [{ op: "contact_reason", args: { part: "joined" } }] },
  { source: "contact_reason", target: "category", transforms: [{ op: "contact_reason", args: { part: "category" } }] },
  { source: "contact_reason", target: "Primary Disposition", transforms: [{ op: "contact_reason", args: { part: "primary" } }] },
  { source: "contact_reason", target: "Secondary Disposition", transforms: [{ op: "contact_reason", args: { part: "secondary" } }] },
  { source: "contact_reason", target: "QRC", transforms: [{ op: "contact_reason", args: { part: "qrc" } }] },
  { source: "interaction_flow", target: "replied_status", type: "string" },
  { source: "additional_attributes", target: "userSentiment", type: "string" },
  { source: "additional_attributes", target: "crm_id", transforms: [{ op: "json_extract", args: { path: "crm_id" } }] },
  { source: "additional_attributes", target: "pulse_survey_sent", transforms: [{ op: "json_extract", args: { path: "pulse_survey_sent" } }] },
  { source: "chat_transcript", target: "outcome", type: "string" },
  { source: "remarks", target: "remarks" },
  { source: "skill_name", target: "service_group" },
  { source: "channel", target: "channel" },
  { source: "handler", target: "handler" },
  { source: "direction", target: "direction" },
  { source: "duration_seconds", target: "duration_seconds", type: "int" },
  { source: "campaign_name", target: "campaign_name" },
  { source: "contact_id", target: "contact_id", type: "string" },
  { source: "ucid", target: "ucid", type: "string" },
  { source: "supervisor_name", target: "supervisor_name" },
  { source: "UUI", target: "UUI" },
  { source: "ring_duration", target: "ring_duration", type: "int" },
  { source: "closure_reason", target: "closure_reason" },
  { source: "tenant_id", target: "tenant_id", type: "int" },
  { source: "organization_id", target: "organization_id", type: "int" },
  { source: "workspace_id", target: "workspace_id", type: "int" },
  { source: "start_time_unix", target: "start_time_unix", type: "bigint" },
];

const crQuery = "SELECT * FROM customer_journeys WHERE start_time >= {{window_start}} AND start_time < {{window_end}} ORDER BY start_time ASC";
const crTarget = { schema: "dbo", table: "ct_callreason_details", truncateText: true, textDateFormat: "MM/dd/yyyy HH:mm:ss" };

presets.push({
  key: "callreason_5min",
  group: "Call Reason",
  name: "Call Reason details — every 5 min (today)",
  description: "Every 5 minutes: reads today (by the source clock) from customer_journeys, deletes today in ct_callreason_details and inserts with the Call Reason parsing.",
  roles: { source: "journey", target: "target" },
  job: {
    source_config: { query: crQuery, clock: "source", batchSize: 500 },
    target_config: crTarget,
    mappings: callReasonRules,
    load_strategy: "current_day_replace",
    strategy_config: { dateColumn: "start_time", emptyResultProtection: true },
    schedule_type: "every_5_min",
    cron_expression: "0 */5 * * * *",
    legacy_tracking: { enabled: true, schema: "dbo", jobTableName: "ct_callreason_details", profile: "current_day_5min", writeJobTable: true, writeDataMovementLog: false },
  },
});

presets.push({
  key: "callreason_daily",
  group: "Call Reason",
  name: "Call Reason — daily catch-up",
  description: "Loads every finished day from LastMovedDate + 1 up to yesterday (JobTableData key ct_callreason_daily).",
  roles: { source: "journey", target: "target" },
  job: {
    source_config: { query: crQuery, clock: "source", batchSize: 500 },
    target_config: crTarget,
    mappings: callReasonRules,
    load_strategy: "catch_up",
    strategy_config: { dateColumn: "start_time", emptyResultProtection: true, maxCatchUpDays: 31 },
    schedule_type: "daily",
    cron_expression: "0 22 6 * * *",
    legacy_tracking: { enabled: true, schema: "dbo", jobTableName: "ct_callreason_daily", profile: "daily", readWatermark: true, writeJobTable: true, writeDataMovementLog: false },
  },
});

// ---- MOI_DB history copies (catch-up) ----
const historyJob = (key: string, name: string, srcTable: string, tgtTable: string, cron: string): PresetJob => ({
  key,
  group: "History",
  name,
  description: `Copies ${srcTable} day by day from LastMovedDate + 1 to yesterday into ${tgtTable} (delete range, then insert). Creates the table when missing.`,
  roles: { source: "moiDb", target: "target" },
  job: {
    source_config: {
      query: `SELECT * FROM ${srcTable} WHERE [dt_start_time] >= {{window_start}} AND [dt_start_time] < {{window_end}} ORDER BY [dt_start_time] ASC`,
      batchSize: 500,
    },
    target_config: { schema: "dbo", table: tgtTable, createIfMissing: true, truncateText: true },
    mappings: [],
    load_strategy: "catch_up",
    strategy_config: { dateColumn: "dt_start_time", emptyResultProtection: true, maxCatchUpDays: 31 },
    schedule_type: "daily",
    cron_expression: cron,
    legacy_tracking: { enabled: true, schema: "dbo", jobTableName: tgtTable, profile: "daily", readWatermark: true, writeJobTable: true, writeDataMovementLog: true, dataMovementJobId: tgtTable },
  },
});

presets.push(historyJob("call_history", "Call History → ivr_call_history", "call_history", "ivr_call_history", "0 10 6 * * *"));
presets.push(historyJob("transaction_history", "Survey / Transaction History", "Transactionhistory", "Transactionhistory", "0 17 6 * * *"));

// ---- IVR Summary stored procedures ----
presets.push({
  key: "ivr_summary",
  group: "IVR Summary",
  name: "IVR Summary report procedures",
  description: "Runs sp_IVRSumaryReport and sp_IVRSumaryReport_VDN for LastMovedDate + 1 … yesterday, then counts the summary rows (JobTableData key ivr_call_history_summary).",
  roles: { target: "target" },
  job: {
    source_config: {},
    target_config: { schema: "dbo" },
    mappings: [],
    load_strategy: "stored_procedure",
    strategy_config: {
      window: "catch_up",
      procedures: ["sp_IVRSumaryReport", "sp_IVRSumaryReport_VDN"].map((name) => ({
        name,
        params: [
          { value: "{{window_start}}" },
          { value: "{{window_end_inclusive}}" },
          { value: "BIReports" },
          { value: "BIReports" },
          { value: "ivr_call_history" },
        ],
      })),
      countQueries: [
        "SELECT COUNT(*) FROM [dbo].[call_history_summary] WHERE [Date] >= {{window_start}} AND [Date] < {{window_end}}",
        "SELECT COUNT(*) FROM [dbo].[vdn_summary_report] WHERE [Date] >= {{window_start}} AND [Date] < {{window_end}}",
      ],
    },
    schedule_type: "daily",
    cron_expression: "0 13 6 * * *",
    legacy_tracking: { enabled: true, schema: "dbo", jobTableName: "ivr_call_history_summary", profile: "daily", readWatermark: true, writeJobTable: true, writeDataMovementLog: false },
  },
});

export const MOI_PRESETS = presets;

export const listPresets = () =>
  presets.map((p) => ({ key: p.key, group: p.group, name: p.name, description: p.description, roles: p.roles, loadStrategy: p.job.load_strategy, cron: p.job.cron_expression }));

// Creates the selected presets as disabled jobs. Existing jobs with the same name are left alone.
export const installPresets = async (
  input: { keys?: string[] | null; connections: Partial<Record<PresetRole, number>>; targetSchema?: string | null; projectId?: number | null },
  userId: number | null,
) => {
  const chosen = input.keys?.length ? presets.filter((p) => input.keys!.includes(p.key)) : presets;
  const created: string[] = [];
  const skipped: string[] = [];
  for (const p of chosen) {
    const sourceId = p.roles.source ? input.connections[p.roles.source] : null;
    const targetId = input.connections[p.roles.target];
    if ((p.roles.source && !sourceId) || !targetId) {
      skipped.push(`${p.name} (connection for '${!targetId ? p.roles.target : p.roles.source}' not given)`);
      continue;
    }
    const exists = await models.etl_job.findOne({ where: { name: p.name } });
    if (exists) {
      skipped.push(`${p.name} (already exists)`);
      continue;
    }
    const schema = input.targetSchema || "dbo";
    const job = JSON.parse(JSON.stringify(p.job));
    if (job.target_config?.schema) job.target_config.schema = schema;
    if (job.legacy_tracking?.schema) job.legacy_tracking.schema = schema;
    await models.etl_job.create({
      ...job,
      name: p.name,
      description: p.description,
      job_group: p.group,
      project_id: input.projectId ?? null,
      job_type: "query",
      status: "disabled",
      source_connection_id: sourceId || null,
      target_connection_id: targetId,
      max_retries: 0,
      retry_delay_sec: 60,
      timeout_sec: 3600,
      created_by: userId,
      updated_by: userId,
    });
    created.push(p.name);
  }
  return { created, skipped };
};
