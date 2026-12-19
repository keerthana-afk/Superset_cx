'use strict';

const { tableExists, columnExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      if (await tableExists(queryInterface, Sequelize, 'role_dashboards', transaction)) {
        if (!(await columnExists(queryInterface, Sequelize, 'role_dashboards', 'is_individual', transaction))) {
          await queryInterface.addColumn(
            'role_dashboards',
            'is_individual',
            {
              type: Sequelize.BOOLEAN,
              allowNull: false,
              defaultValue: false,
            },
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
      if (await tableExists(queryInterface, Sequelize, 'role_dashboards', transaction)) {
        if (await columnExists(queryInterface, Sequelize, 'role_dashboards', 'is_individual', transaction)) {
          await queryInterface.removeColumn('role_dashboards', 'is_individual', { transaction });
        }
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },
};
