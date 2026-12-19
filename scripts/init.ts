import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { scaffoldDeepsec } from "./lib/deepsec.ts";
import {
  envStyleSnippet,
  patchAstroConfig,
  patchNextConfig,
  patchViteConfig,
} from "./lib/env-style.ts";
import {
  createPlan,
  detectProject,
  type InitAction,
  type InitOptions,
  type InitPlan,
  renderAgentsFile,
} from "./lib/init-plan.ts";
import { LAT_PLUGIN_PATH, renderLatPlugin } from "./lib/lat-plugin.ts";
import {
  appendWishAgents,
  appendWishGitignore,
  installWishHook,
  removeLegacyWishSkill,
  writeWishConfig,
  writeWishFiles,
} from "./lib/wish.ts";

type Args = InitOptions & {
  dir: string;
  dryRun: boolean;
  yes: boolean;
  help: boolean;
};

type PatchPreview =
  | {
      ok: true;
      changed: boolean;
      before?: string;
      after?: string;
      diff?: string;
    }
  | { ok: false; reason: string };

const usage = `Usage: pzz init [dir] [options]

Initialize the per-repo pzz tooling in an existing Bun project.

Options:
  --dry-run            Show what would change, do not write
  --yes, -y            Non-interactive: create lat.md with defaults
  --no-portless        Do not add portless
  --no-lat             Do not add lat.md
  --no-opencode        Do not write the OpenCode lat plugin
  --no-env-style       Do not add env.style
  --no-write-config    Add env.style but do not edit next/vite/astro config
  --no-agents          Do not write AGENTS.md or its Wish section
  --logo               Generate pzz logos in public/ when none exist
  --help, -h           Show this help`;

function parseArgs(argv: string[]): Args {
  const args: Args = {
    dir: ".",
    dryRun: false,
    yes: false,
    portless: true,
    lat: true,
    opencode: true,
    envStyle: true,
    writeConfig: true,
    agents: true,
    logo: false,
    help: false,
  };
  let target = "";

  for (const arg of argv) {
    switch (arg) {
      case "--dry-run":
        args.dryRun = true;
        break;
      case "--yes":
      case "-y":
        args.yes = true;
        break;
      case "--no-portless":
        args.portless = false;
        break;
      case "--no-lat":
        args.lat = false;
        break;
      case "--no-opencode":
        args.opencode = false;
        break;
      case "--no-env-style":
        args.envStyle = false;
        break;
      case "--no-write-config":
        args.writeConfig = false;
        break;
      case "--no-agents":
        args.agents = false;
        break;
      case "--logo":
        args.logo = true;
        break;
      case "--help":
      case "-h":
        args.help = true;
        break;
      default:
        if (arg.startsWith("-")) {
          throw new Error(`unknown option ${arg}`);
        }
        if (target) throw new Error("only one target directory is supported");
        target = arg;
    }
  }

  if (target) args.dir = target;
  return args;
}

function actionLabel(action: InitAction): string {
  switch (action.type) {
    case "git-init":
      return "git init";
    case "add-dependencies":
      return `bun add -d -E ${action.dependencies.join(" ")}`;
    case "add-script":
      return `scripts.${action.name} = "${action.command}"`;
    case "lat-init":
      return "bun run lat:init";
    case "write-lat-plugin":
      return `write ${LAT_PLUGIN_PATH} (OpenCode 2)`;
    case "patch-env-style":
      return `patch ${action.file} (env.style)`;
    case "write-agents":
      return "write AGENTS.md";
    case "remove-legacy-wish-skill":
      return "remove .agents/skills/wish (renamed pzz-wish)";
    case "write-wish-files":
      return `write ${action.files.join(", ")}`;
    case "append-wish-agents":
      return `add the Wish programming section to ${action.file}`;
    case "append-wish-gitignore":
      return "add .wish/ to .gitignore";
    case "write-wish-config":
      return `${action.mode === "create" ? "write" : "update"} .wish.json (viz: true)`;
    case "install-wish-hook":
      return "install the Wish lock git hook (commit-msg)";
    case "scaffold-deepsec":
      return "scaffold .deepsec with deepsec@2.3.16 init --scaffold-only";
    case "logo":
      return "generate logo files in public/";
  }
}

function printPlan(plan: InitPlan): void {
  for (const action of plan.actions) {
    console.log(`  + ${actionLabel(action)}`);
  }
  for (const note of plan.notes) {
    console.log(`  note: ${note}`);
  }
  for (const warning of plan.warnings) {
    console.warn(`  warning: ${warning}`);
  }
}

async function run(
  command: string[],
  cwd: string,
  stdio: "inherit" | "ignore" = "inherit",
): Promise<number> {
  const proc = Bun.spawn(command, {
    cwd,
    stdin: stdio,
    stdout: stdio,
    stderr: stdio,
  });
  return await proc.exited;
}

async function runNonInteractive(
  command: string[],
  cwd: string,
): Promise<number> {
  const proc = Bun.spawn(command, {
    cwd,
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
  });
  return await proc.exited;
}

