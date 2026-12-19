import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  managedBlockStatus,
  type NoticeTools,
  type NoticeWorkspace,
  renderToolboxNotice,
} from "./agents-notice.ts";
import { hasDeepsecScaffold } from "./deepsec.ts";
import { configUsesEnvStyle, envStyleSnippet } from "./env-style.ts";
import { LAT_PLUGIN_PATH, V1_PLUGIN_MARKER } from "./lat-plugin.ts";
import { planScripts } from "./scripts.ts";
import {
  missingSkills,
  skillsForWorkspace,
  staleRepoLevelSkills,
} from "./skills.ts";
import {
  ENV_STYLE_VERSION,
  LAT_VERSION,
  PORTLESS_VERSION,
  PZZ_PACKAGE,
  pzzVersion,
  TEAR_DEPENDENCY,
  TEAR_VERSION,
  TOOL_DEPENDENCIES,
} from "./versions.ts";
import {
  type AgentFile,
  canInstallWish as canInstallWishHere,
  findAgentsFile,
  foreignCommitMsgHook,
  hasLegacyWishSkill as hasLegacyWishSkillHere,
  hasLockedProofDirs as hasLockedProofDirsHere,
  hasWishAgentsInFile,
  hasWishHook,
  hasWishIgnore,
  type WishConfigStatus,
  wishConfigStatus,
  wishFilesToWrite,
} from "./wish.ts";

export { TEAR_DEPENDENCY };

export type AgentsTools = {
  portless: boolean;
  lat: boolean;
  envStyle: boolean;
  wish: boolean;
  deepsec: boolean;
  tear: boolean;
};

type Framework = "next" | "vite" | "astro" | "unknown";

