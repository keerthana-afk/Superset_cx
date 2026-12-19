import models from "../../models";
import { connectorFromModel } from "../connectors";
import { assertIdentifier, normalizeName } from "../connectors/sql-common";
import { ColumnInfo, Loader, TableRef } from "../types";
import { addDays, startOfDay } from "../util/dates";
import { describeError } from "./run-context";

/*
 Port of the Java DataRetentionService:
   cutoff = today - retention_days; DELETE TOP (batch) ... WHERE date < cutoff, repeated until nothing is left.
   Text date columns are converted (TRY_CONVERT(datetime, col, 101) on SQL Server).
*/

const MAX_LOOPS = 100000;

const dateExpr = (loader: Loader, col: ColumnInfo, style?: string | null) => {
  const c = loader.quote(col.name);
  if (col.kind !== "text") return c;
  switch (loader.dialect) {
    case "mssql":
      return `TRY_CONVERT(datetime2, ${c}, ${Number(style) || 101})`;
    case "postgres":
      return `to_timestamp(${c}, '${(style && style !== "101" ? style : "MM/DD/YYYY HH24:MI:SS").replace(/'/g, "''")}')`;
    case "mysql":
      return `STR_TO_DATE(${c}, '${(style && style !== "101" ? style : "%m/%d/%Y %H:%i:%s").replace(/'/g, "''")}')`;
    default:
      return c;
  }
};

const batchDeleteSql = (loader: Loader, ref: TableRef, expr: string, batch: number) => {
  const t = loader.qualified(ref);
  const p = loader.placeholder(1);
  switch (loader.dialect) {
    case "mssql":
      return `DELETE TOP (${batch}) FROM ${t} WHERE ${expr} < ${p}`;
    case "postgres":
      return `DELETE FROM ${t} WHERE ctid IN (SELECT ctid FROM ${t} WHERE ${expr} < ${p} LIMIT ${batch})`;
    case "mysql":
      return `DELETE FROM ${t} WHERE ${expr} < ${p} LIMIT ${batch}`;
    default:
      throw new Error(`Retention is not supported for ${loader.dialect}`);
  }
};

export const retentionCutoff = (days: number, now = new Date()) => addDays(startOfDay(now), -Math.max(1, Math.floor(days)));

const openPolicy = async (policy: any) => {
  const conn: any = await models.etl_connection.findByPk(policy.connection_id);
  if (!conn) throw new Error("Connection not found");
  const connector = connectorFromModel(conn);
  if (!connector.openLoader) throw new Error(`Retention is not available for ${conn.type} connections`);
  const loader = await connector.openLoader();
  const ref: TableRef = {
    schema: policy.schema_name ? assertIdentifier(policy.schema_name, "schema") : null,
    table: assertIdentifier(policy.table_name, "table name"),
  };
  const cols = await loader.getColumns(ref);
  if (!cols.length && loader.dialect !== "mongodb") throw new Error(`Table ${loader.qualified(ref)} not found`);
  const col =
    cols.find((c) => normalizeName(c.name) === normalizeName(policy.date_column)) ||
    (loader.dialect === "mongodb" ? ({ name: policy.date_column, dataType: "date", kind: "datetime" } as ColumnInfo) : null);
  if (!col) throw new Error(`Column '${policy.date_column}' not found in ${loader.qualified(ref)}`);
  return { connector, loader, ref, col };
};

export const previewRetention = async (policy: any) => {
  const { connector, loader, ref, col } = await openPolicy(policy);
  try {
    const cutoff = retentionCutoff(policy.retention_days);
    const rows = await loader.countWindow(ref, col, new Date(1900, 0, 1), cutoff, policy.text_date_style);
    const total = await loader.countAll(ref);
    return { cutoff, rowsToDelete: rows, totalRows: total, textDate: col.kind === "text" };
  } finally {
    await connector.close().catch(() => undefined);
  }
};

