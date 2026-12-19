"use strict";

module.exports = {
  async up(q, S) {
    if (await q.tableExists("bi_row_rules")) return;
    await q.createTable("bi_row_rules", {
      id: { type: S.INTEGER, primaryKey: true, autoIncrement: true },
      definition: { type: S.TEXT, allowNull: false },
    });
  },
  async down(q) {
    await q.dropTable("bi_row_rules");
  },
};
