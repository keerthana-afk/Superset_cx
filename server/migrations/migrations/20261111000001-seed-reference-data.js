'use strict';

/**
 * Seeds languages into the main application database (coj_ivr).
 * Audio files reference a language, so missing language rows are inserted here.
 * Locations, IVR prompt files, and the external IVR database are not seeded.
 */
const languages = require('../seeders/promotion-management/languages.json');

const BATCH_SIZE = 100;

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const existing = await queryInterface.sequelize.query(
      `SELECT language_code FROM languages`,
      { type: Sequelize.QueryTypes.SELECT },
    );
    const existingCodes = new Set(
      existing.map((row) => String(row.language_code || '').toLowerCase()),
    );
    const missing = languages.filter(
      (language) =>
        !existingCodes.has(String(language.language_code).toLowerCase()),
    );

    if (missing.length === 0) {
      console.log(
        'Languages are already present. Seed insert skipped.',
      );
      return;
    }

    const now = new Date();
    const rows = missing.map((language) => ({
      name: language.name,
      language_code: language.language_code,
      created_by: null,
      updated_by: null,
      created_at: now,
      updated_at: now,
    }));

    for (let index = 0; index < rows.length; index += BATCH_SIZE) {
      await queryInterface.bulkInsert(
        'languages',
        rows.slice(index, index + BATCH_SIZE),
      );
    }
    console.log(`Inserted ${rows.length} missing language(s).`);
  },

  async down(queryInterface) {
    const codes = languages.map((language) => language.language_code);
    await queryInterface.bulkDelete('languages', { language_code: codes });
  },
};
