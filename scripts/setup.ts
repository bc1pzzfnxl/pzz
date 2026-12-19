import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { renderAgentsFile } from "./lib/init-plan.ts";
import {
  createSetupPlan,
  detectTarget,
  type SetupAction,
  type SetupPlan,
  type SetupVersions,
  SKILLS,
} from "./lib/setup-plan.ts";
import {
  appendWishAgents,
  appendWishGitignore,
  findAgentsFile,
  hasWishAgents,
  hasWishHook,
  hasWishIgnore,
  installWishHook,
  isGitRoot,
  removeLegacyWishSkill,
  wishFilesToWrite,
  writeWishConfig,
  writeWishFiles,
} from "./lib/wish.ts";

type Args = {
  dir: string;
  dryRun: boolean;
  help: boolean;
};

const usage = `Usage: pzz setup [dir] [options]

Add pzz to a project's devDependencies and wire the pzz:* scripts.

Options:
  --dry-run            Show what would change, do not write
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

function readVersions(): SetupVersions {
  const pkg = JSON.parse(
    readFileSync(resolve(import.meta.dir, "../package.json"), "utf8"),
  ) as { version?: string };
  if (!pkg.version) throw new Error("pzz package.json is missing a version");
  return { pzz: pkg.version };
}

function actionLabel(action: SetupAction): string {
  switch (action.type) {
    case "add-dependency":
      return `bun add -d ${action.dependency}`;
    case "add-script":
      return `scripts.${action.name} = "${action.command}"`;
    case "install-skills":
      return `install .agents/skills/{${SKILLS.join(",")}}/SKILL.md`;
    case "install-wish-kit":
      return "install the Wish kit (scripts, .wish.json, AGENTS.md, hook)";
  }
}

function printPlan(plan: SetupPlan): void {
  for (const action of plan.actions) {
    console.log(`  + ${actionLabel(action)}`);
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

function installSkills(dir: string): void {
  removeLegacyWishSkill(dir);
  for (const skill of SKILLS) {
    const source = resolve(import.meta.dir, `../skills/${skill}/SKILL.md`);
    if (!existsSync(source)) {
      console.warn(`  warning: ${skill}/SKILL.md not found in the package.`);
      continue;
    }
    const target = join(dir, ".agents", "skills", skill, "SKILL.md");
    mkdirSync(join(dir, ".agents", "skills", skill), { recursive: true });
    copyFileSync(source, target);
  }
}

async function installWishKit(dir: string): Promise<void> {
  removeLegacyWishSkill(dir);
  const files = wishFilesToWrite(dir);
  if (files.length > 0) writeWishFiles(dir, files);
  const agentsFile = findAgentsFile(dir);
  if (!agentsFile) {
    writeFileSync(join(dir, "AGENTS.md"), renderAgentsFile(), "utf8");
    console.log("  wrote AGENTS.md (+ Wish programming)");
  } else if (!hasWishAgents(dir)) {
    appendWishAgents(dir, agentsFile);
  }
  if (!hasWishIgnore(dir)) appendWishGitignore(dir);
  writeWishConfig(dir);
  if (isGitRoot(dir) && !hasWishHook(dir)) await installWishHook(dir);
}

async function applyPlan(dir: string, plan: SetupPlan): Promise<void> {
  for (const action of plan.actions) {
    switch (action.type) {
      case "add-dependency": {
        const code = await run(["bun", "add", "-d", action.dependency], dir);
        if (code !== 0) throw new Error("bun add failed");
        break;
      }
      case "add-script":
        break;
      case "install-skills":
        installSkills(dir);
        break;
      case "install-wish-kit":
        await installWishKit(dir);
        break;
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
    printPlan(plan);

    if (args.dryRun) {
      console.log("dry run: no files changed.");
      return;
    }

    await applyPlan(dir, plan);
    console.log("pzz setup done.");
    console.log("Next: run `bun run pzz:init --logo`.");
  } catch (error) {
    console.error(
      `pzz setup: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
