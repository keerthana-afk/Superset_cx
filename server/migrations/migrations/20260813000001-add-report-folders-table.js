'use strict';

const { tableExists, columnExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      if (!(await tableExists(queryInterface, Sequelize, 'report_folders', transaction))) {
        await queryInterface.createTable(
          'report_folders',
          {
            id: {
              type: Sequelize.INTEGER,
              autoIncrement: true,
              primaryKey: true,
            },
            name: {
              type: Sequelize.STRING,
              allowNull: false,
            },
            description: {
              type: Sequelize.STRING(1024),
              allowNull: true,
            },
            color: {
              type: Sequelize.STRING(50),
              allowNull: true,
              defaultValue: 'blue',
            },
            folder_type: {
              type: Sequelize.STRING(20),
              allowNull: false,
              defaultValue: 'all',
            },
            dashboard_ids: {
              type: Sequelize.TEXT,
              allowNull: false,
              defaultValue: '[]',
            },
            is_active: {
              type: Sequelize.BOOLEAN,
              allowNull: false,
              defaultValue: true,
            },
            created_by: {
              type: Sequelize.INTEGER,
              allowNull: true,
            },
            updated_by: {
              type: Sequelize.INTEGER,
              allowNull: true,
            },
            created_at: {
              type: Sequelize.DATE,
              allowNull: false,
              defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            updated_at: {
              type: Sequelize.DATE,
              allowNull: false,
              defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            deleted_at: {
              type: Sequelize.DATE,
              allowNull: true,
            },
          },
          { transaction }
        );
      } else {
        // Table exists — check if folder_type column is missing and add it
        if (!(await columnExists(queryInterface, Sequelize, 'report_folders', 'folder_type', transaction))) {
          await queryInterface.addColumn(
            'report_folders',
            'folder_type',
            {
              type: Sequelize.STRING(20),
              allowNull: false,
              defaultValue: 'all',
            },
            { transaction }
          );
        }
        if (await columnExists(queryInterface, Sequelize, 'report_folders', 'icon', transaction)) {
          await queryInterface.removeColumn('report_folders', 'icon', { transaction });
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
      if (await tableExists(queryInterface, Sequelize, 'report_folders', transaction)) {
        await queryInterface.dropTable('report_folders', { transaction });
      }
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  },
};
