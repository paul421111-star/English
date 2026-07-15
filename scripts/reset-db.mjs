import { rm } from "node:fs/promises";
import path from "node:path";

const configured = process.env.DATABASE_PATH ?? "server/data/englishos.db";
if (configured === ":memory:") {
  console.log("DATABASE_PATH is in-memory; nothing to remove.");
  process.exit(0);
}

const databasePath = path.resolve(process.cwd(), configured);
await Promise.all(
  [databasePath, `${databasePath}-wal`, `${databasePath}-shm`].map((file) =>
    rm(file, { force: true }),
  ),
);

console.log(`Removed local database files at ${databasePath}.`);
