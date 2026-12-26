import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { managedBlockStatus, renderToolboxNotice } from "./agents-notice.ts";
import { configUsesEnvStyle, envStyleSnippet } from "./env-style.ts";
import { missingGitignoreEntries } from "./gitignore.ts";
import { planScripts } from "./scripts.ts";
import {
  hasLegacyDeepsecSkill,
  hasLegacyLogoSkill,
  missingSkills,
} from "./skills.ts";
import {
  isPzzVitePlusConfig,
  isVitePlusConfig,
  VITE_PLUS_CONFIG_FILE,
} from "./vite-plus.ts";
import {
  ENV_STYLE_VERSION,
  LAT_VERSION,
  PORTLESS_VERSION,
  PZZ_PACKAGE,
  pzzVersion,
  TEAR_DEPENDENCY,
  TEAR_VERSION,
  TLA_VERSION,
  TOOL_DEPENDENCIES,
  VITE_PLUS_VERSION,
} from "./versions.ts";
import {
  foreignCommitMsgHook,
  hasLegacyWishSkill,
  hasLockedProofDirs,
  hasWishAgents,
  hasWishHook,
  hasWishIgnore,
  type WishConfigStatus,
  wishConfigStatus,
  wishFilesToWrite,
} from "./wish.ts";

export { TEAR_DEPENDENCY };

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
  tla: string | null;
  vitePlus: string | null;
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
  hasEnvStyle: boolean;
  hasEnvStyleConfig: boolean;
  hasAgentsFile: boolean;
  hasDocsAgents: boolean;
  wishFilesToWrite: string[];
  hasWishAgentsSection: boolean;
  hasWishIgnore: boolean;
  wishConfig: WishConfigStatus;
  hasWishHook: boolean;
  foreignWishHook: string | null;
  hasLockedProofDirs: boolean;
  hasLegacyWishSkill: boolean;
  hasLegacyLogoSkill: boolean;
  hasLegacyDeepsecSkill: boolean;
  hasTear: boolean;
  hasTla: boolean;
  hasVitePlus: boolean;
  hasViteConfig: boolean;
  hasVitePlusConfig: boolean;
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
  | { type: "remove-script"; name: string; previous: string }
  | { type: "install-skills"; skills: string[] }
  | { type: "write-vite-plus-config"; file: string }
  | { type: "append-gitignore"; entries: string[] }
  | { type: "lat-init" }
  | {
      type: "patch-env-style";
      framework: "next" | "vite" | "astro";
      file: string;
    }
  | { type: "upsert-agents" }
  | { type: "remove-legacy-wish-skill" }
  | { type: "remove-legacy-logo-skill" }
  | { type: "remove-legacy-deepsec-skill" }
  | { type: "write-wish-files"; files: string[] }
  | { type: "append-wish-agents" }
  | { type: "append-wish-gitignore" }
  | { type: "write-wish-config"; mode: "create" | "update" }
  | { type: "install-wish-hook" };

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

