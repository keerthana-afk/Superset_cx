import { Op } from 'sequelize';

/**
 * Ensures JSON format compatibility across MSSQL and other SQL Dialects.
 */
export const LIKE_OP =
  String(process.env.DATABASE_DIALECT || '')
    .toString()
    .toLowerCase() === 'postgres'
    ? Op.iLike
    : Op.like;

export const formatJsonByDialect = (config: any): any => {
  if (config === null || config === undefined) return config;

  const dialect = String(process.env.DATABASE_DIALECT || '').toLowerCase();

  if (dialect === 'mssql') {
    return typeof config === 'string' ? config : JSON.stringify(config);
  }

  if (typeof config === 'string') {
    try {
      return JSON.parse(config);
    } catch (_) {
      return config;
    }
  }

  return config;
};

/**
 * Safety parser that handles potential double-stringification.
 */
export const safeJsonParse = (value: any): any => {
  if (typeof value !== 'string') return value;

  let current = value;
  try {
    // Attempt multiple parses in case of double stringification (sometimes seen in MSSQL setups)
    for (let i = 0; i < 3; i++) {
      if (typeof current !== 'string') break;
      const parsed = JSON.parse(current);
      current = parsed;
    }
    return current;
  } catch (e) {
    return value;
  }
};

/**
 * Generates a standard getter for Sequelize JSON fields to handle stringified JSON from TEXT/NVARCHAR columns.
 */
export const getJsonGetter = (fieldName: string) => {
  return function (this: any) {
    const rawValue = this.getDataValue(fieldName);
    return safeJsonParse(rawValue);
  };
};

/**
 * Generates a standard setter for Sequelize JSON fields to handle dialect-specific stringification.
 * Always stores as a JSON string so TEXT/NVARCHAR columns work across all dialects (Postgres, MSSQL, MySQL).
 */
export const getJsonSetter = (fieldName: string) => {
  return function (this: any, value: any) {
    if (value === null || value === undefined) {
      this.setDataValue(fieldName, value);
    } else {
      // Always stringify — TEXT columns in all dialects require a string value.
      this.setDataValue(fieldName, typeof value === 'string' ? value : JSON.stringify(value));
    }
  };
};

/**
 * Dialect-aware SQL fragment helpers for Raw Queries and Literals.
 */
export const SQL_FRAGMENTS = {
  get CURDATE() {
    const dialect = String(process.env.DATABASE_DIALECT || '').toLowerCase();
    switch (dialect) {
      case 'postgres':
        return 'CURRENT_DATE';
      case 'mssql':
        return 'CAST(GETDATE() AS DATE)';
      case 'mysql':
      default:
        return 'CURDATE()';
    }
  },

  get GETUTCDATE() {
    const dialect = String(process.env.DATABASE_DIALECT || '').toLowerCase();
    switch (dialect) {
      case 'postgres':
        return "CURRENT_TIMESTAMP AT TIME ZONE 'UTC'";
      case 'mssql':
        return 'GETUTCDATE()';
      case 'mysql':
      default:
        return 'UTC_TIMESTAMP()';
    }
  },

  /**
   * Generates a dialect-aware STRING_AGG query part.
   * @param column The column to aggregate (e.g. 'af.file_path')
   * @param orderBy The order by clause (e.g. 'pam.play_order')
   * @param separator The separator to use (default ',')
   */
  stringAgg: (column: string, orderBy: string, separator: string = ',') => {
    const dialect = String(process.env.DATABASE_DIALECT || '').toLowerCase();
    switch (dialect) {
      case 'postgres':
        return `STRING_AGG(${column}, '${separator}' ORDER BY ${orderBy})`;
      case 'mssql':
        return `STRING_AGG(${column}, '${separator}') WITHIN GROUP (ORDER BY ${orderBy})`;
      case 'mysql':
      default:
        return `GROUP_CONCAT(${column} ORDER BY ${orderBy} SEPARATOR '${separator}')`;
    }
  },

  /**
   * Generates dialect-aware JSON search logic for Op.or queries.
   */
  jsonSearch: (sequelize: any, column: string, searchText: string) => {
    const dialect = String(process.env.DATABASE_DIALECT || '').toLowerCase();
    const { Op } = require('sequelize');

    // Use $ wraps for association columns if not already present
    const sequelizeColumn =
      column.includes('.') && !column.startsWith('$') ? `$${column}$` : column;

    if (dialect === 'mysql') {
      return sequelize.where(
        sequelize.fn(
          'JSON_SEARCH',
          sequelize.col(column),
          'one',
          `%${searchText}%`,
        ),
        { [Op.ne]: null },
      );
    } else if (dialect === 'mssql') {
      return { [sequelizeColumn]: { [Op.like]: `%${searchText}%` } };
    } else if (dialect === 'postgres') {
      // For Postgres, we cast the JSONB column to text for ILIKE search
      return sequelize.where(sequelize.cast(sequelize.col(column), 'text'), {
        [Op.iLike]: `%${searchText}%`,
      });
    }

    return { [sequelizeColumn]: { [Op.like]: `%${searchText}%` } };
  },

  /**
   * Generates dialect-aware logic to get the property of the last element in a JSON array.
   * @param column The JSON column (e.g. 'analytics')
   * @param arrayPath The path to the array (e.g. 'state_history')
   * @param property The property to extract (e.g. 'state')
   */
  jsonLastValue: (column: string, arrayPath: string, property: string) => {
    const dialect = String(process.env.DATABASE_DIALECT || '').toLowerCase();

    switch (dialect) {
      case 'postgres':
        return `("${column}"->'${arrayPath}'->-1->>'${property}')`;
      case 'mssql':
        // Note: MSSQL OPENJSON approach. This assumes standard Sequelize column names.
        return `(SELECT TOP 1 [${property}] FROM OPENJSON("${column}", '$.${arrayPath}') WITH ([${property}] NVARCHAR(MAX) '$.${property}'))`;
      case 'mysql':
      default:
        return `JSON_UNQUOTE(JSON_EXTRACT("${column}", '$.${arrayPath}[last].${property}'))`;
    }
  },
};
