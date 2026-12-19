require('dotenv').config();

// Accepted values: 'postgres' | 'mysql' | 'mssql'
const DB_DIALECT = (process.env.DATABASE_DIALECT || 'mssql').trim().toLowerCase();

const DEFAULT_PORTS = {
  postgres: 5432,
  mysql: 3306,
  mssql: 1433,
};

const dialectOptions =
  DB_DIALECT === 'mssql'
    ? {
        options: {
          encrypt: false,
          trustServerCertificate: true,
        },
      }
    : {};

const shared = {
  username: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT) || DEFAULT_PORTS[DB_DIALECT],
  dialect: DB_DIALECT,
  dialectOptions,
};

module.exports = {
  development: shared,
  test: shared,
  production: shared,
};
