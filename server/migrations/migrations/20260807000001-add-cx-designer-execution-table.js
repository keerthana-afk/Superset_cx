'use strict';

const { tableExists } = require('../helpers/migration-utils');

/**
 * Adds workflow_executions — backs the CX Designer's "Conversation Preview"
 * (test-chat) feature: one row per test run, updated in place as the
 * visitor progresses through the flow, and read by the toolbar's
 * Execution History drawer. Column shapes match
 * src/models/cx-designer/workflows/workflow-execution.ts exactly.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_executions', transaction))) {
        await queryInterface.createTable(
          'workflow_executions',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            flow_id: { type: Sequelize.INTEGER, allowNull: false },
            flow_version: { type: Sequelize.STRING, allowNull: true },
            session_id: { type: Sequelize.STRING(64), allowNull: false },
            visitor_id: { type: Sequelize.STRING(100), allowNull: true },
            conversation_id: { type: Sequelize.STRING(64), allowNull: true },
            status: { type: Sequelize.STRING(20), allowNull: true, defaultValue: 'STARTED' },
            current_page: { type: Sequelize.STRING(100), allowNull: true },
            current_node: { type: Sequelize.TEXT, allowNull: true },
            waiting_for_input: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
            path: { type: Sequelize.TEXT, allowNull: true, defaultValue: '[]' },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('workflow_executions', ['flow_id'], {
          name: 'idx_workflow_executions_flow',
          transaction,
        });
        await queryInterface.addIndex('workflow_executions', ['session_id'], {
          name: 'idx_workflow_executions_session',
          transaction,
        });
        console.log('✅ workflow_executions created');
      }

      await transaction.commit();
      console.log('✅ CX Designer execution table migration complete');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  async down(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      await queryInterface.dropTable('workflow_executions', { transaction });
      await transaction.commit();
      console.log('✅ CX Designer execution table rolled back');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },
};
