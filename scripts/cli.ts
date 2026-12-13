#!/usr/bin/env bun
import { runInit } from "./init.ts";

const usage = `Usage: pzz <command> [options]

Commands:
  setup [dir]  Add pzz to a project's devDependencies and scripts
  init [dir]   Initialize the per-repo pzz tooling in an existing project
  logo [name]  Generate a square project logo (badge by default)
  help         Show this help

Run \`pzz <command> --help\` for command options.`;

const [command, ...args] = Bun.argv.slice(2);

if (command === "setup") {
  const { runSetup } = await import("./setup.ts");
  await runSetup(args);
} else if (command === "init") {
  await runInit(args);
} else if (command === "logo") {
  const { runLogo } = await import("./logo.ts");
  await runLogo(args);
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
