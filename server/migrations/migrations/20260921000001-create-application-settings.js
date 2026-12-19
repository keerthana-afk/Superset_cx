'use strict';

const { tableExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // application_settings — stores JSON config blobs for analytics dashboard/view defaults
    if (!(await tableExists(queryInterface, Sequelize, 'application_settings'))) {
      await queryInterface.createTable('application_settings', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        type: { type: Sequelize.STRING, allowNull: false, unique: true },
        config: { type: Sequelize.TEXT('long'), allowNull: true },
        created_by: { type: Sequelize.INTEGER, allowNull: true },
        updated_by: { type: Sequelize.INTEGER, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      });
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('application_settings');
  },
};
