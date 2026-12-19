#!/usr/bin/env bun
import { runInit } from "./init.ts";
import { pzzVersion } from "./lib/versions.ts";

const usage = `Usage: pzz <command> [options]

Commands:
  init [dir]   Initialize the per-repo pzz toolbox (single setup command)
  update [dir] Update pzz and re-run the project's pzz:init script
  setup [dir]  Deprecated alias for init
  logo [name]  Generate a square project logo (badge by default)
  help         Show this help

Options:
  --version, -v  Print the pzz version

Run \`pzz <command> --help\` for command options.`;

const [command, ...args] = Bun.argv.slice(2);

if (command === "setup") {
  await runInit(args, { fromSetup: true });
} else if (command === "init") {
  await runInit(args);
} else if (command === "update") {
  const { runUpdate } = await import("./update.ts");
  await runUpdate(args);
} else if (command === "logo") {
  const { runLogo } = await import("./logo.ts");
  await runLogo(args);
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
