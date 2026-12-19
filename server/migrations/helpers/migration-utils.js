'use strict';

/**
 * Dialect-aware helpers for Sequelize migrations.
 * Supports: postgres, mysql, mssql
 */

/**
 * Check if a table exists in the current database.
 * @param {object} queryInterface - Sequelize queryInterface
 * @param {object} Sequelize - Sequelize class
 * @param {string} tableName
 * @param {object} [transaction]
 * @returns {Promise<boolean>}
 */
async function tableExists(queryInterface, Sequelize, tableName, transaction) {
  const dialect = queryInterface.sequelize.getDialect();
  const queryOptions = { type: Sequelize.QueryTypes.SELECT, ...(transaction ? { transaction } : {}) };

  let sql;
  if (dialect === 'postgres') {
    sql = `SELECT to_regclass('public.${tableName}') IS NOT NULL AS "exists"`;
  } else if (dialect === 'mssql') {
    sql = `SELECT CASE WHEN OBJECT_ID('dbo.${tableName}', 'U') IS NOT NULL THEN 1 ELSE 0 END AS "exists"`;
  } else {
    // mysql / mariadb
    const dbName = queryInterface.sequelize.config.database;
    sql = `SELECT COUNT(*) AS cnt FROM information_schema.tables WHERE table_schema = '${dbName}' AND table_name = '${tableName}'`;
    const result = await queryInterface.sequelize.query(sql, queryOptions);
    return Number(result[0].cnt) > 0;
  }

  const result = await queryInterface.sequelize.query(sql, queryOptions);
  // postgres returns boolean, mssql returns 0/1
  return result[0].exists === true || result[0].exists === 1;
}

/**
 * Check if a column exists on a table.
 * @param {object} queryInterface
 * @param {object} Sequelize
 * @param {string} tableName
 * @param {string} columnName
 * @param {object} [transaction]
 * @returns {Promise<boolean>}
 */
async function columnExists(queryInterface, Sequelize, tableName, columnName, transaction) {
  const dialect = queryInterface.sequelize.getDialect();
  const queryOptions = { type: Sequelize.QueryTypes.SELECT, ...(transaction ? { transaction } : {}) };

  let sql;
  if (dialect === 'mssql') {
    sql = `SELECT COUNT(*) AS cnt FROM information_schema.columns WHERE table_name = '${tableName}' AND column_name = '${columnName}'`;
  } else {
    // postgres and mysql both support information_schema
    sql = `SELECT column_name FROM information_schema.columns WHERE table_name = '${tableName}' AND column_name = '${columnName}'`;
  }

  const result = await queryInterface.sequelize.query(sql, queryOptions);

  if (dialect === 'mssql') {
    return Number(result[0].cnt) > 0;
  }
  return result.length > 0;
}

module.exports = { tableExists, columnExists };
