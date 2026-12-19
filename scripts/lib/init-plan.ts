import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { hasDeepsecScaffold } from "./deepsec.ts";
import { envStyleSnippet } from "./env-style.ts";
import { LAT_PLUGIN_PATH, V1_PLUGIN_MARKER } from "./lat-plugin.ts";
import {
  type AgentFile,
  canInstallWish as canInstallWishHere,
  findAgentsFile,
  hasLegacyWishSkill as hasLegacyWishSkillHere,
  hasLockedProofDirs as hasLockedProofDirsHere,
  hasWishAgents,
  hasWishHook,
  hasWishIgnore,
  type WishConfigStatus,
  wishAgentsSnippet,
  wishConfigStatus,
  wishFilesToWrite,
} from "./wish.ts";

export const TEAR_DEPENDENCY = "@anomaly/tear@0.4.0";

export type AgentsTools = {
  portless: boolean;
  lat: boolean;
  envStyle: boolean;
  wish: boolean;
  deepsec: boolean;
  tear: boolean;
};

const DEFAULT_AGENTS_TOOLS: AgentsTools = {
  portless: true,
  lat: true,
  envStyle: true,
  wish: true,
  deepsec: true,
  tear: true,
};

type Framework = "next" | "vite" | "astro" | "unknown";

type PackageJson = {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export type ProjectInfo = {
  dir: string;
  packageName: string | null;
  hasPackageJson: boolean;
  hasGit: boolean;
  hasDevScript: boolean;
  framework: Framework;
  configFile: string | null;
  ambiguousConfigs: boolean;
  hasPortless: boolean;
  hasPortlessScript: boolean;
  hasLat: boolean;
  hasLatDir: boolean;
  hasLatInitScript: boolean;
  hasLatCheckScript: boolean;
  hasLatPlugin: boolean;
  latPluginV1: boolean;
  hasEnvStyle: boolean;
  hasEnvStyleConfig: boolean;
  hasAgentsFile: boolean;
  hasDocsAgents: boolean;
  hasLogo: boolean;
  wishFilesToWrite: string[];
  agentsFile: AgentFile | null;
  hasWishAgentsSection: boolean;
  hasWishIgnore: boolean;
  wishConfig: WishConfigStatus;
  hasWishHook: boolean;
  hasLockedProofDirs: boolean;
  hasLegacyWishSkill: boolean;
  canInstallWish: boolean;
  hasDeepsecScaffold: boolean;
  canInstallDeepsec: boolean;
  hasTear: boolean;
};

export type InitOptions = {
  portless: boolean;
  lat: boolean;
  opencode: boolean;
  envStyle: boolean;
  writeConfig: boolean;
  agents: boolean;
  logo: boolean;
};

export type InitAction =
  | { type: "git-init" }
  | { type: "add-dependencies"; dependencies: string[] }
  | { type: "add-script"; name: string; command: string }
  | { type: "lat-init" }
  | { type: "write-lat-plugin" }
  | {
      type: "patch-env-style";
      framework: "next" | "vite" | "astro";
      file: string;
    }
  | { type: "write-agents"; tools: AgentsTools }
  | { type: "remove-legacy-wish-skill" }
  | { type: "write-wish-files"; files: string[] }
  | { type: "append-wish-agents"; file: AgentFile }
  | { type: "append-wish-gitignore" }
  | { type: "write-wish-config"; mode: "create" | "update" }
  | { type: "install-wish-hook" }
  | { type: "scaffold-deepsec" }
  | { type: "logo"; name: string };

export type InitPlan = {
  actions: InitAction[];
  notes: string[];
  warnings: string[];
};

function readPackage(dir: string): PackageJson | null {
  const file = join(dir, "package.json");
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as PackageJson;
  } catch {
    throw new Error(`Invalid package.json in ${dir}`);
  }
}

function findConfigs(dir: string, name: string): string[] {
  return ["ts", "mts", "cts", "js", "mjs", "cjs"]
    .map((extension) => `${name}.${extension}`)
    .filter((file) => existsSync(join(dir, file)));
}

function hasDependency(pkg: PackageJson | null, name: string): boolean {
  return Boolean(pkg?.dependencies?.[name] || pkg?.devDependencies?.[name]);
}

function hasGitRepo(dir: string): boolean {
  let current = resolve(dir);
  while (true) {
    if (existsSync(join(current, ".git"))) return true;
    const parent = dirname(current);
    if (parent === current) return false;
    current = parent;
  }
}

