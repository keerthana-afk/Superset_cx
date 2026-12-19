'use strict';

const { tableExists, columnExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      // ─────────────────────────────────────────────────────────────
      // 1. workflow_types  (seed: Voice only)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_types', transaction))) {
        await queryInterface.createTable(
          'workflow_types',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING, allowNull: false },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        const now = new Date();
        await queryInterface.bulkInsert(
          'workflow_types',
          [{ name: 'Voice', created_by: null, updated_by: null, created_at: now, updated_at: now }],
          { transaction }
        );
        console.log('✅ workflow_types created & seeded');
      }

      // ─────────────────────────────────────────────────────────────
      // 2. workflow_groups  (folder/group concept for flows)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_groups', transaction))) {
        await queryInterface.createTable(
          'workflow_groups',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING, allowNull: false },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            deleted_at: { type: Sequelize.DATE, allowNull: true },
          },
          { transaction }
        );

        const now = new Date();
        await queryInterface.bulkInsert(
          'workflow_groups',
          [{ name: 'Main Flows', created_by: null, updated_by: null, created_at: now, updated_at: now, deleted_at: null }],
          { transaction }
        );
        console.log('✅ workflow_groups created & seeded');
      }

      // ─────────────────────────────────────────────────────────────
      // 3. workflow_flows  (the actual IVR call-flow definition)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_flows', transaction))) {
        await queryInterface.createTable(
          'workflow_flows',
          {
            flow_id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            flow_name: { type: Sequelize.STRING, allowNull: false },
            group_id: { type: Sequelize.INTEGER, allowNull: true },
            workflow_type_id: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
            status: { type: Sequelize.STRING, allowNull: true, defaultValue: 'draft' },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            deleted_at: { type: Sequelize.DATE, allowNull: true },
          },
          { transaction }
        );
        console.log('✅ workflow_flows created');
      }

      // ─────────────────────────────────────────────────────────────
      // 4. workflow_versions  (versioned snapshots of a flow)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_versions', transaction))) {
        await queryInterface.createTable(
          'workflow_versions',
          {
            version_id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            flow_id_pk: { type: Sequelize.INTEGER, allowNull: false },
            version_name: { type: Sequelize.STRING, allowNull: false },
            json_data: { type: Sequelize.TEXT, allowNull: true },
            ivr_json: { type: Sequelize.TEXT, allowNull: true },
            is_current: { type: Sequelize.BOOLEAN, defaultValue: false },
            status: { type: Sequelize.STRING(20), defaultValue: 'draft' },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            deleted_at: { type: Sequelize.DATE, allowNull: true },
          },
          { transaction }
        );

        await queryInterface.addIndex('workflow_versions', ['flow_id_pk', 'is_current'], {
          name: 'idx_workflow_versions_current',
          transaction,
        });
        await queryInterface.addIndex('workflow_versions', ['flow_id_pk', 'status'], {
          name: 'idx_workflow_versions_status',
          transaction,
        });
        console.log('✅ workflow_versions created');
      }

      // ─────────────────────────────────────────────────────────────
      // 5. workflow_version_meta  (immutable snapshot metadata)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_version_meta', transaction))) {
        await queryInterface.createTable(
          'workflow_version_meta',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            flow_id: { type: Sequelize.INTEGER, allowNull: false },
            version_id: { type: Sequelize.INTEGER, allowNull: false },
            meta_json: { type: Sequelize.TEXT, allowNull: false, defaultValue: '{}' },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );
        console.log('✅ workflow_version_meta created');
      }

      // ─────────────────────────────────────────────────────────────
      // 6. workflow_pages  (canvas pages/tabs within a version)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_pages', transaction))) {
        await queryInterface.createTable(
          'workflow_pages',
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

        await queryInterface.addIndex('workflow_pages', ['flow_id', 'version_id', 'page_uuid'], {
          name: 'idx_workflow_pages_lookup',
          transaction,
        });
        console.log('✅ workflow_pages created');
      }

      // ─────────────────────────────────────────────────────────────
      // 7. workflow_nodes  (individual blocks on the canvas)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_nodes', transaction))) {
        await queryInterface.createTable(
          'workflow_nodes',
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

        await queryInterface.addIndex('workflow_nodes', ['flow_id', 'version_id', 'page_id', 'node_uuid'], {
          name: 'idx_workflow_nodes_lookup',
          transaction,
        });
        await queryInterface.addIndex('workflow_nodes', ['flow_id', 'version_id', 'page_id'], {
          name: 'idx_workflow_nodes_page',
          transaction,
        });
        console.log('✅ workflow_nodes created');
      }

      // ─────────────────────────────────────────────────────────────
      // 8. workflow_edges  (connections/arrows between nodes)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_edges', transaction))) {
        await queryInterface.createTable(
          'workflow_edges',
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

        await queryInterface.addIndex('workflow_edges', ['flow_id', 'version_id', 'page_id', 'edge_uuid'], {
          name: 'idx_workflow_edges_lookup',
          transaction,
        });
        await queryInterface.addIndex('workflow_edges', ['flow_id', 'version_id', 'page_id'], {
          name: 'idx_workflow_edges_page',
          transaction,
        });
        console.log('✅ workflow_edges created');
      }

      // ─────────────────────────────────────────────────────────────
      // 9. workflow_globals  (global variables per flow version)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'workflow_globals', transaction))) {
        await queryInterface.createTable(
          'workflow_globals',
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
        console.log('✅ workflow_globals created');
      }

      // ─────────────────────────────────────────────────────────────
      // 10. node_dictionaries  (system-wide node type library)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'node_dictionaries', transaction))) {
        await queryInterface.createTable(
          'node_dictionaries',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING, allowNull: false },
            type: { type: Sequelize.STRING, allowNull: false },
            content: { type: Sequelize.TEXT, allowNull: false, defaultValue: '[]' },
            channel: { type: Sequelize.STRING(20), allowNull: true },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            deleted_at: { type: Sequelize.DATE, allowNull: true },
          },
          { transaction }
        );

        // Seed default voice node types
        const now = new Date();
        const voiceNodes = [
          { name: 'Play Audio', type: 'playAudio', channel: 'voice', content: JSON.stringify({ audio_file_id: null, tts_text: null }), created_at: now, updated_at: now },
          { name: 'Get DTMF Input', type: 'getDTMF', channel: 'voice', content: JSON.stringify({ timeout: 5, max_digits: 1, retries: 3, term_char: '#' }), created_at: now, updated_at: now },
          { name: 'Transfer to Skill', type: 'transferToSkill', channel: 'voice', content: JSON.stringify({ skill_id: null, skill_number: null }), created_at: now, updated_at: now },
          { name: 'Collect Digits', type: 'collectDigits', channel: 'voice', content: JSON.stringify({ timeout: 10, max_digits: 10, min_digits: 1 }), created_at: now, updated_at: now },
          { name: 'Condition / Branch', type: 'condition', channel: 'voice', content: JSON.stringify({ variable: null, operator: 'equals', value: null }), created_at: now, updated_at: now },
          { name: 'Set Variable', type: 'setVariable', channel: 'voice', content: JSON.stringify({ variable: null, value: null }), created_at: now, updated_at: now },
          { name: 'Hang Up', type: 'hangup', channel: 'voice', content: JSON.stringify({}), created_at: now, updated_at: now },
          { name: 'Callback', type: 'callback', channel: 'voice', content: JSON.stringify({ callback_id: null }), created_at: now, updated_at: now },
          { name: 'Announcement', type: 'announcement', channel: 'voice', content: JSON.stringify({ audio_file_id: null, interruptible: false }), created_at: now, updated_at: now },
          { name: 'Transfer to VDN', type: 'transferToVDN', channel: 'voice', content: JSON.stringify({ vdn_number: null }), created_at: now, updated_at: now },
          { name: 'Wait / Music on Hold', type: 'waitMOH', channel: 'voice', content: JSON.stringify({ audio_file_id: null, duration_sec: 30 }), created_at: now, updated_at: now },
          { name: 'Start', type: 'start', channel: 'voice', content: JSON.stringify({}), created_at: now, updated_at: now },
          { name: 'End', type: 'end', channel: 'voice', content: JSON.stringify({}), created_at: now, updated_at: now },
        ];

        await queryInterface.bulkInsert('node_dictionaries', voiceNodes, { transaction });
        console.log('✅ node_dictionaries created & seeded with voice nodes');
      }

      // ─────────────────────────────────────────────────────────────
      // 11. node_properties  (configurable property schema per node type)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'node_properties', transaction))) {
        await queryInterface.createTable(
          'node_properties',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            property: { type: Sequelize.STRING, allowNull: false },
            property_type: { type: Sequelize.STRING, allowNull: true },
            property_label: { type: Sequelize.STRING, allowNull: true },
            property_data_type: { type: Sequelize.STRING, allowNull: true },
            property_value: { type: Sequelize.STRING, allowNull: true },
            property_description: { type: Sequelize.TEXT, allowNull: true },
            channel: { type: Sequelize.STRING(20), allowNull: true },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            deleted_at: { type: Sequelize.DATE, allowNull: true },
          },
          { transaction }
        );

        // Seed common voice node properties
        const now = new Date();
        const props = [
          { property: 'audio_file_id', property_type: 'select', property_label: 'Audio File', property_data_type: 'integer', property_value: null, property_description: 'Select a pre-recorded audio file', channel: 'voice', created_at: now, updated_at: now },
          { property: 'tts_text', property_type: 'textarea', property_label: 'TTS Text', property_data_type: 'string', property_value: null, property_description: 'Text to synthesise as speech', channel: 'voice', created_at: now, updated_at: now },
          { property: 'timeout', property_type: 'input', property_label: 'Timeout (seconds)', property_data_type: 'integer', property_value: '5', property_description: 'Seconds to wait for caller input', channel: 'voice', created_at: now, updated_at: now },
          { property: 'max_digits', property_type: 'input', property_label: 'Max Digits', property_data_type: 'integer', property_value: '1', property_description: 'Maximum number of DTMF digits to collect', channel: 'voice', created_at: now, updated_at: now },
          { property: 'retries', property_type: 'input', property_label: 'Retries', property_data_type: 'integer', property_value: '3', property_description: 'Number of retry attempts on no input', channel: 'voice', created_at: now, updated_at: now },
          { property: 'skill_id', property_type: 'select', property_label: 'Skill', property_data_type: 'integer', property_value: null, property_description: 'Target routing skill (Avaya VDN)', channel: 'voice', created_at: now, updated_at: now },
          { property: 'vdn_number', property_type: 'input', property_label: 'VDN Number', property_data_type: 'string', property_value: null, property_description: 'Direct VDN/extension to transfer to', channel: 'voice', created_at: now, updated_at: now },
          { property: 'variable', property_type: 'input', property_label: 'Variable Name', property_data_type: 'string', property_value: null, property_description: 'IVR session variable name', channel: 'voice', created_at: now, updated_at: now },
          { property: 'interruptible', property_type: 'toggle', property_label: 'Interruptible', property_data_type: 'boolean', property_value: 'false', property_description: 'Allow caller to interrupt audio with DTMF', channel: 'voice', created_at: now, updated_at: now },
          { property: 'callback_id', property_type: 'select', property_label: 'Callback Config', property_data_type: 'integer', property_value: null, property_description: 'Callback schedule configuration', channel: 'voice', created_at: now, updated_at: now },
        ];

        await queryInterface.bulkInsert('node_properties', props, { transaction });
        console.log('✅ node_properties created & seeded');
      }

      // ─────────────────────────────────────────────────────────────
      // 12. system_audio_types  (audio format config registry)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'system_audio_types', transaction))) {
        await queryInterface.createTable(
          'system_audio_types',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            format: { type: Sequelize.STRING, allowNull: false },
            configs: { type: Sequelize.TEXT, allowNull: true },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        const now = new Date();
        await queryInterface.bulkInsert(
          'system_audio_types',
          [
            { format: 'wav', configs: JSON.stringify({ sample_rate: 8000, bit_depth: 16, channels: 1 }), created_at: now, updated_at: now },
            { format: 'mp3', configs: JSON.stringify({ bit_rate: '64k' }), created_at: now, updated_at: now },
            { format: 'ulaw', configs: JSON.stringify({ sample_rate: 8000 }), created_at: now, updated_at: now },
          ],
          { transaction }
        );
        console.log('✅ system_audio_types created & seeded');
      }

      // ─────────────────────────────────────────────────────────────
      // 13. skill_profiles  (routing behaviour template)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'skill_profiles', transaction))) {
        await queryInterface.createTable(
          'skill_profiles',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING, allowNull: false, unique: true },
            config: { type: Sequelize.TEXT, allowNull: false, defaultValue: '{}' },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        const now = new Date();
        await queryInterface.bulkInsert(
          'skill_profiles',
          [
            {
              name: 'Standard Voice Routing',
              config: JSON.stringify({ priority: 1, max_wait_time: 300, overflow_skill_id: null, announcement_interval: 60 }),
              created_at: now,
              updated_at: now,
            },
          ],
          { transaction }
        );
        console.log('✅ skill_profiles created & seeded');
      }

      // ─────────────────────────────────────────────────────────────
      // 14. skills  (Avaya VDN / hunt-group routing targets)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'skills', transaction))) {
        await queryInterface.createTable(
          'skills',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING, allowNull: false },
            number: { type: Sequelize.STRING, allowNull: false, unique: true },
            workflow_type_id: { type: Sequelize.INTEGER, allowNull: true, defaultValue: 1 },
            skill_profile_id: { type: Sequelize.INTEGER, allowNull: false },
            skill_id: { type: Sequelize.STRING, allowNull: true, defaultValue: null },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );
        console.log('✅ skills created');
      }

      // ─────────────────────────────────────────────────────────────
      // 15. agent_skill_mappings  (agent ↔ skill tier/weight)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'agent_skill_mappings', transaction))) {
        await queryInterface.createTable(
          'agent_skill_mappings',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            user_id: { type: Sequelize.INTEGER, allowNull: false },
            skill_id: { type: Sequelize.INTEGER, allowNull: false },
            tier: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
            weight: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );
        console.log('✅ agent_skill_mappings created');
      }

      // ─────────────────────────────────────────────────────────────
      // 16. skill_groups  (logical grouping of skills)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'skill_groups', transaction))) {
        await queryInterface.createTable(
          'skill_groups',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            group_name: { type: Sequelize.STRING, allowNull: false, unique: true },
            group_description: { type: Sequelize.TEXT, allowNull: true },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );
        console.log('✅ skill_groups created');
      }

      // ─────────────────────────────────────────────────────────────
      // 17. skill_group_skills  (many-to-many: skills ↔ skill_groups)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'skill_group_skills', transaction))) {
        await queryInterface.createTable(
          'skill_group_skills',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            group_id: { type: Sequelize.INTEGER, allowNull: false },
            skill_id: { type: Sequelize.INTEGER, allowNull: false },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('skill_group_skills', ['group_id', 'skill_id'], {
          name: 'idx_skill_group_skills_unique',
          unique: true,
          transaction,
        });
        console.log('✅ skill_group_skills created');
      }

      // ─────────────────────────────────────────────────────────────
      // 18. callbacks  (callback scheduling configuration)
      // ─────────────────────────────────────────────────────────────
      if (!(await tableExists(queryInterface, Sequelize, 'callbacks', transaction))) {
        await queryInterface.createTable(
          'callbacks',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            callback_name: { type: Sequelize.STRING(100), allowNull: false, unique: true },
            config: { type: Sequelize.TEXT, allowNull: true, defaultValue: '[]' },
            max_call_tries: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 3 },
            window_timezone: { type: Sequelize.STRING(50), allowNull: false, defaultValue: 'Asia/Colombo' },
            call_interval_sec: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 300 },
            out_of_window: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'reschedule' },
            is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
            outbound_caller_id: { type: Sequelize.STRING(30), allowNull: true },
            callback_date: { type: Sequelize.TEXT, allowNull: true, defaultValue: '[]' },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );
        console.log('✅ callbacks created');
      }

      await transaction.commit();
      console.log('\n🎉 CX Designer voice tables migration completed successfully!\n');
      console.log('Tables created:');
      console.log('  Workflows  : workflow_types, workflow_groups, workflow_flows, workflow_versions,');
      console.log('               workflow_version_meta, workflow_pages, workflow_nodes, workflow_edges, workflow_globals');
      console.log('  Node Config: node_dictionaries, node_properties');
      console.log('  Audio      : system_audio_types');
      console.log('  Skills     : skill_profiles, skills, agent_skill_mappings, skill_groups, skill_group_skills');
      console.log('  Callbacks  : callbacks');
    } catch (error) {
      await transaction.rollback();
      console.error('❌ CX Designer migration failed:', error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      // Drop in reverse dependency order
      await queryInterface.dropTable('callbacks', { transaction });
      await queryInterface.dropTable('skill_group_skills', { transaction });
      await queryInterface.dropTable('skill_groups', { transaction });
      await queryInterface.dropTable('agent_skill_mappings', { transaction });
      await queryInterface.dropTable('skills', { transaction });
      await queryInterface.dropTable('skill_profiles', { transaction });
      await queryInterface.dropTable('system_audio_types', { transaction });
      await queryInterface.dropTable('node_properties', { transaction });
      await queryInterface.dropTable('node_dictionaries', { transaction });
      await queryInterface.dropTable('workflow_globals', { transaction });
      await queryInterface.dropTable('workflow_edges', { transaction });
      await queryInterface.dropTable('workflow_nodes', { transaction });
      await queryInterface.dropTable('workflow_pages', { transaction });
      await queryInterface.dropTable('workflow_version_meta', { transaction });
      await queryInterface.dropTable('workflow_versions', { transaction });
      await queryInterface.dropTable('workflow_flows', { transaction });
      await queryInterface.dropTable('workflow_groups', { transaction });
      await queryInterface.dropTable('workflow_types', { transaction });
      await transaction.commit();
      console.log('✅ CX Designer voice tables rolled back');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },
};
