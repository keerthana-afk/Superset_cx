"use strict";

// Folder colour for ETL projects (shown on the project folder cards).
module.exports = {
  async up(queryInterface, Sequelize) {
    if ((await queryInterface.describeTable("etl_projects")).color) return;
    await queryInterface.addColumn("etl_projects", "color", { type: Sequelize.STRING(20), allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("etl_projects", "color");
  },
};
