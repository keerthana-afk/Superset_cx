import { Sequelize } from "sequelize";
import dotenv from "dotenv";

dotenv.config();

// Accepted values: 'postgres' | 'mysql' | 'mssql'
const DB_DIALECT = (process.env.DATABASE_DIALECT || "mssql")
  .trim()
  .toLowerCase() as "postgres" | "mysql" | "mssql";

const IVR_DB_DIALECT = (process.env.IVR_DATABASE_DIALECT || "mssql")
  .trim()
  .toLowerCase() as "postgres" | "mysql" | "mssql";

const DEFAULT_PORTS: Record<string, number> = {
  postgres: 5432,
  mysql: 3306,
  mssql: 1433,
};

const buildDialectOptions = (dialect: string) => {
  if (dialect === "mssql") {
    return {
      options: {
        encrypt: false, // Set to false if not using encryption
        trustServerCertificate: true, // Required for self-signed certificates
      },
    };
  }
  return {};
};

const sequelize = new Sequelize(
  process.env.DATABASE_NAME!,
  process.env.DATABASE_USER!,
  process.env.DATABASE_PASSWORD!,
  {
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT) || DEFAULT_PORTS[DB_DIALECT],
    dialect: DB_DIALECT,
    logging: false,
    dialectOptions: buildDialectOptions(DB_DIALECT),
    timezone: "UTC",
  },
);

const ivrSequelize = new Sequelize(
  process.env.IVR_DATABASE_NAME!,
  process.env.IVR_DATABASE_USER!,
  process.env.IVR_DATABASE_PASSWORD!,
  {
    host: process.env.IVR_DATABASE_HOST,
    port:
      Number(process.env.IVR_DATABASE_PORT) || DEFAULT_PORTS[IVR_DB_DIALECT],
    dialect: IVR_DB_DIALECT,
    logging: false,
    dialectOptions: buildDialectOptions(IVR_DB_DIALECT),
    timezone: "UTC",
  },
);

(async () => {
  try {
    await sequelize.authenticate();
    console.log(
      `✅ ${DB_DIALECT.toUpperCase()} Database connected successfully!`,
    );
  } catch (error) {
    console.error(
      `❌ ${DB_DIALECT.toUpperCase()} Database connection failed:`,
      error,
    );
  }
})();

(async () => {
  try {
    await ivrSequelize.authenticate();
    console.log(
      `✅ External (${IVR_DB_DIALECT.toUpperCase()}) Database connected successfully!`,
    );
  } catch (error) {
    console.error("❌ External Database connection failed:", error);
  }
})();

export default sequelize;
