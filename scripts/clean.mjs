import { rm } from "node:fs/promises";

await Promise.all(
  ["dist", "dist-server", "coverage"].map((directory) =>
    rm(new URL(`../${directory}`, import.meta.url), { recursive: true, force: true }),
  ),
);

console.log("Removed build and coverage artifacts.");
