"use strict";

// ETL Scheduler metadata tables. JSON columns are TEXT so the same migration runs on
// MSSQL, PostgreSQL and MySQL (the models parse/serialise them).
module.exports = {
  async up(queryInterface, Sequelize) {
    const ts = {
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    };
    const id = { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false };

    await queryInterface.createTable("etl_connections", {
      id,
      name: { type: Sequelize.STRING(150), allowNull: false },
      type: { type: Sequelize.STRING(30), allowNull: false },
      host: { type: Sequelize.STRING(255) },
      port: { type: Sequelize.INTEGER },
      database_name: { type: Sequelize.STRING(255) },
      username: { type: Sequelize.STRING(255) },
      secret_enc: { type: Sequelize.TEXT },
      options: { type: Sequelize.TEXT },
      description: { type: Sequelize.STRING(500) },
      last_test_status: { type: Sequelize.STRING(20) },
      last_test_message: { type: Sequelize.TEXT },
      last_test_at: { type: Sequelize.DATE },
      created_by: { type: Sequelize.INTEGER },
      updated_by: { type: Sequelize.INTEGER },
      ...ts,
    });

    await queryInterface.createTable("etl_jobs", {
      id,
      name: { type: Sequelize.STRING(150), allowNull: false },
      description: { type: Sequelize.STRING(1000) },
      job_group: { type: Sequelize.STRING(100) },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: "draft" },
      job_type: { type: Sequelize.STRING(20), allowNull: false, defaultValue: "query" },
      source_connection_id: { type: Sequelize.INTEGER },
      target_connection_id: { type: Sequelize.INTEGER },
      source_config: { type: Sequelize.TEXT },
      target_config: { type: Sequelize.TEXT },
      mappings: { type: Sequelize.TEXT },
      load_strategy: { type: Sequelize.STRING(40), allowNull: false, defaultValue: "append" },
      strategy_config: { type: Sequelize.TEXT },
      schedule_type: { type: Sequelize.STRING(20), allowNull: false, defaultValue: "manual" },
      cron_expression: { type: Sequelize.STRING(120) },
      timezone: { type: Sequelize.STRING(60) },
      max_retries: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      retry_delay_sec: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 60 },
      timeout_sec: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 3600 },
      legacy_tracking: { type: Sequelize.TEXT },
      last_run_at: { type: Sequelize.DATE },
      last_status: { type: Sequelize.STRING(20) },
      next_run_at: { type: Sequelize.DATE },
      created_by: { type: Sequelize.INTEGER },
      updated_by: { type: Sequelize.INTEGER },
      ...ts,
    });

    await queryInterface.createTable("etl_job_runs", {
      id,
      job_id: { type: Sequelize.INTEGER, allowNull: false },
      job_name: { type: Sequelize.STRING(150) },
      trigger_type: { type: Sequelize.STRING(20), allowNull: false, defaultValue: "manual" },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: "queued" },
      attempt: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      started_at: { type: Sequelize.DATE },
      finished_at: { type: Sequelize.DATE },
      duration_ms: { type: Sequelize.INTEGER },
      window_start: { type: Sequelize.DATE },
      window_end: { type: Sequelize.DATE },
      rows_extracted: { type: Sequelize.INTEGER, defaultValue: 0 },
      rows_inserted: { type: Sequelize.INTEGER, defaultValue: 0 },
      rows_updated: { type: Sequelize.INTEGER, defaultValue: 0 },
      rows_deleted: { type: Sequelize.INTEGER, defaultValue: 0 },
      rows_failed: { type: Sequelize.INTEGER, defaultValue: 0 },
      file_name: { type: Sequelize.STRING(500) },
      message: { type: Sequelize.TEXT },
      error_message: { type: Sequelize.TEXT },
      worker_id: { type: Sequelize.STRING(120) },
      triggered_by: { type: Sequelize.INTEGER },
      ...ts,
    });
    await queryInterface.addIndex("etl_job_runs", ["job_id", "started_at"], { name: "ix_etl_job_runs_job_started" });
    await queryInterface.addIndex("etl_job_runs", ["status"], { name: "ix_etl_job_runs_status" });
    await queryInterface.addIndex("etl_job_runs", ["created_at"], { name: "ix_etl_job_runs_created" });

    await queryInterface.createTable("etl_run_logs", {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true, allowNull: false },
      run_id: { type: Sequelize.INTEGER, allowNull: false },
      level: { type: Sequelize.STRING(10), allowNull: false, defaultValue: "info" },
      message: { type: Sequelize.TEXT, allowNull: false },
      logged_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex("etl_run_logs", ["run_id"], { name: "ix_etl_run_logs_run" });

    await queryInterface.createTable("etl_watermarks", {
      id,
      job_id: { type: Sequelize.INTEGER, allowNull: false },
      last_moved_date: { type: Sequelize.DATE },
      last_value: { type: Sequelize.STRING(255) },
      scheduling_date: { type: Sequelize.DATE },
      last_run_date: { type: Sequelize.DATE },
      next_run_date: { type: Sequelize.DATE },
      rows_copied: { type: Sequelize.INTEGER },
      ...ts,
    });
    await queryInterface.addIndex("etl_watermarks", ["job_id"], { name: "ux_etl_watermarks_job", unique: true });

    await queryInterface.createTable("etl_processed_files", {
      id,
      job_id: { type: Sequelize.INTEGER, allowNull: false },
      run_id: { type: Sequelize.INTEGER },
      file_name: { type: Sequelize.STRING(500), allowNull: false },
      file_hash: { type: Sequelize.STRING(64), allowNull: false },
      file_size: { type: Sequelize.BIGINT },
      status: { type: Sequelize.STRING(20), allowNull: false },
      rows_loaded: { type: Sequelize.INTEGER },
      error_message: { type: Sequelize.TEXT },
      moved_to: { type: Sequelize.STRING(1000) },
      processed_at: { type: Sequelize.DATE },
      ...ts,
    });
    await queryInterface.addIndex("etl_processed_files", ["job_id", "file_hash"], { name: "ix_etl_files_job_hash" });

    await queryInterface.createTable("etl_retention_policies", {
      id,
      name: { type: Sequelize.STRING(150), allowNull: false },
      connection_id: { type: Sequelize.INTEGER, allowNull: false },
      schema_name: { type: Sequelize.STRING(128) },
      table_name: { type: Sequelize.STRING(128), allowNull: false },
      date_column: { type: Sequelize.STRING(128), allowNull: false },
      text_date_style: { type: Sequelize.STRING(20) },
      retention_days: { type: Sequelize.INTEGER, allowNull: false },
      batch_size: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 5000 },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      cron_expression: { type: Sequelize.STRING(120) },
      legacy_config_id: { type: Sequelize.INTEGER },
      last_run_at: { type: Sequelize.DATE },
      last_deleted_count: { type: Sequelize.INTEGER },
      last_status: { type: Sequelize.STRING(20) },
      last_error: { type: Sequelize.TEXT },
      created_by: { type: Sequelize.INTEGER },
      updated_by: { type: Sequelize.INTEGER },
      ...ts,
    });
  },

  async down(queryInterface) {
    for (const t of [
      "etl_retention_policies",
      "etl_processed_files",
      "etl_watermarks",
      "etl_run_logs",
      "etl_job_runs",
      "etl_jobs",
      "etl_connections",
    ]) {
      await queryInterface.dropTable(t);
    }
  },
};
