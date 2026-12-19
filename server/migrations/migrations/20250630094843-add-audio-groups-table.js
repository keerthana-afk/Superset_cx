'use strict';

const { tableExists, columnExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      // 1. Create audio_groups table only if it doesn't exist
      const audioGroupsExisted = await tableExists(queryInterface, Sequelize, 'audio_groups', transaction);
      if (!audioGroupsExisted) {
        await queryInterface.createTable(
          'audio_groups',
          {
            id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
            name: { type: Sequelize.STRING, allowNull: false, unique: true },
            created_by: Sequelize.INTEGER,
            updated_by: Sequelize.INTEGER,
            created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
            updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
          },
          { transaction }
        );

        // 2. Insert default audio groups ('IVRFlowPrompts', 'QueueFlowPrompts', 'General')
        const [superAdmin] = await queryInterface.sequelize.query(
          `SELECT id FROM users WHERE email = 'svc_avaya'`,
          { type: Sequelize.QueryTypes.SELECT, transaction }
        );
        const now = new Date();
        const defaultAudioGroups = ['IVRFlowPrompts', 'QueueFlowPrompts', 'General'];
        for (const groupName of defaultAudioGroups) {
          await queryInterface.bulkInsert(
            'audio_groups',
            [
              {
                name: groupName,
                created_by: superAdmin ? superAdmin.id : null,
                updated_by: superAdmin ? superAdmin.id : null,
                created_at: now,
                updated_at: now,
              },
            ],
            { transaction }
          );
        }
      }

      // 3. Add audio_group_id to audio_files only if it doesn't already exist
      if (!(await columnExists(queryInterface, Sequelize, 'audio_files', 'audio_group_id', transaction))) {
        await queryInterface.addColumn(
          'audio_files',
          'audio_group_id',
          { type: Sequelize.INTEGER, allowNull: true },
          { transaction }
        );

        const groups = await queryInterface.sequelize.query(
          `SELECT id FROM audio_groups WHERE name = 'General'`,
          { type: Sequelize.QueryTypes.SELECT, transaction }
        );

        if (groups.length > 0) {
          await queryInterface.bulkUpdate(
            'audio_files',
            { audio_group_id: groups[0].id },
            {},
            { transaction }
          );
        }

        await queryInterface.changeColumn(
          'audio_files',
          'audio_group_id',
          { type: Sequelize.INTEGER, allowNull: false },
          { transaction }
        );
      }

      await transaction.commit();
      console.log('✅ audio group migration completed successfully');
    } catch (error) {
      await transaction.rollback();
      console.error('❌ Migration failed:', error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      await queryInterface.removeColumn('audio_files', 'audio_group_id', { transaction });
      await queryInterface.dropTable('audio_groups', { transaction });
      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },
};