async function unifiedDiff(
  before: string,
  after: string,
  file: string,
): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), "pzz-init-"));
  try {
    writeFileSync(join(dir, "before"), before);
    writeFileSync(join(dir, "after"), after);
    const proc = Bun.spawn(
      ["git", "diff", "--no-index", "--no-color", "--", "before", "after"],
      { cwd: dir, stdout: "pipe", stderr: "pipe" },
    );
    const output = await new Response(proc.stdout).text();
    if (!output.trim()) return "";
    return output
      .replaceAll("a/before", `a/${file}`)
      .replaceAll("b/after", `b/${file}`)
      .trimEnd();
  } catch {
    return "";
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function previewPatch(
  dir: string,
  action: Extract<InitAction, { type: "patch-env-style" }>,
): Promise<PatchPreview> {
  const file = join(dir, action.file);
  const before = readFileSync(file, "utf8");
  const result =
    action.framework === "next"
      ? patchNextConfig(before)
      : action.framework === "astro"
        ? patchAstroConfig(before)
        : patchViteConfig(before);
  if (!result.ok) return { ok: false, reason: result.reason };
  if (!result.changed) return { ok: true, changed: false };
  return {
    ok: true,
    changed: true,
    before,
    after: result.code,
    diff: await unifiedDiff(before, result.code, action.file),
  };
}

function addScript(dir: string, name: string, command: string): void {
  const file = join(dir, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8")) as {
    scripts?: Record<string, string>;
  };
  pkg.scripts ??= {};
  if (pkg.scripts[name] !== undefined) return;
  pkg.scripts[name] = command;
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}

function writeAgents(
  dir: string,
  tools: Parameters<typeof renderAgentsFile>[0],
): void {
  if (
    existsSync(join(dir, "AGENTS.md")) ||
    existsSync(join(dir, "CLAUDE.md"))
  ) {
    return;
  }
  writeFileSync(join(dir, "AGENTS.md"), renderAgentsFile(tools), "utf8");
}

async function applyPlan(
  dir: string,
  plan: InitPlan,
  args: Args,
): Promise<void> {
  for (const action of plan.actions) {
    switch (action.type) {
      case "git-init": {
        const code = await run(["git", "init"], dir);
        if (code !== 0) throw new Error("git init failed");
        break;
      }
      case "add-dependencies": {
        const code = await run(
          ["bun", "add", "-d", "-E", ...action.dependencies],
          dir,
        );
        if (code !== 0) throw new Error("bun add failed");
        break;
      }
      case "add-script":
        addScript(dir, action.name, action.command);
        break;
      case "lat-init": {
        if (args.yes || !process.stdin.isTTY) {
          const code = await runNonInteractive(["bun", "run", "lat:init"], dir);
          if (code !== 0) {
            console.warn("  warning: `lat init` failed; run it manually.");
          } else {
            console.log(
              "  note: lat.md created with defaults; re-run `bun run lat:init` interactively to add agent hooks.",
            );
          }
          break;
        }
        const code = await run(["bun", "run", "lat:init"], dir);
        if (code !== 0) {
          console.warn("  warning: `lat init` failed; run it manually.");
        }
        break;
      }
      case "write-lat-plugin": {
        const file = join(dir, LAT_PLUGIN_PATH);
        mkdirSync(join(dir, ".opencode", "plugins"), { recursive: true });
        writeFileSync(file, renderLatPlugin(), "utf8");
        console.log(`  wrote ${file}`);
        break;
      }
      case "patch-env-style": {
        const preview = await previewPatch(dir, action);
        if (!preview.ok) {
          console.warn(
            `  warning: could not patch ${action.file}: ${preview.reason}`,
          );
          console.log(
            `  note: add env.style manually:\n${envStyleSnippet(action.framework)}`,
          );
          break;
        }
        if (!preview.changed) {
          console.log(
            `  note: ${action.file} already configured for env.style.`,
          );
          break;
        }
        if (preview.diff) console.log(preview.diff);
        writeFileSync(join(dir, action.file), preview.after ?? "", "utf8");
        break;
      }
      case "write-agents":
        writeAgents(dir, action.tools);
        break;
      case "remove-legacy-wish-skill":
        removeLegacyWishSkill(dir);
        break;
      case "write-wish-files":
        writeWishFiles(dir, action.files);
        break;
      case "append-wish-agents":
        appendWishAgents(dir, action.file);
        break;
      case "append-wish-gitignore":
        appendWishGitignore(dir);
        break;
      case "write-wish-config":
        writeWishConfig(dir);
        break;
      case "install-wish-hook":
        await installWishHook(dir);
        break;
      case "scaffold-deepsec":
        await scaffoldDeepsec(dir);
        break;
      case "logo": {
        const { generateInitLogos } = await import("./lib/logo/files.ts");
        const result = generateInitLogos(action.name, join(dir, "public"));
        for (const file of result.written) console.log(`  wrote ${file}`);
        for (const file of result.skipped) console.log(`  skipped ${file}`);
        break;
      }
    }
  }
}

export async function runInit(argv: string[]): Promise<void> {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(
      `pzz init: ${error instanceof Error ? error.message : error}`,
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
  console.log(`pzz init ${dir}`);

  try {
    const info = detectProject(dir);
    const plan = createPlan(info, args);
    printPlan(plan);

    if (args.dryRun) {
      for (const action of plan.actions) {
        if (action.type !== "patch-env-style") continue;
        const preview = await previewPatch(dir, action);
        if (!preview.ok) {
          console.warn(
            `  warning: could not patch ${action.file}: ${preview.reason}`,
          );
          continue;
        }
        if (preview.changed && preview.diff) console.log(preview.diff);
      }
      console.log("dry run: no files changed.");
      return;
    }

    await applyPlan(dir, plan, args);
    console.log("pzz init done.");
  } catch (error) {
    console.error(
      `pzz init: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
