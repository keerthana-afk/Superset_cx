'use strict';

const { columnExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Only remove column if it exists
    if (await columnExists(queryInterface, Sequelize, 'audio_files', 'is_active')) {
      await queryInterface.removeColumn('audio_files', 'is_active');
    }
  },

  async down(queryInterface, Sequelize) {
    // Re-add the column in case of rollback
    if (!(await columnExists(queryInterface, Sequelize, 'audio_files', 'is_active'))) {
      await queryInterface.addColumn('audio_files', 'is_active', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      });
    }
  },
};
