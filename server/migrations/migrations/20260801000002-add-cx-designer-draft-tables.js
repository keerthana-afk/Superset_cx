'use strict';

const { tableExists } = require('../helpers/migration-utils');

/**
 * Adds the "draft" side of the CX Designer voice workflow tables.
 *
 * These back the fine-grained autosave mutations used inside the canvas
 * editor (saveNodeDraft, saveEdgeDraft, savePageDraft, saveVersionMetaDraft,
 * etc.) so in-progress edits don't touch the published tables
 * (workflow_pages, workflow_nodes, workflow_edges, workflow_globals,
 * workflow_version_meta) until the version is explicitly published /
 * synced. Column shapes match the existing Sequelize models in
 * src/models/cx-designer/workflows/*-draft.ts exactly.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      // ─────────────────────────────────────────────────────────────
      // 1. workflow_pages_draft
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_pages_draft', transaction))) {
        await queryInterface.createTable(
          'workflow_pages_draft',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            page_uuid: { type: Sequelize.STRING, allowNull: false },
            page_name: { type: Sequelize.STRING, allowNull: false },
            page_meta: { type: Sequelize.TEXT, allowNull: true, defaultValue: '{}' },
            flow_id: { type: Sequelize.INTEGER, allowNull: false },
            version_id: { type: Sequelize.INTEGER, allowNull: false },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('workflow_pages_draft', ['flow_id', 'version_id', 'page_uuid'], {
          name: 'idx_workflow_pages_draft_lookup',
          transaction,
        });
        console.log('✅ workflow_pages_draft created');
      }

      // ─────────────────────────────────────────────────────────────
      // 2. workflow_nodes_draft
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_nodes_draft', transaction))) {
        await queryInterface.createTable(
          'workflow_nodes_draft',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            node_uuid: { type: Sequelize.STRING, allowNull: false },
            node_name: { type: Sequelize.STRING, allowNull: false },
            node_json: { type: Sequelize.TEXT, allowNull: true, defaultValue: '{}' },
            page_id: { type: Sequelize.INTEGER, allowNull: false },
            flow_id: { type: Sequelize.INTEGER, allowNull: false },
            version_id: { type: Sequelize.INTEGER, allowNull: false },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('workflow_nodes_draft', ['flow_id', 'version_id', 'page_id', 'node_uuid'], {
          name: 'idx_workflow_nodes_draft_lookup',
          transaction,
        });
        await queryInterface.addIndex('workflow_nodes_draft', ['flow_id', 'version_id', 'page_id'], {
          name: 'idx_workflow_nodes_draft_page',
          transaction,
        });
        console.log('✅ workflow_nodes_draft created');
      }

      // ─────────────────────────────────────────────────────────────
      // 3. workflow_edges_draft
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_edges_draft', transaction))) {
        await queryInterface.createTable(
          'workflow_edges_draft',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            edge_uuid: { type: Sequelize.STRING, allowNull: false },
            edge_label: { type: Sequelize.STRING, allowNull: true },
            edge_json: { type: Sequelize.TEXT, allowNull: true, defaultValue: '{}' },
            page_id: { type: Sequelize.INTEGER, allowNull: false },
            flow_id: { type: Sequelize.INTEGER, allowNull: false },
            version_id: { type: Sequelize.INTEGER, allowNull: false },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('workflow_edges_draft', ['flow_id', 'version_id', 'page_id', 'edge_uuid'], {
          name: 'idx_workflow_edges_draft_lookup',
          transaction,
        });
        await queryInterface.addIndex('workflow_edges_draft', ['flow_id', 'version_id', 'page_id'], {
          name: 'idx_workflow_edges_draft_page',
          transaction,
        });
        console.log('✅ workflow_edges_draft created');
      }

      // ─────────────────────────────────────────────────────────────
      // 4. workflow_globals_draft
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_globals_draft', transaction))) {
        await queryInterface.createTable(
          'workflow_globals_draft',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            flow_id: { type: Sequelize.INTEGER, allowNull: false },
            version_id: { type: Sequelize.INTEGER, allowNull: false },
            globals_json: { type: Sequelize.TEXT, allowNull: false, defaultValue: '{}' },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('workflow_globals_draft', ['flow_id', 'version_id'], {
          name: 'idx_workflow_globals_draft_lookup',
          transaction,
        });
        console.log('✅ workflow_globals_draft created');
      }

      // ─────────────────────────────────────────────────────────────
      // 5. workflow_version_meta_draft
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_version_meta_draft', transaction))) {
        await queryInterface.createTable(
          'workflow_version_meta_draft',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            flow_id: { type: Sequelize.INTEGER, allowNull: false },
            version_id: { type: Sequelize.INTEGER, allowNull: false },
            meta_json: { type: Sequelize.TEXT, allowNull: false, defaultValue: '{}' },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('workflow_version_meta_draft', ['flow_id', 'version_id'], {
          name: 'idx_workflow_version_meta_draft_lookup',
          transaction,
        });
        console.log('✅ workflow_version_meta_draft created');
      }

      await transaction.commit();
      console.log('✅ CX Designer draft tables migration complete');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  async down(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      await queryInterface.dropTable('workflow_version_meta_draft', { transaction });
      await queryInterface.dropTable('workflow_globals_draft', { transaction });
      await queryInterface.dropTable('workflow_edges_draft', { transaction });
      await queryInterface.dropTable('workflow_nodes_draft', { transaction });
      await queryInterface.dropTable('workflow_pages_draft', { transaction });
      await transaction.commit();
      console.log('✅ CX Designer draft tables rolled back');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },
};
