import { DataTypes, Sequelize } from "sequelize";

// JSON is stored as TEXT so the same tables work on MSSQL, PostgreSQL and MySQL.
const jsonText = (field: string, fallback: any) => ({
  type: DataTypes.TEXT,
  allowNull: true,
  get(this: any) {
    const raw = this.getDataValue(field);
    if (raw === null || raw === undefined || raw === "") return fallback;
    if (typeof raw !== "string") return raw;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(this: any, value: any) {
    this.setDataValue(
      field,
      value === null || value === undefined ? null : JSON.stringify(value),
    );
  },
});

const base = { timestamps: true, underscored: true };

const EtlModels = (sequelize: Sequelize) => {
  const EtlProject = sequelize.define(
    "etl_project",
    {
      name: { type: DataTypes.STRING(150), allowNull: false, unique: true },
      description: { type: DataTypes.STRING(1000) },
      color: { type: DataTypes.STRING(20) },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    { ...base, tableName: "etl_projects" },
  );

  const EtlConnection = sequelize.define(
    "etl_connection",
    {
      name: { type: DataTypes.STRING(150), allowNull: false },
      project_id: { type: DataTypes.INTEGER },
      type: { type: DataTypes.STRING(30), allowNull: false },
      host: { type: DataTypes.STRING(255) },
      port: { type: DataTypes.INTEGER },
      database_name: { type: DataTypes.STRING(255) },
      username: { type: DataTypes.STRING(255) },
      secret_enc: { type: DataTypes.TEXT },
      options: jsonText("options", {}),
      description: { type: DataTypes.STRING(500) },
      last_test_status: { type: DataTypes.STRING(20) },
      last_test_message: { type: DataTypes.TEXT },
      last_test_at: { type: DataTypes.DATE },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    { ...base, tableName: "etl_connections" },
  );

  const EtlJob = sequelize.define(
    "etl_job",
    {
      name: { type: DataTypes.STRING(150), allowNull: false },
      description: { type: DataTypes.STRING(1000) },
      job_group: { type: DataTypes.STRING(100) },
      project_id: { type: DataTypes.INTEGER },
      status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "draft" },
      job_type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "query" },
      source_connection_id: { type: DataTypes.INTEGER },
      target_connection_id: { type: DataTypes.INTEGER },
      source_config: jsonText("source_config", {}),
      target_config: jsonText("target_config", {}),
      mappings: jsonText("mappings", []),
      load_strategy: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "append" },
      strategy_config: jsonText("strategy_config", {}),
      schedule_type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "manual" },
      cron_expression: { type: DataTypes.STRING(120) },
      timezone: { type: DataTypes.STRING(60) },
      max_retries: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      retry_delay_sec: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 60 },
      timeout_sec: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3600 },
      legacy_tracking: jsonText("legacy_tracking", {}),
      last_run_at: { type: DataTypes.DATE },
      last_status: { type: DataTypes.STRING(20) },
      next_run_at: { type: DataTypes.DATE },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    { ...base, tableName: "etl_jobs" },
  );

  const EtlJobRun = sequelize.define(
    "etl_job_run",
    {
      job_id: { type: DataTypes.INTEGER, allowNull: false },
      job_name: { type: DataTypes.STRING(150) },
      trigger_type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "manual" },
      status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "queued" },
      attempt: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      started_at: { type: DataTypes.DATE },
      finished_at: { type: DataTypes.DATE },
      duration_ms: { type: DataTypes.INTEGER },
      window_start: { type: DataTypes.DATE },
      window_end: { type: DataTypes.DATE },
      rows_extracted: { type: DataTypes.INTEGER, defaultValue: 0 },
      rows_inserted: { type: DataTypes.INTEGER, defaultValue: 0 },
      rows_updated: { type: DataTypes.INTEGER, defaultValue: 0 },
      rows_deleted: { type: DataTypes.INTEGER, defaultValue: 0 },
      rows_failed: { type: DataTypes.INTEGER, defaultValue: 0 },
      file_name: { type: DataTypes.STRING(500) },
      message: { type: DataTypes.TEXT },
      error_message: { type: DataTypes.TEXT },
      worker_id: { type: DataTypes.STRING(120) },
      triggered_by: { type: DataTypes.INTEGER },
    },
    { ...base, tableName: "etl_job_runs" },
  );

  const EtlRunLog = sequelize.define(
    "etl_run_log",
    {
      run_id: { type: DataTypes.INTEGER, allowNull: false },
      level: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "info" },
      message: { type: DataTypes.TEXT, allowNull: false },
      logged_at: { type: DataTypes.DATE, allowNull: false },
    },
    { tableName: "etl_run_logs", timestamps: false, underscored: true },
  );

  const EtlWatermark = sequelize.define(
    "etl_watermark",
    {
      job_id: { type: DataTypes.INTEGER, allowNull: false },
      last_moved_date: { type: DataTypes.DATE },
      last_value: { type: DataTypes.STRING(255) },
      scheduling_date: { type: DataTypes.DATE },
      last_run_date: { type: DataTypes.DATE },
      next_run_date: { type: DataTypes.DATE },
      rows_copied: { type: DataTypes.INTEGER },
    },
    { ...base, tableName: "etl_watermarks" },
  );

  const EtlProcessedFile = sequelize.define(
    "etl_processed_file",
    {
      job_id: { type: DataTypes.INTEGER, allowNull: false },
      run_id: { type: DataTypes.INTEGER },
      file_name: { type: DataTypes.STRING(500), allowNull: false },
      file_hash: { type: DataTypes.STRING(64), allowNull: false },
      file_size: { type: DataTypes.BIGINT },
      status: { type: DataTypes.STRING(20), allowNull: false },
      rows_loaded: { type: DataTypes.INTEGER },
      error_message: { type: DataTypes.TEXT },
      moved_to: { type: DataTypes.STRING(1000) },
      processed_at: { type: DataTypes.DATE },
    },
    { ...base, tableName: "etl_processed_files" },
  );

  const EtlRetentionPolicy = sequelize.define(
    "etl_retention_policy",
    {
      name: { type: DataTypes.STRING(150), allowNull: false },
      connection_id: { type: DataTypes.INTEGER, allowNull: false },
      schema_name: { type: DataTypes.STRING(128) },
      table_name: { type: DataTypes.STRING(128), allowNull: false },
      date_column: { type: DataTypes.STRING(128), allowNull: false },
      text_date_style: { type: DataTypes.STRING(20) },
      retention_days: { type: DataTypes.INTEGER, allowNull: false },
      batch_size: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5000 },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      cron_expression: { type: DataTypes.STRING(120) },
      legacy_config_id: { type: DataTypes.INTEGER },
      last_run_at: { type: DataTypes.DATE },
      last_deleted_count: { type: DataTypes.INTEGER },
      last_status: { type: DataTypes.STRING(20) },
      last_error: { type: DataTypes.TEXT },
      created_by: { type: DataTypes.INTEGER },
      updated_by: { type: DataTypes.INTEGER },
    },
    { ...base, tableName: "etl_retention_policies" },
  );

  return {
    EtlProject,
    EtlConnection,
    EtlJob,
    EtlJobRun,
    EtlRunLog,
    EtlWatermark,
    EtlProcessedFile,
    EtlRetentionPolicy,
  };
};

export default EtlModels;