type PackageJson = {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

type DependencyVersions = {
  portless: string | null;
  lat: string | null;
  envStyle: string | null;
  tear: string | null;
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
  scripts: Record<string, string>;
  hasPzzDependency: boolean;
  dependencyVersions: DependencyVersions;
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
  agentFiles: AgentFile[];
  hasDocsAgents: boolean;
  hasLogo: boolean;
  wishFilesToWrite: string[];
  agentsFile: AgentFile | null;
  hasWishAgentsSection: boolean;
  hasWishIgnore: boolean;
  wishConfig: WishConfigStatus;
  hasWishHook: boolean;
  foreignWishHook: string | null;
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
  | { type: "bootstrap-pzz"; dependency: string }
  | { type: "git-init" }
  | { type: "add-dependencies"; dependencies: string[] }
  | {
      type: "add-script";
      name: string;
      command: string;
      previous?: string;
    }
  | { type: "install-skills"; skills: string[] }
  | { type: "remove-stale-skills"; skills: string[] }
  | { type: "lat-init" }
  | { type: "write-lat-plugin" }
  | {
      type: "patch-env-style";
      framework: "next" | "vite" | "astro";
      file: string;
    }
  | {
      type: "upsert-agents";
      tools: AgentsTools;
      workspace: NoticeWorkspace;
    }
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

function dependencyVersion(
  pkg: PackageJson | null,
  name: string,
): string | null {
  return pkg?.dependencies?.[name] ?? pkg?.devDependencies?.[name] ?? null;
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
      scripts: {},
      hasPzzDependency: false,
      dependencyVersions: {
        portless: null,
        lat: null,
        envStyle: null,
        tear: null,
      },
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
      agentFiles: [],
      hasDocsAgents: false,
      hasLogo: false,
      wishFilesToWrite: [],
      agentsFile: null,
      hasWishAgentsSection: false,
      hasWishIgnore: false,
      wishConfig: "missing",
      hasWishHook: false,
      foreignWishHook: null,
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
  if (configFile && framework !== "unknown") {
    try {
      hasEnvStyleConfig = configUsesEnvStyle(
        readFileSync(join(dir, configFile), "utf8"),
        framework,
      );
    } catch {
      hasEnvStyleConfig = false;
    }
  }
  const agentFiles: AgentFile[] = [];
  if (existsSync(join(dir, "AGENTS.md"))) agentFiles.push("AGENTS.md");
  if (existsSync(join(dir, "CLAUDE.md"))) agentFiles.push("CLAUDE.md");
  const agentsFile = findAgentsFile(dir);
  const canInstallWish = canInstallWishHere(dir);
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
    scripts,
    hasPzzDependency: hasDependency(pkg, PZZ_PACKAGE),
    dependencyVersions: {
      portless: dependencyVersion(pkg, "portless"),
      lat: dependencyVersion(pkg, "lat.md"),
      envStyle: dependencyVersion(pkg, "env.style"),
      tear: dependencyVersion(pkg, "@anomaly/tear"),
    },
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
    agentFiles,
    hasDocsAgents: existsSync(join(dir, "docs", "agents")),
    hasLogo:
      ["favicon.svg", "favicon.ico", "favicon.png"].some((file) =>
        existsSync(join(dir, "public", file)),
      ) && existsSync(join(dir, "public", "logo.svg")),
    wishFilesToWrite: wishFilesToWrite(dir),
    agentsFile,
    hasWishAgentsSection: agentsFile
      ? hasWishAgentsInFile(dir, agentsFile)
      : false,
    hasWishIgnore: hasWishIgnore(dir),
    wishConfig: wishConfigStatus(dir),
    hasWishHook: hasWishHook(dir),
    foreignWishHook: foreignCommitMsgHook(dir),
    hasLockedProofDirs: hasLockedProofDirsHere(dir),
    hasLegacyWishSkill: hasLegacyWishSkillHere(dir),
    canInstallWish,
    hasDeepsecScaffold: hasDeepsecScaffold(dir),
    canInstallDeepsec: canInstallWish,
    hasTear: hasDependency(pkg, "@anomaly/tear"),
  };
}

function noteVersionMismatch(
  notes: string[],
  tool: string,
  installed: string | null,
  expected: string,
): void {
  if (installed !== null && installed !== expected) {
    notes.push(
      `Installed ${tool} version \`${installed}\` differs from the tested \`${expected}\`; left unchanged.`,
    );
  }
}

function noticeFor(
  info: ProjectInfo,
  tools: AgentsTools,
): { notice: string; workspace: NoticeWorkspace } {
  const workspace: NoticeWorkspace = info.canInstallWish ? "root" : "subdir";
  return {
    notice: renderToolboxNotice(
      { ...tools, logo: true } satisfies NoticeTools,
      workspace,
    ),
    workspace,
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

  if (!info.hasPzzDependency) {
    actions.push({
      type: "bootstrap-pzz",
      dependency: `${PZZ_PACKAGE}@^${pzzVersion()}`,
    });
  }

  if (options.portless) {
    if (!info.hasPortless) dependencies.push(TOOL_DEPENDENCIES.portless);
    noteVersionMismatch(
      notes,
      "portless",
      info.dependencyVersions.portless,
      PORTLESS_VERSION,
    );
  }
  if (options.lat) {
    if (!info.hasLat) dependencies.push(TOOL_DEPENDENCIES.lat);
    noteVersionMismatch(
      notes,
      "lat.md",
      info.dependencyVersions.lat,
      LAT_VERSION,
    );
  }
  if (options.envStyle) {
    if (!info.hasEnvStyle) dependencies.push(TOOL_DEPENDENCIES.envStyle);
    noteVersionMismatch(
      notes,
      "env.style",
      info.dependencyVersions.envStyle,
      ENV_STYLE_VERSION,
    );
  }
  if (!info.hasTear) dependencies.push(TEAR_DEPENDENCY);
  noteVersionMismatch(
    notes,
    "@anomaly/tear",
    info.dependencyVersions.tear,
    TEAR_VERSION,
  );
  if (dependencies.length > 0) {
    actions.push({ type: "add-dependencies", dependencies });
  }

  if (!info.hasGit) actions.push({ type: "git-init" });

  const scriptPlan = planScripts(info.scripts);
  actions.push(...scriptPlan.actions);
  for (const name of scriptPlan.custom) {
    notes.push(
      `Kept custom script \`${name}\`: ${info.scripts[name] ?? "(empty)"}`,
    );
  }

  const activeSkills = skillsForWorkspace(
    info.canInstallWish,
    info.canInstallDeepsec,
  );
  if (info.hasLegacyWishSkill) {
    actions.push({ type: "remove-legacy-wish-skill" });
  }
  const missing = missingSkills(info.dir, activeSkills);
  if (missing.length > 0) {
    actions.push({ type: "install-skills", skills: missing });
  }
  const staleSkills = staleRepoLevelSkills(info.dir, activeSkills);
  if (staleSkills.removable.length > 0) {
    actions.push({
      type: "remove-stale-skills",
      skills: staleSkills.removable,
    });
  }
  if (staleSkills.modified.length > 0) {
    warnings.push(
      `Repo-level skill(s) ${staleSkills.modified.map((skill) => `\`${skill}\``).join(", ")} have local changes in this workspace subdirectory; left in place. Run pzz init at the repository root.`,
    );
  }

  if (options.portless) {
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
    const envAdded = !info.hasEnvStyle;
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
          `${envAdded ? "env.style added." : "env.style is installed."} Configure it manually:\n${envStyleSnippet(info.framework)}`,
        );
      }
    } else {
      warnings.push(
        "env.style supports Next.js, Vite and Astro only; no env.style config was written.",
      );
    }
  }

  if (!info.canInstallWish) {
    notes.push(
      "Wish is repo-level and was skipped here: this directory is inside a parent Git repository. Run `pzz init` at the repo root to install it.",
    );
  } else {
    if (info.wishFilesToWrite.length > 0) {
      actions.push({ type: "write-wish-files", files: info.wishFilesToWrite });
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
      if (info.foreignWishHook) {
        warnings.push(
          `A foreign commit-msg hook exists at ${info.foreignWishHook}; add the wish-lock-check line manually (see scripts/install-wish-lock-hooks.sh).`,
        );
      } else {
        actions.push({ type: "install-wish-hook" });
      }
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

  const agentsTools: AgentsTools = {
    portless: options.portless,
    lat: options.lat,
    envStyle: options.envStyle,
    tear: true,
    wish: info.canInstallWish,
    deepsec: info.canInstallDeepsec,
  };

  if (options.agents) {
    const { notice, workspace } = noticeFor(info, agentsTools);
    const files: AgentFile[] =
      info.agentFiles.length > 0 ? info.agentFiles : ["AGENTS.md"];
    let noticeNeeded = false;
    for (const file of files) {
      const target = join(info.dir, file);
      const existing = existsSync(target) ? readFileSync(target, "utf8") : null;
      const status = managedBlockStatus(existing, notice, { title: file });
      if (status === "conflict") {
        warnings.push(
          `Left ${file} unchanged: pzz managed markers are malformed or duplicated. Fix them, then run pzz init again.`,
        );
      } else if (status !== "unchanged") {
        noticeNeeded = true;
      }
    }
    if (noticeNeeded) {
      actions.push({ type: "upsert-agents", tools: agentsTools, workspace });
    }
  }

  if (info.canInstallWish) {
    const wishTargets: AgentFile[] =
      info.agentFiles.length > 0 ? info.agentFiles : ["AGENTS.md"];
    if (options.agents) {
      for (const file of wishTargets) {
        const exists = existsSync(join(info.dir, file));
        if (!exists || !hasWishAgentsInFile(info.dir, file)) {
          actions.push({ type: "append-wish-agents", file });
        }
      }
    } else if (
      info.agentFiles.some((file) => !hasWishAgentsInFile(info.dir, file))
    ) {
      notes.push(
        `\`--no-agents\`: skipped the \`## Wish programming\` section in ${info.agentFiles.join(" / ")}.`,
      );
    }
  }

  return { actions, notes, warnings };
}