export function detectProject(dir: string): ProjectInfo {
  const pkg = readPackage(dir);
  if (!pkg) {
    return {
      dir,
      packageName: null,
      hasPackageJson: false,
      hasGit: hasGitRepo(dir),
      hasDevScript: false,
      framework: "unknown",
      configFile: null,
      ambiguousConfigs: false,
      hasPortless: false,
      hasPortlessScript: false,
      hasLat: false,
      hasLatDir: false,
      hasLatInitScript: false,
      hasLatCheckScript: false,
      hasLatPlugin: false,
      latPluginV1: false,
      hasEnvStyle: false,
      hasEnvStyleConfig: false,
      hasAgentsFile: false,
      hasDocsAgents: false,
      hasLogo: false,
      wishFilesToWrite: [],
      agentsFile: null,
      hasWishAgentsSection: false,
      hasWishIgnore: false,
      wishConfig: "missing",
      hasWishHook: false,
      hasLockedProofDirs: false,
      hasLegacyWishSkill: false,
      canInstallWish: false,
      hasDeepsecScaffold: false,
      canInstallDeepsec: false,
      hasTear: false,
    };
  }

  const nextConfigs = findConfigs(dir, "next.config");
  const viteConfigs = findConfigs(dir, "vite.config");
  const astroConfigs = findConfigs(dir, "astro.config");
  const configFamilies = [nextConfigs, viteConfigs, astroConfigs].filter(
    (files) => files.length > 0,
  );

  let framework: Framework = "unknown";
  let configFiles: string[] = [];
  if (nextConfigs.length > 0 || hasDependency(pkg, "next")) {
    framework = "next";
    configFiles = nextConfigs;
  } else if (viteConfigs.length > 0 || hasDependency(pkg, "vite")) {
    framework = "vite";
    configFiles = viteConfigs;
  } else if (astroConfigs.length > 0 || hasDependency(pkg, "astro")) {
    framework = "astro";
    configFiles = astroConfigs;
  }

  const scripts = pkg.scripts ?? {};
  const hasPortlessScript = scripts["dev:portless"] !== undefined;
  const hasLatDir = existsSync(join(dir, "lat.md"));
  const latPluginFile = join(dir, LAT_PLUGIN_PATH);
  const hasLatPlugin = existsSync(latPluginFile);
  let latPluginV1 = false;
  if (hasLatPlugin) {
    try {
      latPluginV1 = readFileSync(latPluginFile, "utf8").includes(
        V1_PLUGIN_MARKER,
      );
    } catch {
      latPluginV1 = false;
    }
  }
  const configFile =
    configFiles.length === 1 && configFamilies.length === 1
      ? (configFiles[0] ?? null)
      : null;
  let hasEnvStyleConfig = false;
  if (configFile) {
    try {
      const code = readFileSync(join(dir, configFile), "utf8");
      hasEnvStyleConfig =
        framework === "next"
          ? code.includes("withEnvStyles")
          : code.includes("envStyle(");
    } catch {
      hasEnvStyleConfig = false;
    }
  }
  const agentsFile = findAgentsFile(dir);
  return {
    dir,
    packageName: pkg.name ?? null,
    hasPackageJson: true,
    hasGit: hasGitRepo(dir),
    hasDevScript:
      typeof scripts.dev === "string" && scripts.dev.trim().length > 0,
    framework,
    configFile,
    ambiguousConfigs: configFiles.length > 1 || configFamilies.length > 1,
    hasPortless: hasDependency(pkg, "portless"),
    hasPortlessScript,
    hasLat: hasDependency(pkg, "lat.md"),
    hasLatDir,
    hasLatInitScript: scripts["lat:init"] !== undefined,
    hasLatCheckScript: scripts["lat:check"] !== undefined,
    hasLatPlugin,
    latPluginV1,
    hasEnvStyle: hasDependency(pkg, "env.style"),
    hasEnvStyleConfig,
    hasAgentsFile: agentsFile !== null,
    hasDocsAgents: existsSync(join(dir, "docs", "agents")),
    hasLogo:
      ["favicon.svg", "favicon.ico", "favicon.png"].some((file) =>
        existsSync(join(dir, "public", file)),
      ) && existsSync(join(dir, "public", "logo.svg")),
    wishFilesToWrite: wishFilesToWrite(dir),
    agentsFile,
    hasWishAgentsSection: hasWishAgents(dir),
    hasWishIgnore: hasWishIgnore(dir),
    wishConfig: wishConfigStatus(dir),
    hasWishHook: hasWishHook(dir),
    hasLockedProofDirs: hasLockedProofDirsHere(dir),
    hasLegacyWishSkill: hasLegacyWishSkillHere(dir),
    canInstallWish: canInstallWishHere(dir),
    hasDeepsecScaffold: hasDeepsecScaffold(dir),
    canInstallDeepsec: canInstallWishHere(dir),
    hasTear: hasDependency(pkg, "@anomaly/tear"),
  };
}

