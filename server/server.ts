import "./src/tls-bypass";
import express from "express";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import cors from "cors";
// import typeDefs from "./graphql/typeDefs";
// import resolvers from "./graphql/resolvers";
import dotenv from "dotenv";
dotenv.config();

import schema from "./src/schema";
import resolvers from "./src/resolvers";
import { sequelize } from "./src/models";
import OAuth from "./src/config/o-auth";
import session from "express-session";
import passport from "./src/config/passport";
import graphqlUploadExpress from "graphql-upload/graphqlUploadExpress.mjs";
import { makeExecutableSchema } from "@graphql-tools/schema";
import authDirectiveTransformer from "./src/utils/auth-directive";
import authContext from "./src/utils/auth-context";
import { PubSub } from "graphql-subscriptions";
import { WebSocketServer } from "ws";
import { execute, subscribe } from "graphql";
import { createServer } from "http";
import path from "path";
import fs from "fs";
import { exec } from "child_process";
import { promisify } from "util";
import { QueryTypes } from "sequelize";
const { useServer } = require("graphql-ws/use/ws");

const execAsync = promisify(exec);
const MIGRATIONS_DIR = path.join(__dirname, "migrations", "migrations");

const listMigrationFiles = (): string[] => {
  if (!fs.existsSync(MIGRATIONS_DIR)) return [];
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".js"))
    .sort();
};

const quoteIdentifier = (name: string): string => {
  const dialect = sequelize.getDialect();
  if (dialect === "mysql") return `\`${name}\``;
  if (dialect === "mssql") return `[${name}]`;
  return `"${name}"`;
};

const getAppliedMigrationNames = async (): Promise<string[] | null> => {
  try {
    const tables = (await sequelize.getQueryInterface().showAllTables()) as Array<
      string | { tableName?: string; name?: string }
    >;
    const meta = tables.find((table) => {
      const name =
        typeof table === "string" ? table : table.tableName || table.name || "";
      return String(name).toLowerCase() === "sequelizemeta";
    });
    if (!meta) return [];
    const tableName =
      typeof meta === "string"
        ? meta
        : String(meta.tableName || meta.name || "");
    const rows = (await sequelize.query(
      `SELECT name FROM ${quoteIdentifier(tableName)}`,
      { type: QueryTypes.SELECT },
    )) as Array<Record<string, string>>;
    return rows.map((row) => String(row.name || row.Name || ""));
  } catch (error: any) {
    console.warn(
      `Could not read SequelizeMeta (${error.message}); falling back to sequelize-cli`,
    );
    return null;
  }
};

const runMigrations = async (): Promise<void> => {
  console.log("Checking for pending database migrations...");
  const files = listMigrationFiles();
  const applied = await getAppliedMigrationNames();
  if (applied) {
    const appliedNames = new Set(applied.map((name) => name.toLowerCase()));
    const pending = files.filter((file) => !appliedNames.has(file.toLowerCase()));
    if (pending.length === 0) {
      console.log(
        "Migrations already applied. Seeding was not run.",
      );
      return;
    }
    console.log(
      `Applying ${pending.length} pending migration(s): ${pending.join(", ")}`,
    );
  }

  const { stdout, stderr } = await execAsync("npx sequelize-cli db:migrate", {
    cwd: __dirname,
  });
  if (stdout?.trim()) console.log(stdout.trim());
  if (stderr?.trim()) console.warn(stderr.trim());
  console.log("Database migrations applied");
};

dotenv.config();

const executableSchema = makeExecutableSchema({ typeDefs: schema, resolvers });
const authSchema = authDirectiveTransformer(executableSchema);
const pubsub = new PubSub();

