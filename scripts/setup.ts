import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import {
  createSetupPlan,
  detectTarget,
  type SetupAction,
  type SetupPlan,
  type SetupVersions,
} from "./lib/setup-plan.ts";

type Args = {
  dir: string;
  source: string;
  dryRun: boolean;
  help: boolean;
};

const usage = `Usage: pzz setup [dir] [options]

Clone pzz into tools/pzz and wire the local scripts.

Options:
  --source <url|path>  pzz repository (default: GitHub)
  --dry-run            Show what would change, do not write
  --help, -h           Show this help`;

function parseArgs(argv: string[]): Args {
  const args: Args = {
    dir: ".",
    source: "https://github.com/bc1pzzfnxl/pzz.git",
    dryRun: false,
    help: false,
  };
  let target = "";

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case "--source": {
        const value = argv[++index];
        if (!value) throw new Error("--source requires a URL or path");
        args.source = value;
        break;
      }
      case "--dry-run":
        args.dryRun = true;
        break;
      case "--help":
      case "-h":
        args.help = true;
        break;
      default:
        if (arg?.startsWith("-")) throw new Error(`unknown option ${arg}`);
        if (target) throw new Error("only one target directory is supported");
        target = arg ?? ".";
    }
  }

  if (target) args.dir = target;
  return args;
}

function readVersions(): SetupVersions {
  const pkg = JSON.parse(
    readFileSync(resolve(import.meta.dir, "../package.json"), "utf8"),
  ) as { dependencies?: Record<string, string> };
  const magicast = pkg.dependencies?.magicast;
  const textToSvg = pkg.dependencies?.["text-to-svg"];
  if (!magicast || !textToSvg) {
    throw new Error("pzz package.json is missing magicast or text-to-svg");
  }
  return { magicast, textToSvg };
}

function actionLabel(action: SetupAction, source: string): string {
  switch (action.type) {
    case "git-init":
      return "git init";
    case "clone":
      return `git clone ${source} tools/pzz`;
    case "gitignore":
      return "add tools/pzz/ to .gitignore";
    case "add-script":
      return `scripts.${action.name} = "${action.command}"`;
    case "add-dependencies":
      return `bun add -d -E ${action.dependencies.join(" ")}`;
    case "install-skill":
      return "install .agents/skills/pzz-logo/SKILL.md";
  }
}

function printPlan(plan: SetupPlan, source: string): void {
  for (const action of plan.actions) {
    console.log(`  + ${actionLabel(action, source)}`);
  }
  for (const note of plan.notes) console.log(`  note: ${note}`);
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

function addScripts(dir: string, plan: SetupPlan): void {
  const actions = plan.actions.filter(
    (action): action is Extract<SetupAction, { type: "add-script" }> =>
      action.type === "add-script",
  );
  if (actions.length === 0) return;

  const file = join(dir, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8")) as {
    scripts?: Record<string, string>;
  };
  pkg.scripts ??= {};
  for (const action of actions) {
    pkg.scripts[action.name] = action.command;
  }
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}

async function applyPlan(
  dir: string,
  plan: SetupPlan,
  source: string,
): Promise<void> {
  for (const action of plan.actions) {
    switch (action.type) {
      case "git-init": {
        const code = await run(["git", "init"], dir);
        if (code !== 0) throw new Error("git init failed");
        break;
      }
      case "clone": {
        const code = await run(["git", "clone", source, "tools/pzz"], dir);
        if (code !== 0) throw new Error("git clone failed");
        break;
      }
      case "gitignore": {
        const file = join(dir, ".gitignore");
        const current = existsSync(file) ? readFileSync(file, "utf8") : "";
        const prefix = current === "" || current.endsWith("\n") ? "" : "\n";
        writeFileSync(file, `${current}${prefix}tools/pzz/\n`, "utf8");
        break;
      }
      case "add-script":
        break;
      case "add-dependencies": {
        const code = await run(
          ["bun", "add", "-d", "-E", ...action.dependencies],
          dir,
        );
        if (code !== 0) throw new Error("bun add failed");
        break;
      }
      case "install-skill": {
        const source = join(
          dir,
          "tools",
          "pzz",
          "skills",
          "pzz-logo",
          "SKILL.md",
        );
        const fallback = resolve(
          import.meta.dir,
          "../skills/pzz-logo/SKILL.md",
        );
        const skillSource = existsSync(source) ? source : fallback;
        if (!existsSync(skillSource)) {
          console.warn("  warning: pzz-logo/SKILL.md not found; skipped.");
          break;
        }
        const target = join(dir, ".agents", "skills", "pzz-logo", "SKILL.md");
        if (existsSync(target)) break;
        mkdirSync(join(dir, ".agents", "skills", "pzz-logo"), {
          recursive: true,
        });
        copyFileSync(skillSource, target);
        break;
      }
    }
  }
  addScripts(dir, plan);
}

export async function runSetup(argv: string[]): Promise<void> {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(
      `pzz setup: ${error instanceof Error ? error.message : error}`,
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
      "pzz setup: run it from a target project, or pass its directory.",
    );
    process.exitCode = 1;
    return;
  }

  try {
    const info = detectTarget(dir);
    const plan = createSetupPlan(info, readVersions());
    console.log(`pzz setup ${dir}`);
    printPlan(plan, args.source);

    if (args.dryRun) {
      console.log("dry run: no files changed.");
      return;
    }

    await applyPlan(dir, plan, args.source);
    console.log("pzz setup done.");
    console.log(
      "Next: review `git status`, then run `bun run pzz:init --logo`.",
    );
  } catch (error) {
    console.error(
      `pzz setup: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
