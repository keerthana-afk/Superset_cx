/**
 * Small helpers that translate a handful of SQL Server (T-SQL) specific
 * expressions used in this codebase into the equivalent syntax for
 * Postgres / MySQL, based on whichever dialect a given Sequelize
 * instance is actually connected with (see src/models/index.ts).
 *
 * Sequelize itself abstracts almost everything (models, associations,
 * where clauses, migrations), so this file only exists to cover the
 * few spots in the resolvers that use raw SQL fragments
 * (sequelize.literal / sequelize.query).
 */

export type SupportedDialect = "mssql" | "postgres" | "mysql";

/**
 * Raw SQL for "current UTC timestamp", per dialect.
 * Use inside hand-written SQL strings.
 */
export const utcNowSql = (dialect: string): string => {
  switch (dialect) {
    case "postgres":
      return `(NOW() AT TIME ZONE 'UTC')`;
    case "mysql":
      return "UTC_TIMESTAMP()";
    case "mssql":
    default:
      return "GETUTCDATE()";
  }
};

/**
 * Same as utcNowSql, but already wrapped as a Sequelize literal so it can be
 * dropped straight into a `where`/`attributes` clause, e.g.:
 *   where: { from_date: { [Op.gte]: utcNowLiteral(sequelize) } }
 */
export const utcNowLiteral = (sequelizeInstance: {
  literal: (val: string) => any;
  getDialect: () => string;
}) => sequelizeInstance.literal(utcNowSql(sequelizeInstance.getDialect()));

/**
 * Builds an "ordered, delimited concatenation" aggregate expression
 * (MSSQL: STRING_AGG ... WITHIN GROUP, Postgres: STRING_AGG ... ORDER BY,
 * MySQL: GROUP_CONCAT ... ORDER BY ... SEPARATOR), so a single raw query
 * string can be produced correctly for whichever dialect is connected.
 *
 * NOTE: column/separator/orderBy are only ever passed fixed, developer
 * controlled column names from within this codebase - never raw user input.
 */
export const orderedConcatSql = (
  dialect: string,
  column: string,
  orderBy: string,
  separator: string = ",",
): string => {
  switch (dialect) {
    case "postgres":
      return `STRING_AGG(${column}, '${separator}' ORDER BY ${orderBy})`;
    case "mysql":
      return `GROUP_CONCAT(${column} ORDER BY ${orderBy} SEPARATOR '${separator}')`;
    case "mssql":
    default:
      return `STRING_AGG(${column}, '${separator}') WITHIN GROUP (ORDER BY ${orderBy})`;
  }
};
