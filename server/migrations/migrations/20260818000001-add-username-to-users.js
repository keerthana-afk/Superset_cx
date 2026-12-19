'use strict';

const { columnExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    if (!(await columnExists(queryInterface, Sequelize, 'users', 'username'))) {
      await queryInterface.addColumn('users', 'username', {
        type: Sequelize.STRING,
        allowNull: true,
      });

      // Populate existing users' username with their current email / login id if not set
      await queryInterface.sequelize.query(`
        UPDATE users SET username = email WHERE username IS NULL OR username = '';
      `);
    }
  },

  async down(queryInterface, Sequelize) {
    if (await columnExists(queryInterface, Sequelize, 'users', 'username')) {
      await queryInterface.removeColumn('users', 'username');
    }
  },
};