function readText(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return "";
  }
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
        tla: null,
        vitePlus: null,
      },
      hasPortless: false,
      hasPortlessScript: false,
      hasLat: false,
      hasLatDir: false,
      hasLatInitScript: false,
      hasLatCheckScript: false,
      hasEnvStyle: false,
      hasEnvStyleConfig: false,
      hasAgentsFile: false,
      hasDocsAgents: false,
      wishFilesToWrite: [],
      hasWishAgentsSection: false,
      hasWishIgnore: false,
      wishConfig: "missing",
      hasWishHook: false,
      foreignWishHook: null,
      hasLockedProofDirs: false,
      hasLegacyWishSkill: false,
      hasLegacyLogoSkill: false,
      hasLegacyDeepsecSkill: false,
      hasTear: false,
      hasTla: false,
      hasVitePlus: false,
      hasViteConfig: false,
      hasVitePlusConfig: false,
    };
  }

  const nextConfigs = findConfigs(dir, "next.config");
  const allViteConfigs = findConfigs(dir, "vite.config");
  const astroConfigs = findConfigs(dir, "astro.config");
  const viteConfigContents = new Map(
    allViteConfigs.map((file) => [file, readText(join(dir, file))]),
  );
  const appViteConfigs = allViteConfigs.filter(
    (file) => !isPzzVitePlusConfig(viteConfigContents.get(file) ?? ""),
  );
  const hasVitePlusConfig = allViteConfigs.some((file) =>
    isVitePlusConfig(viteConfigContents.get(file) ?? ""),
  );

  let framework: Framework = "unknown";
  let configFiles: string[] = [];
  if (nextConfigs.length > 0 || hasDependency(pkg, "next")) {
    framework = "next";
    configFiles = nextConfigs;
  } else if (appViteConfigs.length > 0 || hasDependency(pkg, "vite")) {
    framework = "vite";
    configFiles = appViteConfigs.length > 0 ? appViteConfigs : allViteConfigs;
  } else if (astroConfigs.length > 0 || hasDependency(pkg, "astro")) {
    framework = "astro";
    configFiles = astroConfigs;
  }

  const frameworkViteConfigs =
    framework === "vite" ? configFiles : appViteConfigs;
  const configFamilies = [
    nextConfigs,
    frameworkViteConfigs,
    astroConfigs,
  ].filter((files) => files.length > 0);

  const scripts = pkg.scripts ?? {};
  const hasPortlessScript = scripts["dev:portless"] !== undefined;
  const hasLatDir = existsSync(join(dir, "lat.md"));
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
      tla: dependencyVersion(pkg, "tla"),
      vitePlus: dependencyVersion(pkg, "vite-plus"),
    },
    hasPortless: hasDependency(pkg, "portless"),
    hasPortlessScript,
    hasLat: hasDependency(pkg, "lat.md"),
    hasLatDir,
    hasLatInitScript: scripts["lat:init"] !== undefined,
    hasLatCheckScript: scripts["lat:check"] !== undefined,
    hasEnvStyle: hasDependency(pkg, "env.style"),
    hasEnvStyleConfig,
    hasAgentsFile: existsSync(join(dir, "AGENTS.md")),
    hasDocsAgents: existsSync(join(dir, "docs", "agents")),
    wishFilesToWrite: wishFilesToWrite(dir),
    hasWishAgentsSection: hasWishAgents(dir),
    hasWishIgnore: hasWishIgnore(dir),
    wishConfig: wishConfigStatus(dir),
    hasWishHook: hasWishHook(dir),
    foreignWishHook: foreignCommitMsgHook(dir),
    hasLockedProofDirs: hasLockedProofDirs(dir),
    hasLegacyWishSkill: hasLegacyWishSkill(dir),
    hasLegacyLogoSkill: hasLegacyLogoSkill(dir),
    hasLegacyDeepsecSkill: hasLegacyDeepsecSkill(dir),
    hasTear: hasDependency(pkg, "@anomaly/tear"),
    hasTla: hasDependency(pkg, "tla"),
    hasVitePlus: hasDependency(pkg, "vite-plus"),
    hasViteConfig: allViteConfigs.length > 0,
    hasVitePlusConfig,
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

