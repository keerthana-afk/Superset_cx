'use strict';

const { tableExists } = require('../helpers/migration-utils');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    //roles
    if (!(await tableExists(queryInterface, Sequelize, 'roles'))) {
      await queryInterface.createTable('roles', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        name: { type: Sequelize.STRING, allowNull: false },
        permissions: { type: Sequelize.TEXT, allowNull: false },
        is_super_admin: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //users
    if (!(await tableExists(queryInterface, Sequelize, 'users'))) {
      await queryInterface.createTable('users', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        first_name: { type: Sequelize.STRING, allowNull: false },
        last_name: { type: Sequelize.STRING },
        email: { type: Sequelize.STRING, allowNull: false, unique: true, validate: { notEmpty: true } },
        password: { type: Sequelize.STRING, allowNull: true },
        social_source: { type: Sequelize.STRING },
        profile_img: { type: Sequelize.STRING },
        gender: { type: Sequelize.STRING, allowNull: true, defaultValue: 'male' },
        role_id: { type: Sequelize.INTEGER, allowNull: false },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        deleted_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //notifications
    if (!(await tableExists(queryInterface, Sequelize, 'notifications'))) {
      await queryInterface.createTable('notifications', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        user_id: { type: Sequelize.INTEGER, allowNull: false },
        type: { type: Sequelize.STRING, allowNull: false },
        message: { type: Sequelize.STRING, allowNull: false },
        status: { type: Sequelize.STRING, allowNull: false, defaultValue: 'unread' },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //audit-logs
    if (!(await tableExists(queryInterface, Sequelize, 'audit_logs'))) {
      await queryInterface.createTable('audit_logs', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        action: { type: Sequelize.STRING, allowNull: false },
        description: { type: Sequelize.STRING, allowNull: false },
        type: { type: Sequelize.STRING, allowNull: false },
        created_by: Sequelize.INTEGER,
        updated_by: Sequelize.INTEGER,
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //promotions
    if (!(await tableExists(queryInterface, Sequelize, 'promotions'))) {
      await queryInterface.createTable('promotions', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        name: { type: Sequelize.STRING, allowNull: false },
        slug: { type: Sequelize.STRING, allowNull: false, unique: true },
        promotion_type: { type: Sequelize.STRING, allowNull: false, validate: { isIn: [['generic', 'outage']] } },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //audio-files
    if (!(await tableExists(queryInterface, Sequelize, 'audio_files'))) {
      await queryInterface.createTable('audio_files', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        file_name: { type: Sequelize.STRING, allowNull: false },
        file_path: { type: Sequelize.STRING(1024), allowNull: false, unique: true },
        file_size: { type: Sequelize.BIGINT, allowNull: false },
        duration_seconds: { type: Sequelize.INTEGER },
        language_id: { type: Sequelize.INTEGER, allowNull: false },
        mime_type: { type: Sequelize.STRING, allowNull: false },
        is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        created_by: { type: Sequelize.INTEGER, allowNull: false },
        updated_by: { type: Sequelize.INTEGER, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //locations
    if (!(await tableExists(queryInterface, Sequelize, 'locations'))) {
      await queryInterface.createTable('locations', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        location_name: { type: Sequelize.STRING, allowNull: false },
        prompt_id: { type: Sequelize.STRING, allowNull: false, unique: true },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //promotion-audio-mappings
    if (!(await tableExists(queryInterface, Sequelize, 'promotion_audio_mappings'))) {
      await queryInterface.createTable('promotion_audio_mappings', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        promotion_id: { type: Sequelize.INTEGER },
        audio_file_id: { type: Sequelize.INTEGER },
        language_id: { type: Sequelize.INTEGER },
        play_order: { type: Sequelize.INTEGER, allowNull: false },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //outage-location-mappings
    if (!(await tableExists(queryInterface, Sequelize, 'outage_location_mappings'))) {
      await queryInterface.createTable('outage_location_mappings', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        promotion_id: { type: Sequelize.INTEGER },
        play_order: { type: Sequelize.INTEGER, allowNull: false },
        location_id: { type: Sequelize.INTEGER },
        from_date: { type: Sequelize.DATE },
        to_date: { type: Sequelize.DATE },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //languages
    if (!(await tableExists(queryInterface, Sequelize, 'languages'))) {
      await queryInterface.createTable('languages', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        name: { type: Sequelize.STRING, allowNull: false },
        language_code: { type: Sequelize.STRING, allowNull: false, unique: true },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //location-audio-mappings
    if (!(await tableExists(queryInterface, Sequelize, 'location_audio_mappings'))) {
      await queryInterface.createTable('location_audio_mappings', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        location_id: { type: Sequelize.INTEGER },
        language_id: { type: Sequelize.INTEGER },
        audio_file_id: { type: Sequelize.INTEGER },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //general-settings
    if (!(await tableExists(queryInterface, Sequelize, 'general_settings'))) {
      await queryInterface.createTable('general_settings', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        type: { type: Sequelize.STRING, allowNull: false, unique: 'general_settings_unique' },
        field: { type: Sequelize.STRING, allowNull: false, unique: 'general_settings_unique' },
        value: { type: Sequelize.TEXT },
        created_by: { type: Sequelize.INTEGER },
        updated_by: { type: Sequelize.INTEGER },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        deleted_at: { type: Sequelize.DATE, allowNull: true },
      });
    }

    //authentication-providers
    if (!(await tableExists(queryInterface, Sequelize, 'auth_provider'))) {
      await queryInterface.createTable('auth_provider', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        name: { type: Sequelize.STRING, allowNull: false },
        config: { type: Sequelize.TEXT, allowNull: false },
        is_enabled: Sequelize.BOOLEAN,
        display_name: { type: Sequelize.STRING, unique: true },
        role_id: { type: Sequelize.INTEGER, allowNull: true },
        created_by: Sequelize.INTEGER,
        updated_by: Sequelize.INTEGER,
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      });
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('roles');
    await queryInterface.dropTable('users');
    await queryInterface.dropTable('notifications');
    await queryInterface.dropTable('audit_logs');
    await queryInterface.dropTable('promotions');
    await queryInterface.dropTable('audio_files');
    await queryInterface.dropTable('locations');
    await queryInterface.dropTable('promotion_audio_mappings');
    await queryInterface.dropTable('outage_location_mappings');
    await queryInterface.dropTable('languages');
    await queryInterface.dropTable('location_audio_mappings');
    await queryInterface.dropTable('general_settings');
  },
};
