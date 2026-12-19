'use strict';

function getTableOptions(queryInterface) {
  return {};
}

function getJsonType(Sequelize, queryInterface) {
  const dialect = queryInterface.sequelize.getDialect();
  if (dialect === 'mssql') {
    return Sequelize.TEXT;
  }
  return Sequelize.JSONB;
}

module.exports = {
  getTableOptions,
  getJsonType,
};
