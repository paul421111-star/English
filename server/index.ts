import path from "node:path";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { closeDatabase, createDatabase } from "./db.js";

const config = loadConfig();
const db = createDatabase(config);
const app = createApp({
  db,
  config,
  clientDist: config.nodeEnv === "production" ? path.resolve(process.cwd(), "dist") : undefined,
});

const server = app.listen(config.port, () => {
  console.log(`EnglishOS API running on http://localhost:${config.port}`);
});

function shutdown(signal: string): void {
  console.log(`\n${signal} received. Closing EnglishOS safely.`);
  server.close(() => {
    closeDatabase(db);
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
