import { gql } from "@apollo/client";

// ─── MSSQL / Database Node Queries ───────────────────────────────────────────

export const TEST_MSSQL_CONNECTION = gql`
  query TestMssqlConnection(
    $server: String!
    $port: Int
    $database: String
    $username: String!
    $password: String!
    $tls: Boolean
    $trustServerCertificate: Boolean
    $encrypt: Boolean
  ) {
    testMssqlConnection(
      server: $server
      port: $port
      database: $database
      username: $username
      password: $password
      tls: $tls
      trustServerCertificate: $trustServerCertificate
      encrypt: $encrypt
    ) {
      success
      message
      databases {
        name
      }
    }
  }
`;

export const GET_MSSQL_DATABASES = gql`
  query GetMssqlDatabases($providerId: Int!) {
    getMssqlDatabases(providerId: $providerId) {
      name
    }
  }
`;

export const GET_MSSQL_TABLES = gql`
  query GetMssqlTables($providerId: Int!, $database: String!) {
    getMssqlTables(providerId: $providerId, database: $database) {
      name
      schema
      type
    }
  }
`;

export const GET_MSSQL_COLUMNS = gql`
  query GetMssqlColumns(
    $providerId: Int!
    $database: String!
    $table: String!
  ) {
    getMssqlColumns(
      providerId: $providerId
      database: $database
      table: $table
    ) {
      name
      dataType
      nullable
      isPrimaryKey
    }
  }
`;

export const EXECUTE_MSSQL_QUERY = gql`
  query ExecuteMssqlQuery(
    $providerId: Int!
    $database: String!
    $sql: String!
    $params: JSON
  ) {
    executeMssqlQuery(
      providerId: $providerId
      database: $database
      sql: $sql
      params: $params
    ) {
      columns
      rows
      rowCount
    }
  }
`;

export const GET_MSSQL_PROVIDERS = gql`
  query GetMssqlProviders {
    identityProviders(limit: 100, offset: 0) {
      list {
        id
        name
        display_name
        is_enabled
        type
        config
      }
    }
  }
`;
export const GET_MYSQL_DATABASES = gql`
  query GetMySqlDatabases($providerId: Int!) {
    getMySqlDatabases(providerId: $providerId) {
      name
    }
  }
`;

export const GET_MYSQL_TABLES = gql`
  query GetMySqlTables($providerId: Int!, $database: String!) {
    getMySqlTables(providerId: $providerId, database: $database) {
      name
      schema
      type
    }
  }
`;

export const GET_MYSQL_COLUMNS = gql`
  query GetMySqlColumns(
    $providerId: Int!
    $database: String!
    $table: String!
  ) {
    getMySqlColumns(
      providerId: $providerId
      database: $database
      table: $table
    ) {
      name
      dataType
      nullable
      isPrimaryKey
    }
  }
`;

export const EXECUTE_MYSQL_QUERY = gql`
  query ExecuteMySqlQuery(
    $providerId: Int!
    $database: String!
    $sql: String!
    $params: JSON
  ) {
    executeMySqlQuery(
      providerId: $providerId
      database: $database
      sql: $sql
      params: $params
    ) {
      columns
      rows
      rowCount
    }
  }
`;
export const GET_POSTGRES_DATABASES = gql`
  query GetPostgresDatabases($providerId: Int!) {
    getPostgresDatabases(providerId: $providerId) {
      name
    }
  }
`;

export const GET_POSTGRES_TABLES = gql`
  query GetPostgresTables($providerId: Int!, $database: String!) {
    getPostgresTables(providerId: $providerId, database: $database) {
      name
      schema
      type
    }
  }
`;

export const GET_POSTGRES_COLUMNS = gql`
  query GetPostgresColumns(
    $providerId: Int!
    $database: String!
    $table: String!
  ) {
    getPostgresColumns(
      providerId: $providerId
      database: $database
      table: $table
    ) {
      name
      dataType
      nullable
      isPrimaryKey
    }
  }
`;

export const EXECUTE_POSTGRES_QUERY = gql`
  query ExecutePostgresQuery(
    $providerId: Int!
    $database: String!
    $sql: String!
    $params: JSON
  ) {
    executePostgresQuery(
      providerId: $providerId
      database: $database
      sql: $sql
      params: $params
    ) {
      columns
      rows
      rowCount
    }
  }
`;
