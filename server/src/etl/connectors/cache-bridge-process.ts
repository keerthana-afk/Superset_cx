import { ChildProcess, spawn } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { etlConfig } from "../config";

let child: ChildProcess | null = null;
let stopping = false;
let restarts = 0;
let lastError = "";

const bridgeSource = () => path.resolve(__dirname, "../../../etl-bridge/cache/CacheBridge.java");

export const cacheBridgeProcessInfo = () => ({
  autostart: etlConfig.cacheBridge.autostart,
  running: !!child && child.exitCode === null,
  restarts,
  lastError,
});

// Starts the Java bridge next to the CX server (ETL_CACHE_BRIDGE_AUTOSTART=true).
export const startCacheBridge = () => {
  if (!etlConfig.cacheBridge.autostart || child) return;
  const jar = etlConfig.cacheBridge.jar;
  if (!jar || !fs.existsSync(jar)) {
    lastError = `CACHE_JDBC_JAR not found (${jar || "not set"})`;
    console.warn(`[ETL] Cache bridge not started: ${lastError}`);
    return;
  }
  if (!etlConfig.cacheBridge.token) {
    // one-time token shared only with the child process
    etlConfig.cacheBridge.token = crypto.randomBytes(24).toString("hex");
  }
  const port = (() => {
    try {
      return new URL(etlConfig.cacheBridge.url).port || "7071";
    } catch {
      return "7071";
    }
  })();
  stopping = false;
  child = spawn(etlConfig.cacheBridge.java, ["-cp", jar, bridgeSource()], {
    env: { ...process.env, ETL_CACHE_BRIDGE_TOKEN: etlConfig.cacheBridge.token, ETL_CACHE_BRIDGE_PORT: port },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout?.on("data", (d) => console.log(`[ETL cache-bridge] ${String(d).trim()}`));
  child.stderr?.on("data", (d) => {
    lastError = String(d).trim().slice(0, 500);
    console.warn(`[ETL cache-bridge] ${lastError}`);
  });
  child.on("exit", (code) => {
    child = null;
    if (stopping) return;
    restarts++;
    const delay = Math.min(60000, 2000 * restarts);
    console.warn(`[ETL] Cache bridge exited (code ${code}); restarting in ${delay / 1000}s`);
    setTimeout(startCacheBridge, delay).unref();
  });
};

export const stopCacheBridge = () => {
  stopping = true;
  if (child) {
    child.kill();
    child = null;
  }
};