const startServer = async () => {
  const app: any = express();

  const corsOptions = {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      const corsEnv = process.env.CORS_ORIGIN;
      if (!origin || !corsEnv || corsEnv === "*") {
        return callback(null, true);
      }
      const allowedOrigins = corsEnv.split(",").map((o) => o.trim());
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Apollo-Require-Preflight",
      "X-Requested-With",
      "x-apollo-operation-name",
      "x-graphql-operation-name",
      "accept",
    ],
  };

  app.use(cors(corsOptions));
  // Express 5 wildcard syntax: "/{*splat}" matches every path, including "/"
  app.options("/{*splat}", cors(corsOptions));

  app.use(express.json({ limit: "50mb" }));
  app.use(
    graphqlUploadExpress({ maxFiles: 2000, maxFileSize: 100 * 1024 * 1024 }),
  );

  app.use(
    session({
      secret: process.env.SESSION_SECRET || "",
      resave: false,
      saveUninitialized: true,
      cookie: { secure: false }, // Set to `true` in production with HTTPS
    }),
  );

  const httpServer = createServer(app);

  const wsServer = new WebSocketServer({
    server: httpServer,
    path: "/subscriptions",
  });

  const serverCleanup = useServer(
    {
      schema: authSchema,
      execute,
      subscribe,
      context: async () => ({ pubsub }),
    },
    wsServer,
  );

  const server = new ApolloServer({
    schema: authSchema,
    plugins: [
      ApolloServerPluginDrainHttpServer({ httpServer }),
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await serverCleanup.dispose();
            },
          };
        },
      },
    ],
  });

  await server.start();

  app.use(
    "/graphql",
    cors(corsOptions),
    express.json(),
    expressMiddleware(server, {
      context: async (req) => {
        const context = await authContext(req as any);
        // Browser origin of the caller (used to check Superset embed allowed
        // domains). Falls back to the Referer's origin; empty for Postman/server calls.
        const headers: any = (req as any)?.req?.headers || {};
        let requestOrigin = String(headers.origin || "");
        if (!requestOrigin && headers.referer) {
          try {
            requestOrigin = new URL(String(headers.referer)).origin;
          } catch {
            requestOrigin = "";
          }
        }
        return {
          ...context,
          requestOrigin,
          pubsub,
        };
      },
    }),
  );

  app.use("/public", express.static("public"));
  app.use(passport.initialize());
  app.use(passport.session());
  app.use("/auth", OAuth);
  const uploadsAbsPath = path.join(__dirname, "uploads");
  
  // Bind multiple route prefixes to catch how Nginx might be proxying the URL
  app.use("/uploads", express.static(uploadsAbsPath));
  app.use("/server/uploads", express.static(uploadsAbsPath));
  app.use("/api/server/uploads", express.static(uploadsAbsPath)); // Catch if Nginx doesn't strip /api
  
  app.use("/images", express.static(path.join(__dirname, "images")));

  app.get("/health", (req: any, res: any) => {
    res.status(200).json({ status: "ok" });
  });

  // ── Serve React Frontend (Production) ────────────────────────────────────
  // Serves the built React app from client/build.
  // All non-API routes return index.html so React Router works correctly.
  const clientBuildPath = path.join(__dirname, "../client/build");
  app.use(express.static(clientBuildPath));
  app.get("/{*splat}", (req: any, res: any) => {
    res.sendFile(path.join(clientBuildPath, "index.html"));
  });

  try {
    await sequelize.authenticate();
  } catch (error: any) {
    console.error(
      `[DB] Server stopped. Cannot reach ${process.env.DATABASE_HOST}:${process.env.DATABASE_PORT}. Migrations were not run. ${error?.message || error}`,
    );
    process.exit(1);
  }
  await runMigrations();

  const PORT = process.env.PORT || 3002;
  httpServer.listen(PORT, () => {
    console.log(
      `🚀 Server ready on port ${PORT} at ${process.env.BASE_URL || `http://localhost:${PORT}`}/graphql`,
    );
  });

  // ETL Scheduler: never blocks or stops the API if Redis / a bridge is unavailable.
  startEtl().catch((error: any) =>
    console.error(`[ETL] Scheduler not started: ${error?.message || error}`),
  );
};

const startEtl = async () => {
  if (process.env.ETL_ENABLED === "false") {
    console.log("[ETL] Disabled (ETL_ENABLED=false)");
    return;
  }
  const { initEtlScheduler, shutdownEtlScheduler } = await import("./src/etl/scheduler");
  const { startCacheBridge, stopCacheBridge } = await import("./src/etl/connectors/cache-bridge-process");
  startCacheBridge();
  await initEtlScheduler();
  const stop = async () => {
    await shutdownEtlScheduler().catch(() => undefined);
    stopCacheBridge();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
};

startServer();