export function createPlan(info: ProjectInfo, options: InitOptions): InitPlan {
  if (!info.hasPackageJson) {
    throw new Error(
      `No package.json in ${info.dir}. Scaffold the app first, then run pzz init.`,
    );
  }

  const actions: InitAction[] = [];
  const notes: string[] = [];
  const warnings: string[] = [];
  const dependencies: string[] = [];

  if (options.portless) {
    if (!info.hasPortless) dependencies.push("portless");
    if (!info.hasPortlessScript && info.hasDevScript) {
      actions.push({
        type: "add-script",
        name: "dev:portless",
        command: "portless",
      });
    } else if (!info.hasDevScript) {
      warnings.push(
        "No `dev` script found: portless is added but not wired. Add a dev script, then run `portless`.",
      );
    }
  }

  if (options.lat) {
    if (!info.hasLat) dependencies.push("lat.md");
    if (!info.hasLatInitScript) {
      actions.push({
        type: "add-script",
        name: "lat:init",
        command: "lat init",
      });
    }
    if (!info.hasLatCheckScript) {
      actions.push({
        type: "add-script",
        name: "lat:check",
        command: "lat check",
      });
    }
    if (!info.hasLatDir) actions.push({ type: "lat-init" });
    if (options.opencode && (!info.hasLatPlugin || info.latPluginV1)) {
      actions.push({ type: "write-lat-plugin" });
      if (info.latPluginV1) {
        notes.push(
          "Replaced the OpenCode 1 plugin in `.opencode/plugins/lat.ts`: OpenCode 2 only loads `@opencode/plugin` plugins.",
        );
      }
    }
  } else if (options.opencode && info.latPluginV1) {
    notes.push(
      "`.opencode/plugins/lat.ts` targets OpenCode 1 and does not load in OpenCode 2. Run `pzz init` without `--no-lat`, or delete the file.",
    );
  }

  if (options.envStyle) {
    if (!info.hasEnvStyle) dependencies.push("env.style");
    if (
      info.framework === "next" ||
      info.framework === "vite" ||
      info.framework === "astro"
    ) {
      if (info.hasEnvStyleConfig) {
        // Already configured: nothing to do.
      } else if (
        info.configFile &&
        !info.ambiguousConfigs &&
        options.writeConfig
      ) {
        actions.push({
          type: "patch-env-style",
          framework: info.framework,
          file: info.configFile,
        });
      } else {
        notes.push(
          `env.style added. Configure it manually:\n${envStyleSnippet(info.framework)}`,
        );
      }
    } else {
      warnings.push(
        "env.style supports Next.js, Vite and Astro only; no env.style config was written.",
      );
    }
  }

  if (!info.hasTear) dependencies.push(TEAR_DEPENDENCY);

  const agentsTools: AgentsTools = {
    portless: options.portless,
    lat: options.lat,
    envStyle: options.envStyle,
    wish: info.canInstallWish,
    deepsec: info.canInstallDeepsec,
    tear: true,
  };

  if (options.agents && !info.hasAgentsFile) {
    actions.push({ type: "write-agents", tools: agentsTools });
  }

  if (!info.canInstallWish) {
    notes.push(
      "Wish is repo-level and was skipped here: this directory is inside a parent Git repository. Run `pzz init` at the repo root to install it.",
    );
  } else {
    if (info.hasLegacyWishSkill) {
      actions.push({ type: "remove-legacy-wish-skill" });
    }
    if (info.wishFilesToWrite.length > 0) {
      actions.push({ type: "write-wish-files", files: info.wishFilesToWrite });
    }
    if (options.agents) {
      if (info.agentsFile && !info.hasWishAgentsSection) {
        actions.push({ type: "append-wish-agents", file: info.agentsFile });
      }
    } else if (!info.hasWishAgentsSection) {
      notes.push(
        `\`--no-agents\`: skipped the \`## Wish programming\` section in ${info.agentsFile ?? "AGENTS.md"}.`,
      );
    }
    if (!info.hasWishIgnore) {
      actions.push({ type: "append-wish-gitignore" });
    }
    if (info.wishConfig === "missing") {
      actions.push({ type: "write-wish-config", mode: "create" });
    } else if (info.wishConfig === "no-viz") {
      actions.push({ type: "write-wish-config", mode: "update" });
    } else if (info.wishConfig === "invalid") {
      warnings.push(
        '`.wish.json` is not valid JSON; left alone. Add `{"viz": true}` by hand to enable the Wish visual report.',
      );
    }
    if (!info.hasWishHook) {
      actions.push({ type: "install-wish-hook" });
    }
    if (info.hasLockedProofDirs) {
      notes.push(
        "`bench/` or `tests/locked/` already exists: the Wish lock protects existing files there. Set `WISH_LOCKED_PATHS` to change the paths, or add `wish-lock: approved` to a commit or PR to allow a change.",
      );
    }
  }

  if (!info.hasDeepsecScaffold) {
    if (info.canInstallDeepsec) {
      actions.push({ type: "scaffold-deepsec" });
    } else {
      notes.push(
        "Deepsec is repo-level and was skipped here: this directory is inside a parent Git repository. Run `pzz init` at the repo root to scaffold `.deepsec/`.",
      );
    }
  }

  if (options.logo) {
    if (!info.hasLogo) {
      actions.push({
        type: "logo",
        name: info.packageName ?? "pzz",
      });
    } else {
      notes.push(
        "Logo files already exist in `public/`; skipped. Use `pzz logo --force` to overwrite.",
      );
    }
  }

  if (!info.hasDocsAgents) {
    notes.push(
      "Load the `setup-matt-pocock-skills` skill to create `docs/agents/` (issue tracker, triage labels, domain docs).",
    );
  }

  if (options.portless && !info.hasDevScript) {
    notes.push(
      "portless runs the `dev` script; add one before `bun run dev:portless`.",
    );
  }

  if (options.lat && !info.hasLatDir) {
    notes.push(
      "`lat init` runs with defaults when non-interactive. Re-run `bun run lat:init` interactively to add agent hooks and skills.",
    );
  }

  const ordered: InitAction[] = [];
  if (!info.hasGit) ordered.push({ type: "git-init" });
  if (dependencies.length > 0) {
    ordered.push({ type: "add-dependencies", dependencies });
  }
  ordered.push(...actions);

  return { actions: ordered, notes, warnings };
}

