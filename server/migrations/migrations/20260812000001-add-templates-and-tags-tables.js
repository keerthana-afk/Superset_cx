'use strict';

const { tableExists } = require('../helpers/migration-utils');

/**
 * Migration to create template_types, templates, template_details, tags, and entity_tags tables.
 * Seeds initial template_types including 'Holiday List' (ID: 11).
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      // 1. template_types
      if (!(await tableExists(queryInterface, Sequelize, 'template_types', transaction))) {
        await queryInterface.createTable(
          'template_types',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            template_type_name: { type: Sequelize.STRING, allowNull: false },
            template_type_desc: { type: Sequelize.TEXT, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        // Seed default template types
        await queryInterface.bulkInsert(
          'template_types',
          [
            { template_type_name: 'Org Structure', template_type_desc: 'Org Structure Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Call Reason', template_type_desc: 'Call Reason Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Canned Messages', template_type_desc: 'Canned Messages Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'SMS Template', template_type_desc: 'SMS Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Email Template', template_type_desc: 'Email Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Not Ready Reason', template_type_desc: 'Not Ready Reason Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Address Book', template_type_desc: 'Address Book Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Attachment Template', template_type_desc: 'Attachment Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Form Template', template_type_desc: 'Form Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Transfer List', template_type_desc: 'Transfer List Template', created_at: new Date(), updated_at: new Date() },
            { template_type_name: 'Holiday List', template_type_desc: 'Holiday List Template', created_at: new Date(), updated_at: new Date() },
          ],
          { transaction }
        );
        console.log('✅ template_types created & seeded');
      }

      // 2. templates
      if (!(await tableExists(queryInterface, Sequelize, 'templates', transaction))) {
        await queryInterface.createTable(
          'templates',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            workspace_id: { type: Sequelize.INTEGER, allowNull: false },
            template_type_id: { type: Sequelize.INTEGER, allowNull: false },
            template_name: { type: Sequelize.STRING, allowNull: false },
            template_data: { type: Sequelize.TEXT, allowNull: false, defaultValue: '{}' },
            template_tags: { type: Sequelize.TEXT, allowNull: false, defaultValue: '{}' },
            template_enabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('templates', ['workspace_id', 'template_type_id'], {
          name: 'idx_templates_workspace_type',
          transaction,
        });
        console.log('✅ templates created');
      }

      // 3. template_details
      if (!(await tableExists(queryInterface, Sequelize, 'template_details', transaction))) {
        await queryInterface.createTable(
          'template_details',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            workspace_id: { type: Sequelize.INTEGER, allowNull: true },
            template_id: { type: Sequelize.INTEGER, allowNull: false },
            template_content_id: { type: Sequelize.STRING, allowNull: false },
            template_content_details: { type: Sequelize.TEXT, allowNull: false, defaultValue: '[]' },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('template_details', ['template_id'], {
          name: 'idx_template_details_template',
          transaction,
        });
        console.log('✅ template_details created');
      }

      // 4. tags
      if (!(await tableExists(queryInterface, Sequelize, 'tags', transaction))) {
        await queryInterface.createTable(
          'tags',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            workspace_id: { type: Sequelize.INTEGER, allowNull: false },
            name: { type: Sequelize.STRING, allowNull: false },
            color: { type: Sequelize.STRING, allowNull: true, defaultValue: '#3b82f6' },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            updated_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );
        console.log('✅ tags created');
      }

      // 5. entity_tags
      if (!(await tableExists(queryInterface, Sequelize, 'entity_tags', transaction))) {
        await queryInterface.createTable(
          'entity_tags',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            tag_id: { type: Sequelize.INTEGER, allowNull: false },
            entity_type: { type: Sequelize.STRING, allowNull: false },
            entity_id: { type: Sequelize.INTEGER, allowNull: false },
            created_by: { type: Sequelize.INTEGER, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        await queryInterface.addIndex('entity_tags', ['entity_type', 'entity_id'], {
          name: 'idx_entity_tags_entity',
          transaction,
        });
        console.log('✅ entity_tags created');
      }

      await transaction.commit();
      console.log('✅ Templates and Tags tables migration complete');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  async down(queryInterface) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      await queryInterface.dropTable('entity_tags', { transaction });
      await queryInterface.dropTable('tags', { transaction });
      await queryInterface.dropTable('template_details', { transaction });
      await queryInterface.dropTable('templates', { transaction });
      await queryInterface.dropTable('template_types', { transaction });
      await transaction.commit();
      console.log('✅ Templates and Tags tables rolled back');
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },
};
