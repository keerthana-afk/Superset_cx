'use strict';

const { getTableOptions, getJsonType } = require('../migration-helper');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // analytics_dashboard_folders
      await queryInterface.createTable(
        'analytics_dashboard_folders',
        {
          id: {
            allowNull: false,
            autoIncrement: true,
            primaryKey: true,
            type: Sequelize.INTEGER,
          },
          workspace_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
          },
          name: {
            type: Sequelize.STRING,
            allowNull: false,
          },
          description: {
            type: Sequelize.TEXT,
            allowNull: true,
          },
          slide_timer_seconds: {
            type: Sequelize.INTEGER,
            allowNull: true,
            defaultValue: 10,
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
            allowNull: false,
            type: Sequelize.DATE,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          updated_at: {
            allowNull: false,
            type: Sequelize.DATE,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          deleted_at: {
            type: Sequelize.DATE,
            allowNull: true,
          },
        },
        {
          transaction,
          ...getTableOptions(queryInterface),
        },
      );

      // analytics_dashboards
      await queryInterface.createTable(
        'analytics_dashboards',
        {
          id: {
            type: Sequelize.INTEGER,
            autoIncrement: true,
            primaryKey: true,
          },
          workspace_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
          },
          folder_id: {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: {
              model: 'analytics_dashboard_folders',
              key: 'id',
            },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
          },
          name: {
            type: Sequelize.STRING,
            allowNull: false,
          },
          description: {
            type: Sequelize.TEXT,
            allowNull: true,
            defaultValue: null,
          },
          layout_id: {
            type: Sequelize.STRING,
            allowNull: false,
          },
          webhook_connector: {
            type: Sequelize.INTEGER,
            allowNull: true,
            defaultValue: null,
          },
          hide_billboard: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          widgets: {
            type: getJsonType(Sequelize, queryInterface),
            allowNull: true,
            defaultValue: null,
          },
          is_default: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          visibility: {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: 'public',
          },
          status: {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: 'draft',
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          created_by: {
            type: Sequelize.INTEGER,
            allowNull: true,
            defaultValue: null,
          },
          updated_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          updated_by: {
            type: Sequelize.INTEGER,
            allowNull: true,
            defaultValue: null,
          },
          deleted_at: {
            type: Sequelize.DATE,
            allowNull: true,
            defaultValue: null,
          },
        },
        {
          transaction,
          ...getTableOptions(queryInterface),
        },
      );

      // analytics_views
      await queryInterface.createTable(
        'analytics_views',
        {
          id: {
            type: Sequelize.INTEGER,
            autoIncrement: true,
            primaryKey: true,
          },
          workspace_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
          },
          name: {
            type: Sequelize.STRING,
            allowNull: false,
          },
          description: {
            type: Sequelize.TEXT,
            allowNull: true,
            defaultValue: null,
          },
          type_of_view: {
            type: Sequelize.STRING,
            allowNull: false,
          },
          type_of_data: {
            type: Sequelize.STRING,
            allowNull: false,
          },
          campaign_id: {
            type: Sequelize.STRING,
            allowNull: true,
            defaultValue: null,
          },
          measures: {
            type: getJsonType(Sequelize, queryInterface),
            allowNull: true,
            defaultValue: null,
          },
          websocket_connector: {
            type: Sequelize.INTEGER,
            allowNull: true,
            defaultValue: null,
          },
          is_default: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          created_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          created_by: {
            type: Sequelize.INTEGER,
            allowNull: true,
            defaultValue: null,
          },
          updated_at: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
          },
          updated_by: {
            type: Sequelize.INTEGER,
            allowNull: true,
            defaultValue: null,
          },
          deleted_at: {
            type: Sequelize.DATE,
            allowNull: true,
            defaultValue: null,
          },
        },
        {
          transaction,
          ...getTableOptions(queryInterface),
        },
      );

      await transaction.commit();
    } catch (e) {
      await transaction.rollback();
      throw e;
    }
  },

  async down(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      await queryInterface.dropTable('analytics_views', { transaction });
      await queryInterface.dropTable('analytics_dashboards', { transaction });
      await queryInterface.dropTable('analytics_dashboard_folders', { transaction });

      await transaction.commit();
    } catch (e) {
      await transaction.rollback();
      throw e;
    }
  },
};
