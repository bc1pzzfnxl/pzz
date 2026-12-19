import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { applyScriptActions, planScripts } from "./lib/scripts.ts";
import { PZZ_PACKAGE } from "./lib/versions.ts";

type Args = {
  dir: string;
  dryRun: boolean;
  help: boolean;
};

const usage = `Usage: pzz update [dir] [options]

Update @bc1pzzfnxl/pzz to latest and re-run the project's pzz:init script.

Options:
  --dry-run            Show what would run, do not write
  --help, -h           Show this help`;

function parseArgs(argv: string[]): Args {
  const args: Args = { dir: ".", dryRun: false, help: false };
  let target = "";
  for (const arg of argv) {
    switch (arg) {
      case "--dry-run":
        args.dryRun = true;
        break;
      case "--help":
      case "-h":
        args.help = true;
        break;
      default:
        if (arg.startsWith("-")) throw new Error(`unknown option ${arg}`);
        if (target) throw new Error("only one target directory is supported");
        target = arg;
    }
  }
  if (target) args.dir = target;
  return args;
}

async function run(command: string[], cwd: string): Promise<number> {
  const proc = Bun.spawn(command, {
    cwd,
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });
  return await proc.exited;
}

export async function runUpdate(argv: string[]): Promise<void> {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(
      `pzz update: ${error instanceof Error ? error.message : error}`,
    );
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  if (args.help) {
    console.log(usage);
    return;
  }

  const dir = resolve(args.dir);
  const pzzRoot = resolve(import.meta.dir, "..");
  if (dir === pzzRoot) {
    console.error(
      "pzz update: run it from a target project, or pass its directory.",
    );
    process.exitCode = 1;
    return;
  }

  const pkgFile = join(dir, "package.json");
  if (!existsSync(pkgFile)) {
    console.error(
      `pzz update: No package.json in ${dir}. Scaffold the app first.`,
    );
    process.exitCode = 1;
    return;
  }

  try {
    console.log(`pzz update ${dir}`);
    console.log(`  + bun add -d ${PZZ_PACKAGE}@latest`);
    console.log("  + bun run pzz:init");
    if (args.dryRun) {
      console.log("dry run: no files changed.");
      return;
    }

    const addCode = await run(
      ["bun", "add", "-d", `${PZZ_PACKAGE}@latest`],
      dir,
    );
    if (addCode !== 0) throw new Error("bun add failed");

    const pkg = JSON.parse(readFileSync(pkgFile, "utf8")) as {
      scripts?: Record<string, string>;
    };
    const scriptPlan = planScripts(pkg.scripts);
    applyScriptActions(dir, scriptPlan.actions);
    for (const action of scriptPlan.actions) {
      if (action.type === "remove-script") {
        console.log(
          `  removed scripts.${action.name} (was "${action.previous}")`,
        );
      } else if (action.previous) {
        console.log(`  updated scripts.${action.name}`);
      }
    }
    for (const name of scriptPlan.custom) {
      console.log(
        `  note: kept custom script ${name}: ${pkg.scripts?.[name] ?? "(empty)"}`,
      );
    }

    const initCode = await run(["bun", "run", "pzz:init"], dir);
    if (initCode !== 0) throw new Error("pzz:init failed");
    console.log("pzz update done.");
  } catch (error) {
    console.error(
      `pzz update: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
