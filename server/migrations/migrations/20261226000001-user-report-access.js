"use strict";
module.exports = {
  async up(q, S) {
    const reference = model => ({
      type: S.INTEGER, references: { model, key: "id" }, onDelete: "CASCADE"
    });
    await q.createTable("user_report_access", {
      id: { type: S.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: { ...reference("users"), allowNull: false },
      folder_id: reference("report_folders"),
      dashboard_id: reference("dashboards")
    });
  },
  async down(q) {
    await q.dropTable("user_report_access");
  }
};
