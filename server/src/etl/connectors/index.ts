import { ConnectionConfig, Connector, ConnectorType } from "../types";
import { decryptSecret } from "../crypto";
import { MssqlConnector } from "./mssql";
import { PostgresConnector } from "./postgres";
import { MysqlConnector } from "./mysql";
import { MongoConnector } from "./mongodb";
import { OpenSearchConnector } from "./opensearch";
import { CsvConnector } from "./csv";
import { CacheConnector } from "./cache";

export const CONNECTOR_TYPES: { type: ConnectorType; label: string; defaultPort: number | null; canTarget: boolean }[] = [
  { type: "mssql", label: "Microsoft SQL Server", defaultPort: 1433, canTarget: true },
  { type: "postgres", label: "PostgreSQL", defaultPort: 5432, canTarget: true },
  { type: "mysql", label: "MySQL / MariaDB", defaultPort: 3306, canTarget: true },
  { type: "mongodb", label: "MongoDB", defaultPort: 27017, canTarget: true },
  { type: "opensearch", label: "OpenSearch", defaultPort: 9200, canTarget: false },
  { type: "cache", label: "InterSystems Cache (AACC)", defaultPort: 1972, canTarget: false },
  { type: "csv", label: "CSV folder", defaultPort: null, canTarget: false },
];

export const createConnector = (cfg: ConnectionConfig): Connector => {
  switch (cfg.type) {
    case "mssql":
      return new MssqlConnector(cfg);
    case "postgres":
      return new PostgresConnector(cfg);
    case "mysql":
      return new MysqlConnector(cfg);
    case "mongodb":
      return new MongoConnector(cfg);
    case "opensearch":
      return new OpenSearchConnector(cfg);
    case "csv":
      return new CsvConnector(cfg);
    case "cache":
      return new CacheConnector(cfg);
    default:
      throw new Error(`Unsupported connection type: ${cfg.type}`);
  }
};

// Builds a runtime config from an etl_connections row (decrypts the secret).
export const configFromModel = (m: any): ConnectionConfig => {
  const secret = decryptSecret(m.secret_enc);
  return {
    id: m.id,
    name: m.name,
    type: m.type,
    host: m.host,
    port: m.port,
    database: m.database_name,
    username: m.username,
    password: secret.password ?? null,
    options: { ...(m.options || {}), ...(secret.uri ? { uri: secret.uri } : {}) },
  };
};

export const connectorFromModel = (m: any) => createConnector(configFromModel(m));
