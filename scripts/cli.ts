#!/usr/bin/env bun
import { runInit } from "./init.ts";

const usage = `Usage: pzz <command> [options]

Commands:
  init [dir]   Initialize the per-repo pzz tooling in an existing project
  help         Show this help

Run \`pzz init --help\` for init options.`;

const [command, ...args] = Bun.argv.slice(2);

if (command === "init") {
  await runInit(args);
} else if (command === "help" || command === "--help" || command === "-h") {
  console.log(usage);
} else if (!command) {
  console.error(usage);
  process.exitCode = 1;
} else {
  console.error(`pzz: unknown command "${command}"`);
  console.error(usage);
  process.exitCode = 1;
}