export function renderAgentsFile(tools: Partial<AgentsTools> = {}): string {
  const active = { ...DEFAULT_AGENTS_TOOLS, ...tools };
  const lines = [
    "# AGENTS.md",
    "",
    "Repository-level guidance for agents. It adds to the global `AGENTS.md`.",
    "",
    "- This repo is managed by pzz. Use the matching `pzz-*` skill in `.agents/skills/` before acting on a tool; `pzz init` only adds missing files and never overwrites user work. Do not assume a disabled tool is installed.",
    "- After `bun run pzz:update`, run `bun run pzz:init` (preview with `--dry-run`) to apply new dependencies and scaffolds.",
  ];
  if (active.portless) {
    lines.push(
      "- portless: when `portless` is installed, `bun run dev:portless` runs the `dev` script through stable named `.localhost` URLs; use the `pzz-portless` skill for proxy or port issues.",
    );
  }
  if (active.lat) {
    lines.push(
      "- lat.md: when `lat.md/` exists, read the relevant sections before changing code and run `bun run lat:check` after edits; use the `pzz-lat` skill and the OpenCode `lat_*` tools. Never edit lat's generated `lat-md` skill.",
    );
  }
  if (active.envStyle) {
    lines.push(
      "- env.style: when `env.style` is installed, use the `pzz-env-style` skill. It supports Next.js, Vite and Astro. Astro is Vite-based: keep `envStyle()` in `vite.plugins` in `astro.config.*`; never skip it as unsupported.",
    );
  }
  if (active.tear) {
    lines.push(
      "- Tear: when `@anomaly/tear` is installed, use the `pzz-tear` skill. Only write a Tear test when asked or when the risk clearly calls for it, start with pass 1 and a planted-bug proof, and add `.tear-failures/` to `.gitignore` when tests are added.",
    );
  }
  if (active.deepsec) {
    lines.push(
      "- Deepsec: when `.deepsec/` exists, use the `pzz-deepsec` skill. It lives in its own pnpm/npm workspace (Node.js 22+); never run paid AI scans automatically or add `.deepsec/` to the root `.gitignore`.",
    );
  }
  if (active.wish) {
    lines.push(
      "- Wish: use the `pzz-wish` skill for `/wish`, `$wish` or `wish:` goals; locked proof files under `bench/` and `tests/locked/` are read-only for agents.",
    );
  }
  lines.push(
    "- When `docs/agents/` exists, it configures the issue tracker, triage labels and domain docs.",
    "- In a workspace subdirectory, run `bun run pzz:init` at the repository root for repo-level tools (Wish, Deepsec); do not initialize a nested Git repository.",
    "- Run the project's checks before finishing.",
  );
  if (active.wish) {
    lines.push("", wishAgentsSnippet().trimEnd());
  }
  lines.push("");
  return lines.join("\n");
}
