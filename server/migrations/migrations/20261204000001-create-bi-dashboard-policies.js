"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("bi_dashboard_policies", {
      dashboard_uuid: { type: Sequelize.STRING(36), primaryKey: true, allowNull: false },
      grants: { type: Sequelize.TEXT, allowNull: false },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("bi_dashboard_policies");
  },
};
