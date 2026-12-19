'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Add internal to the enum
    if (queryInterface.sequelize.getDialect() === 'postgres') { await queryInterface.sequelize.query(`ALTER TYPE "enum_applications_routing_type" ADD VALUE IF NOT EXISTS 'internal';`); }
  },

  down: async (queryInterface, Sequelize) => {
    // Note: removing a value from an enum is complex in Postgres and usually avoided in down migrations
  }
};