export const runRetention = async (policyId: number, opts: { dryRun?: boolean } = {}) => {
  const policy: any = await models.etl_retention_policy.findByPk(policyId);
  if (!policy) throw new Error(`Retention policy #${policyId} not found`);
  const started = new Date();
  let deleted = 0;
  try {
    const { connector, loader, ref, col } = await openPolicy(policy);
    try {
      const cutoff = retentionCutoff(policy.retention_days);
      if (opts.dryRun) {
        const n = await loader.countWindow(ref, col, new Date(1900, 0, 1), cutoff, policy.text_date_style);
        return { status: "dry_run", deleted: 0, wouldDelete: n, cutoff, error: null };
      }
      const batch = Math.min(100000, Math.max(100, Number(policy.batch_size) || 5000));
      if (loader.dialect === "mongodb") {
        deleted = await loader.deleteWindow(ref, col, new Date(0), cutoff);
      } else {
        const sqlText = batchDeleteSql(loader, ref, dateExpr(loader, col, policy.text_date_style), batch);
        // Each batch commits on its own (autocommit) to keep the log and locks small.
        for (let i = 0; i < MAX_LOOPS; i++) {
          const r = await loader.exec(sqlText, [cutoff]);
          deleted += r.rowsAffected;
          if (r.rowsAffected < batch) break;
        }
      }
      await policy.update({ last_run_at: started, last_deleted_count: deleted, last_status: "success", last_error: null });
      await writeBackLegacy(loader, policy, started, deleted, "SUCCESS", null);
      return { status: "success", deleted, wouldDelete: null, cutoff, error: null };
    } finally {
      await connector.close().catch(() => undefined);
    }
  } catch (e) {
    const err = describeError(e);
    await policy.update({ last_run_at: started, last_deleted_count: deleted, last_status: "failed", last_error: err.slice(0, 4000) });
    return { status: "failed", deleted, wouldDelete: null, cutoff: null, error: err };
  }
};

// Keeps dbo.data_retention_config in step for policies imported from the Java job.
const writeBackLegacy = async (loader: Loader, policy: any, at: Date, deleted: number, status: string, error: string | null) => {
  if (!policy.legacy_config_id || loader.dialect !== "mssql") return;
  try {
    await loader.exec(
      `UPDATE dbo.data_retention_config SET last_run_at = @p1, last_run_deleted_count = @p2, last_run_status = @p3, last_run_error = @p4 WHERE config_id = @p5`,
      [at, deleted, status, error, policy.legacy_config_id],
    );
  } catch {
    /* table may not exist on this connection */
  }
};

// Reads dbo.data_retention_config from a SQL Server connection and creates matching policies (inactive).
export const importLegacyRetention = async (connectionId: number, userId: number | null) => {
  const conn: any = await models.etl_connection.findByPk(connectionId);
  if (!conn) throw new Error("Connection not found");
  if (conn.type !== "mssql") throw new Error("data_retention_config import needs a SQL Server connection");
  const connector = connectorFromModel(conn);
  try {
    const loader = await connector.openLoader!();
    const r = await loader.exec(
      "SELECT config_id, table_name, date_column, retention_days, is_active, batch_size FROM dbo.data_retention_config ORDER BY config_id",
    );
    let created = 0;
    for (const row of r.rows) {
      const exists = await models.etl_retention_policy.findOne({ where: { connection_id: connectionId, legacy_config_id: row.config_id } });
      if (exists) continue;
      const [schema, table] = String(row.table_name).includes(".") ? String(row.table_name).split(".", 2) : [null, String(row.table_name)];
      await models.etl_retention_policy.create({
        name: `${row.table_name} (${row.retention_days} days)`,
        connection_id: connectionId,
        schema_name: schema ? schema.replace(/[[\]]/g, "") : null,
        table_name: table.replace(/[[\]]/g, ""),
        date_column: row.date_column,
        retention_days: row.retention_days,
        batch_size: row.batch_size || 5000,
        is_active: false, // never activated automatically; the Java job may still own it
        cron_expression: "0 5 6 * * *",
        legacy_config_id: row.config_id,
        created_by: userId,
        updated_by: userId,
      });
      created++;
    }
    return { found: r.rows.length, created };
  } finally {
    await connector.close().catch(() => undefined);
  }
};
