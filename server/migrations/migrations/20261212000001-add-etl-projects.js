"use strict";

const resources = ["etl_jobs", "etl_connections"];
const isProjectKey = key => key.columnName === "project_id" &&
  key.referencedTableName === "etl_projects" && key.referencedColumnName === "id";

module.exports = {
  async up(queryInterface, Sequelize) {
    if (!(await queryInterface.tableExists("etl_projects"))) await queryInterface.createTable("etl_projects", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      name: { type: Sequelize.STRING(150), allowNull: false, unique: true },
      description: { type: Sequelize.STRING(1000) },
      created_by: { type: Sequelize.INTEGER },
      updated_by: { type: Sequelize.INTEGER },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    for (const table of resources) {
      if (!(await queryInterface.describeTable(table)).project_id) {
        await queryInterface.addColumn(table, "project_id", { type: Sequelize.INTEGER, allowNull: true });
      }
      const indexes = await queryInterface.showIndex(table);
      if (!indexes.some(index => index.name === `ix_${table}_project`)) {
        await queryInterface.addIndex(table, ["project_id"], { name: `ix_${table}_project` });
      }
      if ((await queryInterface.getForeignKeyReferencesForTable(table)).some(isProjectKey)) continue;
      await queryInterface.addConstraint(table, {
        fields: ["project_id"],
        type: "foreign key",
        name: `fk_${table}_project`,
        references: { table: "etl_projects", field: "id" },
        onDelete: "NO ACTION",
      });
    }
  },

  async down(queryInterface) {
    for (const table of resources) {
      const keys = await queryInterface.getForeignKeyReferencesForTable(table);
      for (const key of keys.filter(isProjectKey)) {
        await queryInterface.removeConstraint(table, key.constraintName);
      }
      await queryInterface.removeIndex(table, `ix_${table}_project`);
      await queryInterface.removeColumn(table, "project_id");
    }
    await queryInterface.dropTable("etl_projects");
  },
};
