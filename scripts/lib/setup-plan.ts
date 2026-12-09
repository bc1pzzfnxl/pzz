import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const INIT_SCRIPT = "bun tools/pzz/scripts/cli.ts init";
export const LOGO_SCRIPT = "bun tools/pzz/scripts/cli.ts logo";
export const UPDATE_SCRIPT = "git -C tools/pzz pull --ff-only && bun install";

type PackageJson = {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export type TargetInfo = {
  dir: string;
  packageName: string | null;
  hasPackageJson: boolean;
  hasGit: boolean;
  hasToolsPzz: boolean;
  hasGitignoreEntry: boolean;
  hasInitScript: boolean;
  hasLogoScript: boolean;
  hasUpdateScript: boolean;
  hasMagicast: boolean;
  hasTextToSvg: boolean;
  hasPzzLogoSkill: boolean;
};

export type SetupVersions = {
  magicast: string;
  textToSvg: string;
};

export type SetupAction =
  | { type: "git-init" }
  | { type: "clone" }
  | { type: "gitignore" }
  | { type: "add-script"; name: string; command: string }
  | { type: "add-dependencies"; dependencies: string[] }
  | { type: "install-skill" };

export type SetupPlan = {
  actions: SetupAction[];
  notes: string[];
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

function hasDependency(pkg: PackageJson | null, name: string): boolean {
  return Boolean(pkg?.dependencies?.[name] || pkg?.devDependencies?.[name]);
}

function hasGitignoreEntry(dir: string): boolean {
  const file = join(dir, ".gitignore");
  if (!existsSync(file)) return false;
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .some(
      (line) => line.trim() === "tools/pzz" || line.trim() === "tools/pzz/",
    );
}

export function detectTarget(dir: string): TargetInfo {
  const pkg = readPackage(dir);
  const scripts = pkg?.scripts ?? {};
  return {
    dir,
    packageName: pkg?.name ?? null,
    hasPackageJson: pkg !== null,
    hasGit: existsSync(join(dir, ".git")),
    hasToolsPzz: existsSync(join(dir, "tools", "pzz")),
    hasGitignoreEntry: hasGitignoreEntry(dir),
    hasInitScript: scripts["pzz:init"] === INIT_SCRIPT,
    hasLogoScript: scripts["pzz:logo"] === LOGO_SCRIPT,
    hasUpdateScript: scripts["pzz:update"] === UPDATE_SCRIPT,
    hasMagicast: hasDependency(pkg, "magicast"),
    hasTextToSvg: hasDependency(pkg, "text-to-svg"),
    hasPzzLogoSkill: existsSync(
      join(dir, ".agents", "skills", "pzz-logo", "SKILL.md"),
    ),
  };
}

export function createSetupPlan(
  info: TargetInfo,
  versions: SetupVersions,
): SetupPlan {
  if (!info.hasPackageJson) {
    throw new Error(
      `No package.json in ${info.dir}. Scaffold the app first, then run pzz setup.`,
    );
  }

  const actions: SetupAction[] = [];
  if (!info.hasGit) actions.push({ type: "git-init" });
  if (!info.hasToolsPzz) actions.push({ type: "clone" });
  if (!info.hasGitignoreEntry) actions.push({ type: "gitignore" });

  if (!info.hasInitScript) {
    actions.push({
      type: "add-script",
      name: "pzz:init",
      command: INIT_SCRIPT,
    });
  }
  if (!info.hasLogoScript) {
    actions.push({
      type: "add-script",
      name: "pzz:logo",
      command: LOGO_SCRIPT,
    });
  }
  if (!info.hasUpdateScript) {
    actions.push({
      type: "add-script",
      name: "pzz:update",
      command: UPDATE_SCRIPT,
    });
  }

  const dependencies: string[] = [];
  if (!info.hasMagicast) dependencies.push(`magicast@${versions.magicast}`);
  if (!info.hasTextToSvg) {
    dependencies.push(`text-to-svg@${versions.textToSvg}`);
  }
  if (dependencies.length > 0) {
    actions.push({ type: "add-dependencies", dependencies });
  }
  if (!info.hasPzzLogoSkill) actions.push({ type: "install-skill" });

  return {
    actions,
    notes: [
      "Run `bun run pzz:init --logo` to initialize the project.",
      "`bun run pzz:update` runs `git pull` in tools/pzz and reinstalls dependencies.",
      "tools/pzz/ is ignored: a fresh clone needs `pzz setup` again.",
    ],
  };
}
