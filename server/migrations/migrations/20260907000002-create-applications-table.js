'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('applications', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      app_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      flow_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'workflow_flows', key: 'flow_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      version_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'workflow_versions', key: 'version_id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      routing_type: {
        type: Sequelize.ENUM('application'),
        allowNull: false,
        defaultValue: 'application',
      },
      app_enabled: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      od_middleware_pool_id: {
        // The poolId (UUID) from the Application Server's serverPools config
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      dnis: {
        // Array of DNIS strings/ranges e.g. ["1001", "1010-1020"]
        type: Sequelize.TEXT,
        allowNull: false,
        defaultValue: '[]',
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
      created_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
      updated_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        defaultValue: null,
      },
    });

    // Index for fast DNIS lookups
    await queryInterface.addIndex('applications', ['app_name']);
    await queryInterface.addIndex('applications', ['app_enabled']);
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('applications');
  },
};
