#!/usr/bin/env node
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");

const result = spawnSync(
  "bun",
  [join(__dirname, "../scripts/cli.ts"), ...process.argv.slice(2)],
  { stdio: "inherit" },
);

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
