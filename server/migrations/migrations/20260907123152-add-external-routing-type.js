'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Add external to the enum
    if (queryInterface.sequelize.getDialect() === 'postgres') { await queryInterface.sequelize.query(`ALTER TYPE "enum_applications_routing_type" ADD VALUE IF NOT EXISTS 'external';`); }

    // Add application_url column
    await queryInterface.addColumn('applications', 'application_url', {
      type: Sequelize.STRING(500),
      allowNull: true,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('applications', 'application_url');
    // Note: removing a value from an enum is complex in Postgres and usually avoided in down migrations
  }
};
