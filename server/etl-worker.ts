/*
 Standalone ETL worker: `npm run etl:worker`.
 Runs scheduled ETL jobs without the web server (set ETL_WORKER_ENABLED=false and
 ETL_EXTERNAL_WORKER=true on the API instances so only this process executes jobs).
 Database migrations are applied by the API server, not here.
*/
import "./src/tls-bypass";
import dotenv from "dotenv";
dotenv.config();

import { sequelize } from "./src/models";
import { initEtlScheduler, shutdownEtlScheduler } from "./src/etl/scheduler";
import { startCacheBridge, stopCacheBridge } from "./src/etl/connectors/cache-bridge-process";

const main = async () => {
  await sequelize.authenticate();
  startCacheBridge();
  await initEtlScheduler({ worker: true });
  console.log("[ETL] Worker running. Press Ctrl+C to stop.");
  const stop = async () => {
    await shutdownEtlScheduler().catch(() => undefined);
    stopCacheBridge();
    await sequelize.close().catch(() => undefined);
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
};

main().catch((e) => {
  console.error(`[ETL] Worker failed to start: ${e?.message || e}`);
  process.exit(1);
});
