'use strict';

const { hash } = require('bcryptjs');
const locations = require('./promotion-management/locations.json');
const languages = require('./promotion-management/languages.json');

const _ = require('lodash');

const fs = require('fs');
const path = require('path');

const dotenv = require('dotenv');

dotenv.config();

const ADMIN = {
  first_name: 'Admin',
  last_name: 'User',
  email: 'admin@admin.com',
  username: 'admin@admin.com',
  password: 'Admin@123',
};

// Full permission set from client permissionSchema, GraphQL @auth extras,
// and leftover IVR/promotion permissions still referenced by older screens.
const ADMIN_PERMISSIONS = [
  'viewUser',
  'createUser',
  'updateUser',
  'deleteUser',
  'viewRole',
  'createRole',
  'updateRole',
  'deleteRole',
  'viewAuthProvider',
  'createAuthProvider',
  'updateAuthProvider',
  'viewAuditLogs',
  'viewReportSettings',
  'createReportSettings',
  'updateReportSettings',
  'deleteReportSettings',
  'manageDashboardReports',
  'viewGeneralSettings',
  'updateGeneralSettings',
  'viewWorkflow',
  'createWorkflow',
  'updateWorkflow',
  'deleteWorkflow',
  'viewWorkflowGroup',
  'viewAudioGroup',
  'createAudioGroup',
  'updateAudioGroup',
  'deleteAudioGroup',
  'viewNodeConfig',
  'updateNodeConfig',
  'viewProperties',
  'createProperties',
  'updateProperties',
  'deleteProperties',
  'viewHolidayList',
  'createHolidayList',
  'updateHolidayList',
  'deleteHolidayList',
  'viewHistoricalReports',
  'viewLiveReports',
  'viewDashboardReports',
  'viewIdentityProvider',
  'viewLocation',
  'createLocation',
  'updateLocation',
  'deleteLocation',
  'viewPromotion',
  'createPromotion',
  'updatePromotion',
  'deletePromotion',
  'viewOutages',
  'createOutages',
  'updateOutages',
  'deleteOutages',
  'viewUploads',
  'createUploads',
  'deleteUploads',
  'viewReports',
  'viewBlackList',
  'createBlackList',
  'updateBlackList',
  'deleteBlackList',
].join(',');

async function findOne(
  queryInterface,
  Sequelize,
  transaction,
  sql,
  replacements = {},
) {
  const [row] = await queryInterface.sequelize.query(sql, {
    replacements,
    type: Sequelize.QueryTypes.SELECT,
    transaction,
  });
  return row;
}

