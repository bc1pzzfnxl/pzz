import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const PZZ_PACKAGE = "@bc1pzzfnxl/pzz";
export const INIT_SCRIPT = "pzz init";
export const LOGO_SCRIPT = "pzz logo";
export const UPDATE_SCRIPT = `bun add -d ${PZZ_PACKAGE}@latest && pzz setup`;
export const SKILLS = ["pzz-init", "pzz-logo", "wish"] as const;

const SKILLS_DIR = resolve(import.meta.dir, "../../skills");

function normalize(content: string): string {
  return content.replaceAll("\r\n", "\n");
}

function skillIsCurrent(dir: string, skill: string): boolean {
  const source = join(SKILLS_DIR, skill, "SKILL.md");
  const target = join(dir, ".agents", "skills", skill, "SKILL.md");
  if (!existsSync(source) || !existsSync(target)) return false;
  try {
    return (
      normalize(readFileSync(target, "utf8")) ===
      normalize(readFileSync(source, "utf8"))
    );
  } catch {
    return false;
  }
}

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
  hasPzzDependency: boolean;
  hasInitScript: boolean;
  hasLogoScript: boolean;
  hasUpdateScript: boolean;
  hasSkills: boolean;
};

export type SetupVersions = {
  pzz: string;
};

export type SetupAction =
  | { type: "add-dependency"; dependency: string }
  | { type: "add-script"; name: string; command: string }
  | { type: "install-skills" };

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

export function detectTarget(dir: string): TargetInfo {
  const pkg = readPackage(dir);
  const scripts = pkg?.scripts ?? {};
  return {
    dir,
    packageName: pkg?.name ?? null,
    hasPackageJson: pkg !== null,
    hasPzzDependency: hasDependency(pkg, PZZ_PACKAGE),
    hasInitScript: scripts["pzz:init"] === INIT_SCRIPT,
    hasLogoScript: scripts["pzz:logo"] === LOGO_SCRIPT,
    hasUpdateScript: scripts["pzz:update"] === UPDATE_SCRIPT,
    hasSkills: SKILLS.every((skill) => skillIsCurrent(dir, skill)),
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
  if (!info.hasPzzDependency) {
    actions.push({
      type: "add-dependency",
      dependency: `${PZZ_PACKAGE}@^${versions.pzz}`,
    });
  }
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
  if (!info.hasSkills) actions.push({ type: "install-skills" });

  return {
    actions,
    notes: [
      "Run `bun run pzz:init --logo` to initialize the project.",
      "`bun run pzz:update` updates the pzz dependency and refreshes the package-owned skills.",
    ],
  };
}
