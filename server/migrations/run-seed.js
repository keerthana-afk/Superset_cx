'use strict';

/**
 * Manual seeder. Startup does not call this file.
 * Language rows are inserted by the seed migration, and only when they are missing.
 */

require('dotenv').config();
const { Sequelize } = require('sequelize');
const config = require('./config');
const seeder = require('./seeders');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env] || config.development;

async function main() {
  const sequelize = new Sequelize(
    dbConfig.database,
    dbConfig.username,
    dbConfig.password,
    dbConfig,
  );

  try {
    await sequelize.authenticate();
    console.log('Seeding reference data...');
    await seeder.up(sequelize.getQueryInterface(), Sequelize);
  } finally {
    await sequelize.close();
  }
}

main().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
