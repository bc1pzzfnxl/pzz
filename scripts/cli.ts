#!/usr/bin/env bun
import { runDevTest } from "./dev-test.ts";
import { runInit } from "./init.ts";
import { pzzVersion } from "./lib/versions.ts";

const usage = `Usage: pzz <command> [options]

Commands:
  init [dir]       Initialize the per-repo pzz toolbox (single setup command)
  dev-test [dir]   Run verification, portless dev server and HTTP smoke test
  update [dir]     Update pzz and re-run the project's pzz:init script
  setup [dir]      Deprecated alias for init
  help             Show this help

Options:
  --version, -v  Print the pzz version

Run \`pzz <command> --help\` for command options.`;

const [command, ...args] = Bun.argv.slice(2);

if (command === "setup") {
  await runInit(args, { fromSetup: true });
} else if (command === "init") {
  await runInit(args);
} else if (command === "dev-test") {
  await runDevTest(args);
} else if (command === "update") {
  const { runUpdate } = await import("./update.ts");
  await runUpdate(args);
} else if (command === "help" || command === "--help" || command === "-h") {
  console.log(usage);
} else if (
  command === "--version" ||
  command === "-v" ||
  command === "version"
) {
  console.log(pzzVersion());
} else if (!command) {
  console.error(usage);
  process.exitCode = 1;
} else {
  console.error(`pzz: unknown command "${command}"`);
  console.error(usage);
  process.exitCode = 1;
}