export function createPlan(info: ProjectInfo): InitPlan {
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

  if (!info.hasPortless) dependencies.push(TOOL_DEPENDENCIES.portless);
  noteVersionMismatch(
    notes,
    "portless",
    info.dependencyVersions.portless,
    PORTLESS_VERSION,
  );
  if (!info.hasLat) dependencies.push(TOOL_DEPENDENCIES.lat);
  noteVersionMismatch(
    notes,
    "lat.md",
    info.dependencyVersions.lat,
    LAT_VERSION,
  );
  if (!info.hasEnvStyle) dependencies.push(TOOL_DEPENDENCIES.envStyle);
  noteVersionMismatch(
    notes,
    "env.style",
    info.dependencyVersions.envStyle,
    ENV_STYLE_VERSION,
  );
  if (!info.hasTear) dependencies.push(TEAR_DEPENDENCY);
  noteVersionMismatch(
    notes,
    "@anomaly/tear",
    info.dependencyVersions.tear,
    TEAR_VERSION,
  );
  if (!info.hasTla) dependencies.push(TOOL_DEPENDENCIES.tla);
  noteVersionMismatch(notes, "tla", info.dependencyVersions.tla, TLA_VERSION);
  if (!info.hasVitePlus) dependencies.push(TOOL_DEPENDENCIES.vitePlus);
  noteVersionMismatch(
    notes,
    "vite-plus",
    info.dependencyVersions.vitePlus,
    VITE_PLUS_VERSION,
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

  if (info.hasLegacyWishSkill) {
    actions.push({ type: "remove-legacy-wish-skill" });
  }
  if (info.hasLegacyLogoSkill) {
    actions.push({ type: "remove-legacy-logo-skill" });
  }
  if (info.hasLegacyDeepsecSkill) {
    actions.push({ type: "remove-legacy-deepsec-skill" });
  }
  const missing = missingSkills(info.dir);
  if (missing.length > 0) {
    actions.push({ type: "install-skills", skills: missing });
  }

  if (!info.hasPortlessScript && info.hasDevScript) {
    actions.push({
      type: "add-script",
      name: "dev:portless",
      command: "portless",
    });
  }
  if (
    info.hasDevScript &&
    (info.scripts["dev:test"] === undefined ||
      info.scripts["dev:test"].trim() === "")
  ) {
    actions.push({
      type: "add-script",
      name: "dev:test",
      command: "pzz dev-test",
    });
  }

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

  const gitignoreEntries = missingGitignoreEntries(info.dir);
  if (gitignoreEntries.length > 0) {
    actions.push({ type: "append-gitignore", entries: gitignoreEntries });
  }

  const writeVitePlusConfig = !info.hasViteConfig;
  if (writeVitePlusConfig) {
    actions.push({
      type: "write-vite-plus-config",
      file: VITE_PLUS_CONFIG_FILE,
    });
  } else if (!info.hasVitePlusConfig) {
    warnings.push(
      "Existing Vite config does not import vite-plus; left untouched. Run `vp migrate` or add the Vite+ lint/fmt config manually.",
    );
  }

  const envAdded = !info.hasEnvStyle;
  if (
    info.framework === "next" ||
    info.framework === "vite" ||
    info.framework === "astro"
  ) {
    const envConfigFile =
      info.configFile ??
      (info.framework === "vite" && writeVitePlusConfig
        ? VITE_PLUS_CONFIG_FILE
        : null);
    if (info.hasEnvStyleConfig) {
      // Already configured: nothing to do.
    } else if (envConfigFile && !info.ambiguousConfigs) {
      actions.push({
        type: "patch-env-style",
        framework: info.framework,
        file: envConfigFile,
      });
    } else {
      notes.push(
        `${envAdded ? "env.style added." : "env.style is installed."} Configure it manually:\n${envStyleSnippet(info.framework)}`,
      );
    }
  } else {
    notes.push(
      "env.style supports Next.js, Vite and Astro only; no env.style config was written.",
    );
  }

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

  if (!info.hasDocsAgents) {
    notes.push(
      "Load the `setup-matt-pocock-skills` skill to create `docs/agents/` (issue tracker, triage labels, domain docs).",
    );
  }

  if (!info.hasDevScript) {
    notes.push(
      "No `dev` script yet: portless is installed but unwired. Add a dev script before `bun run dev:portless`.",
    );
  }

  if (!info.hasLatDir) {
    notes.push(
      "`lat init` runs with defaults when non-interactive. Re-run `bun run lat:init` interactively to add agent hooks and skills.",
    );
  }

  const notice = renderToolboxNotice();
  const agentsFile = join(info.dir, "AGENTS.md");
  const existing = existsSync(agentsFile)
    ? readFileSync(agentsFile, "utf8")
    : null;
  const status = managedBlockStatus(existing, notice, { title: "AGENTS.md" });
  if (status === "conflict") {
    warnings.push(
      "Left AGENTS.md unchanged: pzz managed markers are malformed or duplicated. Fix them, then run pzz init again.",
    );
  } else if (status !== "unchanged") {
    actions.push({ type: "upsert-agents" });
  }

  if (!info.hasWishAgentsSection) {
    actions.push({ type: "append-wish-agents" });
  }

  return { actions, notes, warnings };
}
