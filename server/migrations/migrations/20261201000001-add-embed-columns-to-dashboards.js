'use strict';

const { tableExists, columnExists } = require('../helpers/migration-utils');

/**
 * Adds the Superset embed columns the dashboards resolver already writes to:
 *  - embedded_uuid   : live Superset EmbeddedDashboard UUID (refreshed on sync / embed)
 *  - allowed_domains : JSON array (stored as TEXT for MSSQL/MySQL/Postgres portability)
 *
 * Without these columns Sequelize silently dropped both fields, so every embed
 * had to re-resolve the UUID and the Embedded Settings screen never showed saved domains.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      if (await tableExists(queryInterface, Sequelize, 'dashboards', transaction)) {
        if (!(await columnExists(queryInterface, Sequelize, 'dashboards', 'embedded_uuid', transaction))) {
          await queryInterface.addColumn(
            'dashboards',
            'embedded_uuid',
            { type: Sequelize.STRING(255), allowNull: true },
            { transaction }
          );
        }
        if (!(await columnExists(queryInterface, Sequelize, 'dashboards', 'allowed_domains', transaction))) {
          await queryInterface.addColumn(
            'dashboards',
            'allowed_domains',
            { type: Sequelize.TEXT, allowNull: true },
            { transaction }
          );
        }
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      if (await columnExists(queryInterface, Sequelize, 'dashboards', 'allowed_domains', transaction)) {
        await queryInterface.removeColumn('dashboards', 'allowed_domains', { transaction });
      }
      if (await columnExists(queryInterface, Sequelize, 'dashboards', 'embedded_uuid', transaction)) {
        await queryInterface.removeColumn('dashboards', 'embedded_uuid', { transaction });
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },
};