async function upsertUser(
  queryInterface,
  Sequelize,
  transaction,
  now,
  roleId,
  userSpec,
) {
  const existing = await findOne(
    queryInterface,
    Sequelize,
    transaction,
    `SELECT id FROM users WHERE email = :email`,
    { email: userSpec.email },
  );

  if (existing) {
    return existing;
  }

  const hashedPassword = await hash(userSpec.password, 10);

  await queryInterface.bulkInsert(
    'users',
    [
      {
        first_name: userSpec.first_name,
        last_name: userSpec.last_name,
        email: userSpec.email,
        username: userSpec.username,
        password: hashedPassword,
        role_id: roleId,
        created_by: null,
        updated_by: null,
        created_at: now,
        updated_at: now,
      },
    ],
    { transaction },
  );

  return findOne(
    queryInterface,
    Sequelize,
    transaction,
    `SELECT id FROM users WHERE email = :email`,
    { email: userSpec.email },
  );
}

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

      // 1. Insert the Admin role only when it is missing
      let adminRole = await findOne(
        queryInterface,
        Sequelize,
        transaction,
        `SELECT id FROM roles WHERE name = 'Admin'`,
      );
      let adminRoleCreated = false;

      if (!adminRole) {
        adminRoleCreated = true;
        await queryInterface.bulkInsert(
          'roles',
          [
            {
              name: 'Admin',
              permissions: ADMIN_PERMISSIONS,
              is_super_admin: 1,
              created_by: null,
              updated_by: null,
              created_at: now,
              updated_at: now,
            },
          ],
          { transaction },
        );

        adminRole = await findOne(
          queryInterface,
          Sequelize,
          transaction,
          `SELECT id FROM roles WHERE name = 'Admin'`,
        );
      } else {
        console.log('Admin role already present. Role seed skipped.');
      }

      // 2. Insert the admin user only when that email is missing
      const existingAdmin = await findOne(
        queryInterface,
        Sequelize,
        transaction,
        `SELECT id FROM users WHERE email = :email`,
        { email: ADMIN.email },
      );
      const superAdmin = existingAdmin
        ? existingAdmin
        : await upsertUser(
            queryInterface,
            Sequelize,
            transaction,
            now,
            adminRole.id,
            ADMIN,
          );

      if (existingAdmin) {
        console.log(
          `Admin user "${ADMIN.email}" already present. User seed skipped.`,
        );
      } else {
        await queryInterface.bulkUpdate(
          'roles',
          {
            created_by: superAdmin.id,
            updated_by: superAdmin.id,
          },
          { id: adminRole.id },
          { transaction },
        );
        await queryInterface.bulkUpdate(
          'users',
          {
            created_by: superAdmin.id,
            updated_by: superAdmin.id,
          },
          { id: superAdmin.id },
          { transaction },
        );
        console.log(`Admin user "${ADMIN.email}" created.`);
      }

      if (adminRoleCreated && existingAdmin) {
        await queryInterface.bulkUpdate(
          'roles',
          {
            created_by: superAdmin.id,
            updated_by: superAdmin.id,
          },
          { id: adminRole.id },
          { transaction },
        );
      }

      // 5. Insert or update locations
      for (const location of locations) {
        const existing = await findOne(
          queryInterface,
          Sequelize,
          transaction,
          `SELECT id FROM locations WHERE prompt_id = :prompt_id`,
          { prompt_id: location.prompt_id },
        );

        if (existing) {
          continue;
        } else {
          await queryInterface.bulkInsert(
            'locations',
            [
              {
                ...location,
                created_by: superAdmin.id,
                updated_by: superAdmin.id,
                created_at: now,
                updated_at: now,
              },
            ],
            { transaction },
          );
        }
      }

      // 6. Insert missing languages
      const existingLanguages = await queryInterface.sequelize.query(
        `SELECT language_code FROM languages`,
        { type: Sequelize.QueryTypes.SELECT, transaction },
      );
      const existingCodes = new Set(
        existingLanguages.map((language) => language.language_code),
      );
      const languageRows = languages
        .filter((language) => !existingCodes.has(language.language_code))
        .map((language) => ({
          ...language,
          created_by: superAdmin.id,
          updated_by: superAdmin.id,
          created_at: now,
          updated_at: now,
        }));

      if (languageRows.length > 0) {
        await queryInterface.bulkInsert('languages', languageRows, {
          transaction,
        });
      }

      // 7. Insert General Settings
      const existingSetting = await findOne(
        queryInterface,
        Sequelize,
        transaction,
        `SELECT id FROM general_settings WHERE type = 'general' AND field = 'max_locations'`,
      );
      if (!existingSetting) {
        await queryInterface.bulkInsert(
          'general_settings',
          [
            {
              type: 'general',
              field: 'max_locations',
              value: '5',
              created_by: superAdmin.id,
              updated_by: superAdmin.id,
              created_at: now,
              updated_at: now,
            },
          ],
          { transaction },
        );
      }

      // 8. Insert authentication providers
      const existingLdap = await findOne(
        queryInterface,
        Sequelize,
        transaction,
        `SELECT id FROM auth_provider WHERE name = 'ldap'`,
      );
      if (!existingLdap) {
        await queryInterface.bulkInsert(
          'auth_provider',
          [
            {
              name: 'ldap',
              display_name: 'LDAP',
              role_id: adminRole.id,
              is_enabled: 1,
              config: JSON.stringify({
                url: process.env.LDAP_URL || '',
                bindDN: process.env.BIND_DN || '',
                bindCredentials: process.env.BIND_CREDENTIALS || '',
                searchBase: process.env.SEARCH_BASE || '',
                searchFilter: '(sAMAccountName={{username}})',
              }),
              created_by: superAdmin.id,
              updated_by: superAdmin.id,
              created_at: now,
              updated_at: now,
            },
          ],
          { transaction },
        );
      }

      // 8b. Insert Default Audio Groups
      const defaultAudioGroups = ['IVRFlowPrompts', 'QueueFlowPrompts'];
      for (const groupName of defaultAudioGroups) {
        const existingGroup = await findOne(
          queryInterface,
          Sequelize,
          transaction,
          `SELECT id FROM audio_groups WHERE name = :name`,
          { name: groupName },
        );

        if (!existingGroup) {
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
            { transaction },
          );
        }
      }

      // 8c. Insert Node Dictionary
      const nodeDictionaries = [
        {
          name: 'System - Voice GlobalProperties',
          type: 'global',
          content: JSON.stringify([{"id": 1, "channel": "Voice", "property": "AudioLibrarySource", "property_type": "global", "property_label": "Audio Library Source", "property_value": "[\"path\"]", "property_data_type": "array", "property_description": "eg values: path | url"}, {"id": 2, "channel": "Voice", "property": "AudioLibraryPath", "property_type": "global", "property_label": "Audio Library Path", "property_value": "", "property_data_type": "string", "property_description": "Drive Path / Base URL"}, {"id": 3, "channel": "Voice", "property": "StandardAudioLibrarySource", "property_type": "global", "property_label": "Standard Audio Library Source", "property_value": "[\"path\"]", "property_data_type": "array", "property_description": "eg values: path | url"}, {"id": 4, "channel": "Voice", "property": "StandardAudioLibraryPath", "property_type": "global", "property_label": "Standard Audio Library Path", "property_value": "", "property_data_type": "string", "property_description": "Drive Path / Base URL"}, {"id": 5, "channel": "Voice", "property": "GlobalBargeInEnabled", "property_type": "global", "property_label": "Global BargeIn Enabled", "property_value": "TRUE", "property_data_type": "boolean", "property_description": ""}, {"id": 6, "channel": "Voice", "property": "MaxNoInputAttempts", "property_type": "global", "property_label": "Max No Input Attempts", "property_value": "3", "property_data_type": "string", "property_description": ""}, {"id": 7, "channel": "Voice", "property": "MaxNoMatchAttempts", "property_type": "global", "property_label": "Max No Match Attempts", "property_value": "3", "property_data_type": "string", "property_description": ""}, {"id": 8, "channel": "Voice", "property": "RetryCumulativeEnabled", "property_type": "global", "property_label": "Retry Cumulative Enabled", "property_value": "TRUE", "property_data_type": "boolean", "property_description": ""}, {"id": 9, "channel": "Voice", "property": "RetryCumulativeMaxAttempts", "property_type": "global", "property_label": "Retry Cumulative Max Attempts", "property_value": "5", "property_data_type": "string", "property_description": ""}, {"id": 10, "channel": "Voice", "property": "ApiTimeout", "property_type": "global", "property_label": "API Timeout", "property_value": "8", "property_data_type": "string", "property_description": ""}, {"id": 11, "channel": "Voice", "property": "InterDigitTimeout", "property_type": "global", "property_label": "Inter Digit Timeout", "property_value": "8", "property_data_type": "string", "property_description": ""}, {"id": 12, "channel": "Voice", "property": "NoInputTimeout", "property_type": "global", "property_label": "No Input Timeout", "property_value": "15", "property_data_type": "string", "property_description": ""}, {"id": 13, "channel": "Voice", "property": "RestrictAniEnabled", "property_type": "global", "property_label": "Restrict ANI Enabled", "property_value": "FALSE", "property_data_type": "boolean", "property_description": ""}, {"id": 14, "channel": "Voice", "property": "AniMappingRules", "property_type": "global", "property_label": "ANI Mapping Rules", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 15, "channel": "Voice", "property": "FlatFileBasePath", "property_type": "global", "property_label": "Flat File Base Path", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 16, "channel": "Voice", "property": "CallHistoryFilePath", "property_type": "global", "property_label": "Call History File Path", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 17, "channel": "Voice", "property": "TransactionHistoryFilePath", "property_type": "global", "property_label": "Transaction History File Path", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 18, "channel": "Voice", "property": "CallHistoryFileHeader", "property_type": "global", "property_label": "Call History File Header", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 19, "channel": "Voice", "property": "TransactionHistoryFileHeader", "property_type": "global", "property_label": "Transaction History File Header", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 52, "channel": "voice", "property": "separator_dot", "property_type": "global", "property_label": "Separator Dot", "property_value": ".", "property_data_type": "string", "property_description": ""}, {"id": 53, "channel": "voice", "property": "separator_pipe", "property_type": "global", "property_label": "Separator pipe", "property_value": "|", "property_data_type": "string", "property_description": ""}, {"id": 54, "channel": "voice", "property": "separator_comma", "property_type": "global", "property_label": "Separator comma", "property_value": ",", "property_data_type": "string", "property_description": ""}, {"id": 55, "channel": "voice", "property": "separator_underscore", "property_type": "global", "property_label": "Separator underscore", "property_value": "_", "property_data_type": "string", "property_description": ""}]),
          channel: 'voice',
          },
        {
          name: 'System-Voice SessionProperties',
          type: 'session',
          content: JSON.stringify([{"id": 20, "channel": "Voice", "property": "Session_ANI", "property_type": "session", "property_label": "Session ANI", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 21, "channel": "Voice", "property": "Session_DNIS", "property_type": "session", "property_label": "Session DNIS", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 22, "channel": "Voice", "property": "Session_Language", "property_type": "session", "property_label": "Session Language", "property_value": "", "property_data_type": "string", "property_description": ""}, {"id": 23, "channel": "Voice", "property": "Session_UCID", "property_type": "session", "property_label": "Session UCID", "property_value": "", "property_data_type": "string", "property_description": ""}]),
          channel: 'voice',
          },
        {
          name: 'System-Avaya OD events',
          type: 'event',
          content: JSON.stringify([{"id": 24, "channel": "Voice", "property": "HTTP.Request.Error", "property_type": "event", "property_label": "HTTP Request Error", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 25, "channel": "Voice", "property": "com.avaya.sce.runtimecommon.SCERuntimeException", "property_type": "event", "property_label": "Avaya OD Runtime Exception", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 26, "channel": "Voice", "property": "connection.disconnect", "property_type": "event", "property_label": "Avaya OD Connection disconnect", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 27, "channel": "Voice", "property": "connection.disconnect.hangup", "property_type": "event", "property_label": "Avaya OD connection disconnect hangup", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 28, "channel": "Voice", "property": "error.badfetch", "property_type": "event", "property_label": "Avaya OD badfetch", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 29, "channel": "Voice", "property": "error.disconnect", "property_type": "event", "property_label": "Avaya OD disconnect", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 30, "channel": "Voice", "property": "error.internal", "property_type": "event", "property_label": "Avaya OD internal", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 31, "channel": "Voice", "property": "error.noresource", "property_type": "event", "property_label": "Avaya OD noresource", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 32, "channel": "Voice", "property": "error.runtime.com.avaya.sce.runtimecommon.SCERuntimeException", "property_type": "event", "property_label": "Avaya OD Runtime Exception Error", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 33, "channel": "Voice", "property": "error.semantic", "property_type": "event", "property_label": "Avaya OD semantic", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 34, "channel": "Voice", "property": "error.unsupported", "property_type": "event", "property_label": "Avaya OD unsupported", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 35, "channel": "Voice", "property": "java.io.IOException", "property_type": "event", "property_label": "Java IOException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 36, "channel": "Voice", "property": "java.lang.ArrayIndexOutOfBoundsException", "property_type": "event", "property_label": "Java ArrayIndexOutOfBoundsException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 37, "channel": "Voice", "property": "java.lang.NullPointerException", "property_type": "event", "property_label": "Java NullPointerException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 38, "channel": "Voice", "property": "java.net.ConnectException", "property_type": "event", "property_label": "Java ConnectException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 39, "channel": "Voice", "property": "java.net.SocketException", "property_type": "event", "property_label": "Java SocketException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 40, "channel": "Voice", "property": "java.net.UnknownHostException", "property_type": "event", "property_label": "Java UnknownHostException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 41, "channel": "Voice", "property": "java.sql.SQLException", "property_type": "event", "property_label": "Java SQLException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}, {"id": 42, "channel": "Voice", "property": "phrasejava.lang.ClassNotFoundException", "property_type": "event", "property_label": "Java ClassNotFoundException", "property_value": "N/A", "property_data_type": "N/A", "property_description": ""}]),
          channel: 'voice',
          },
        {
          name: 'System-AgnoCon ACD events',
          type: 'agnocon.event',
          content: JSON.stringify([{"id": 43, "channel": "voice", "property": "EVT_NOAGENT", "property_type": "agnocon.event", "property_label": "No Agents", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 44, "channel": "voice", "property": "EVT_QUEUEFULL", "property_type": "agnocon.event", "property_label": "Queue Full", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 45, "channel": "voice", "property": "EVT_QTIMEOUT", "property_type": "agnocon.event", "property_label": "Queue Timeout", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 46, "channel": "voice", "property": "EVT_QUEUED", "property_type": "agnocon.event", "property_label": "Queued", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 47, "channel": "voice", "property": "EVT_OFFERCANCELLED", "property_type": "agnocon.event", "property_label": "Offer Cancelled", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 48, "channel": "voice", "property": "EVT_AGENTHANGUP", "property_type": "agnocon.event", "property_label": "Agent Hangup", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 49, "channel": "voice", "property": "EVT_ON_HOLD", "property_type": "agnocon.event", "property_label": "On Hold", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 50, "channel": "voice", "property": "EVT_OFFERREJECTED", "property_type": "agnocon.event", "property_label": "Offer Rejected", "property_value": "-", "property_data_type": "string", "property_description": ""}, {"id": 51, "channel": "voice", "property": "EVT_CUSTOMERHANGUP", "property_type": "agnocon.event", "property_label": "Customer Hangup", "property_value": "-", "property_data_type": "string", "property_description": ""}]),
          channel: 'voice',
          }
      ];

      for (const nodeDict of nodeDictionaries) {
        const existing = await findOne(
          queryInterface,
          Sequelize,
          transaction,
          `SELECT id FROM node_dictionaries WHERE name = :name`,
          { name: nodeDict.name },
        );
        
        if (!existing) {
          await queryInterface.bulkInsert(
            'node_dictionaries',
            [
              {
                ...nodeDict,
                created_by: superAdmin.id,
                updated_by: superAdmin.id,
                created_at: now,
                updated_at: now,
              },
            ],
            { transaction },
          );
        }
      }

      // 9. Insert Audio files (skipped if uploads folder is missing or empty)
      const AUDIO_FOLDER = path
        .resolve(__dirname, '../../uploads/audio-files')
        .replace(/\\/g, '/');

      const audioFolderExists = fs.existsSync(AUDIO_FOLDER);
      const rawFiles = audioFolderExists ? fs.readdirSync(AUDIO_FOLDER) : [];
      const filteredFiles = rawFiles.filter((file) =>
        locations.find((location) => `${location.prompt_id}.wav` === file),
      );

      if (filteredFiles.length > 0) {
        const enLang = await findOne(
          queryInterface,
          Sequelize,
          transaction,
          `SELECT id FROM languages WHERE language_code = 'en'`,
        );
        const languageId = enLang ? enLang.id : null;

        const audioBasePath = `${process.env.BASE_URL}/server/uploads/audio-files`;
        const audioFiles = [];
        for (const file of filteredFiles) {
          const existingFile = await findOne(
            queryInterface,
            Sequelize,
            transaction,
            `SELECT id FROM audio_files WHERE file_name = :file_name`,
            { file_name: file },
          );
          if (existingFile) continue;
          audioFiles.push({
            file_name: file,
            file_path: `${audioBasePath}/${file}`,
            file_size: fs.statSync(path.join(AUDIO_FOLDER, file)).size,
            mime_type: 'audio/wav',
            language_id: languageId,
            created_by: superAdmin.id,
            updated_by: superAdmin.id,
            created_at: now,
            updated_at: now,
          });
        }

        if (audioFiles.length > 0) {
          await queryInterface.bulkInsert('audio_files', audioFiles, {
            transaction,
          });
        }

        let audioMappings = [];
        for (const location of locations) {
          const locationRows = await queryInterface.sequelize.query(
            `SELECT id, prompt_id FROM locations WHERE prompt_id = :prompt_id`,
            {
              replacements: { prompt_id: location.prompt_id },
              type: Sequelize.QueryTypes.SELECT,
              transaction,
            },
          );
          if (!locationRows.length) continue;
          const { id: locationId, prompt_id } = locationRows[0];

          const fileRows = await queryInterface.sequelize.query(
            `SELECT id FROM audio_files WHERE file_name = :file_name`,
            {
              replacements: { file_name: `${prompt_id}.wav` },
              type: Sequelize.QueryTypes.SELECT,
              transaction,
            },
          );
          if (!fileRows.length) continue;

          const existingMapping = await findOne(
            queryInterface,
            Sequelize,
            transaction,
            `SELECT id FROM location_audio_mappings WHERE location_id = :location_id AND language_id = :language_id AND audio_file_id = :audio_file_id`,
            {
              location_id: locationId,
              language_id: languageId,
              audio_file_id: fileRows[0].id,
            },
          );
          if (existingMapping) continue;

          audioMappings.push({
            location_id: locationId,
            language_id: languageId,
            audio_file_id: fileRows[0].id,
            created_by: superAdmin.id,
            updated_by: superAdmin.id,
            created_at: now,
            updated_at: now,
          });
        }
        if (audioMappings.length > 0) {
          await queryInterface.bulkInsert(
            'location_audio_mappings',
            audioMappings,
            { transaction },
          );
        }
      } else {
        console.log(
          '⚠️  No audio files found in uploads folder — skipping audio file seeding. You can upload files via the UI later.',
        );
      }
      await transaction.commit();
      console.log('✅ Seeder completed. Existing rows were left unchanged.');
    } catch (error) {
      await transaction.rollback();
      console.error('❌ Seeder failed:', error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();
    try {
      await queryInterface.bulkDelete('location_audio_mappings', null, {
        transaction,
      });
      await queryInterface.bulkDelete('audio_files', null, { transaction });
      await queryInterface.bulkDelete('node_dictionaries', { name: ['System - Voice GlobalProperties', 'System-Voice SessionProperties', 'System-Avaya OD events', 'System-AgnoCon ACD events'] }, { transaction });
      await queryInterface.bulkDelete('languages', null, { transaction });
      await queryInterface.bulkDelete('locations', null, { transaction });
      await queryInterface.bulkDelete('general_settings', null, {
        transaction,
      });
      await queryInterface.sequelize.query(
        `UPDATE audio_groups SET created_by = NULL, updated_by = NULL`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `UPDATE auth_provider SET created_by = NULL, updated_by = NULL, role_id = NULL WHERE name = 'ldap'`,
        { transaction },
      );
      await queryInterface.bulkDelete(
        'auth_provider',
        { name: 'ldap' },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `UPDATE roles SET created_by = NULL, updated_by = NULL WHERE name = 'Admin'`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `UPDATE users SET created_by = NULL, updated_by = NULL, deleted_by = NULL`,
        { transaction },
      );
      await queryInterface.bulkDelete(
        'users',
        { email: ['superadmin@agnoshin.com', 'svc_avaya'] },
        { transaction },
      );
      await queryInterface.bulkDelete(
        'roles',
        { name: 'Admin' },
        { transaction },
      );
      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },
};
