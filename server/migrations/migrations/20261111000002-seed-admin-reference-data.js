'use strict';

/**
 * Runs seeders/index.js once, as part of migrate.
 * The seeder inserts only missing admin, language, and reference rows.
 * SequelizeMeta records this file, so a later server restart does not run it again.
 */
const seeder = require('../seeders');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await seeder.up(queryInterface, Sequelize);
  },

  async down(queryInterface, Sequelize) {
    await seeder.down(queryInterface, Sequelize);
  },
};
