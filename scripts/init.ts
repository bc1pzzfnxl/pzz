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
import {
  isLegacyPzzFile,
  migrateLegacyAgents,
  type NoticeTools,
  renderToolboxNotice,
  upsertManagedBlock,
} from "./lib/agents-notice.ts";
import { hasDeepsecScaffold, scaffoldDeepsec } from "./lib/deepsec.ts";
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
} from "./lib/init-plan.ts";
import { LAT_PLUGIN_PATH, renderLatPlugin } from "./lib/lat-plugin.ts";
import {
  installSkills as installSkillFiles,
  removeLegacyLogoSkill,
  removeSkill,
} from "./lib/skills.ts";
import {
  type AgentFile,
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
  help: boolean;
};

type InitCommandOptions = {
  fromSetup?: boolean;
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
This is the single pzz setup command: it adds pzz and its scripts, installs
skills, dependencies, tools and the managed AGENTS.md notice.

Options:
  --dry-run            Show what would change, do not write
  --no-portless        Do not add portless
  --no-lat             Do not add lat.md
  --no-opencode        Do not write the OpenCode lat plugin
  --no-env-style       Do not add env.style
  --no-write-config    Add env.style but do not edit next/vite/astro config
  --no-agents          Do not write AGENTS.md/CLAUDE.md or the Wish section
  --help, -h           Show this help

Compatibility: --yes, -y is accepted as a no-op.`;

function parseArgs(argv: string[]): Args {
  const args: Args = {
    dir: ".",
    dryRun: false,
    portless: true,
    lat: true,
    opencode: true,
    envStyle: true,
    writeConfig: true,
    agents: true,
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
        // Kept for compatibility: init is always non-interactive.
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
    case "bootstrap-pzz":
      return `bun add -d ${action.dependency}`;
    case "git-init":
      return "git init";
    case "add-dependencies":
      return `bun add -d -E ${action.dependencies.join(" ")}`;
    case "add-script":
      return action.previous
        ? `scripts.${action.name} = "${action.command}" (was "${action.previous}")`
        : `scripts.${action.name} = "${action.command}"`;
    case "remove-script":
      return `remove scripts.${action.name} (was "${action.previous}")`;
    case "install-skills":
      return `install .agents/skills/{${action.skills.join(",")}}`;
    case "remove-stale-skills":
      return `remove local repo-level skills {${action.skills.join(",")}}`;
    case "lat-init":
      return "bun run lat:init";
    case "write-lat-plugin":
      return `write ${LAT_PLUGIN_PATH} (OpenCode 2)`;
    case "patch-env-style":
      return `patch ${action.file} (env.style)`;
    case "upsert-agents":
      return `update the managed pzz notice in ${action.workspace === "subdir" ? "the local AGENTS.md/CLAUDE.md" : "AGENTS.md/CLAUDE.md"}`;
    case "remove-legacy-wish-skill":
      return "remove .agents/skills/wish (renamed pzz-wish)";
    case "remove-legacy-logo-skill":
      return "remove .agents/skills/pzz-logo (logo generation removed)";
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

function addScript(
  dir: string,
  action: Extract<InitAction, { type: "add-script" }>,
): void {
  const file = join(dir, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8")) as {
    scripts?: Record<string, string>;
  };
  pkg.scripts ??= {};
  const current = pkg.scripts[action.name];
  if (action.previous !== undefined) {
    // Only migrate when the script still holds the expected old default.
    if (current !== action.previous && current !== action.command) return;
    pkg.scripts[action.name] = action.command;
  } else {
    if (current !== undefined) return;
    pkg.scripts[action.name] = action.command;
  }
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}

function removeScript(dir: string, name: string, previous: string): void {
  const file = join(dir, "package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8")) as {
    scripts?: Record<string, string>;
  };
  if (!pkg.scripts) return;
  if (pkg.scripts[name] !== previous) return;
  delete pkg.scripts[name];
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}

function upsertAgentsNotice(
  dir: string,
  action: Extract<InitAction, { type: "upsert-agents" }>,
): void {
  const tools: NoticeTools = {
    ...action.tools,
    deepsec: action.tools.deepsec && hasDeepsecScaffold(dir),
  };
  const notice = renderToolboxNotice(tools, action.workspace);
  const files: AgentFile[] = [];
  if (existsSync(join(dir, "AGENTS.md"))) files.push("AGENTS.md");
  if (existsSync(join(dir, "CLAUDE.md"))) files.push("CLAUDE.md");
  if (files.length === 0) files.push("AGENTS.md");

  for (const file of files) {
    const target = join(dir, file);
    const existed = existsSync(target);
    const existing = existed ? readFileSync(target, "utf8") : null;
    if (existing !== null) {
      const migration = migrateLegacyAgents(existing, notice);
      if (migration.matched && migration.clean) {
        writeFileSync(target, migration.content, "utf8");
        console.log(`  migrated ${file} to the managed pzz notice`);
        continue;
      }
    }
    const result = upsertManagedBlock(existing, notice, { title: file });
    if (result.status === "conflict") {
      console.warn(`  warning: left ${file} unchanged (${result.conflict}).`);
      continue;
    }
    if (result.status === "unchanged") continue;
    if (existing !== null && isLegacyPzzFile(existing)) {
      console.warn(
        `  warning: legacy pzz guidance in ${file} was kept; remove the old pzz lines above the managed block.`,
      );
    }
    writeFileSync(target, result.content, "utf8");
    console.log(`  ${existed ? "updated" : "wrote"} ${file} (+ pzz notice)`);
  }
}

async function applyPlan(dir: string, plan: InitPlan): Promise<void> {
  for (const action of plan.actions) {
    switch (action.type) {
      case "bootstrap-pzz": {
        const code = await run(["bun", "add", "-d", action.dependency], dir);
        if (code !== 0) throw new Error("bun add failed");
        break;
      }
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
        addScript(dir, action);
        break;
      case "remove-script":
        removeScript(dir, action.name, action.previous);
        break;
      case "install-skills": {
        const { written } = installSkillFiles(dir, action.skills);
        if (written > 0) {
          console.log(`  installed skills: ${action.skills.join(", ")}`);
        }
        break;
      }
      case "remove-stale-skills":
        for (const skill of action.skills) removeSkill(dir, skill);
        console.log(
          `  removed local repo-level skills: ${action.skills.join(", ")}`,
        );
        break;
      case "lat-init": {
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
      case "upsert-agents":
        upsertAgentsNotice(dir, action);
        break;
      case "remove-legacy-wish-skill":
        removeLegacyWishSkill(dir);
        break;
      case "remove-legacy-logo-skill":
        removeLegacyLogoSkill(dir);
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
    }
  }
}

export async function runInit(
  argv: string[],
  options: InitCommandOptions = {},
): Promise<void> {
  const command = options.fromSetup ? "pzz setup" : "pzz init";
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(
      `${command}: ${error instanceof Error ? error.message : error}`,
    );
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  if (args.help) {
    console.log(usage);
    return;
  }

  if (options.fromSetup) {
    console.warn("  note: `pzz setup` is a deprecated alias for `pzz init`.");
  }

  const dir = resolve(args.dir);
  const pzzRoot = resolve(import.meta.dir, "..");
  if (dir === pzzRoot) {
    console.error(
      `${command}: run it from a target project, or pass its directory.`,
    );
    process.exitCode = 1;
    return;
  }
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

    await applyPlan(dir, plan);
    console.log("pzz init done.");
  } catch (error) {
    console.error(
      `${command}: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
