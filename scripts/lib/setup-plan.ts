import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const INIT_SCRIPT = "bun tools/pzz/scripts/cli.ts init";
export const LOGO_SCRIPT = "bun tools/pzz/scripts/cli.ts logo";
export const UPDATE_SCRIPT =
  "git -c protocol.file.allow=always submodule update --init --remote tools/pzz && git add .gitmodules tools/pzz && bun install";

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
  | { type: "submodule" }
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

export function detectTarget(dir: string): TargetInfo {
  const pkg = readPackage(dir);
  const scripts = pkg?.scripts ?? {};
  return {
    dir,
    packageName: pkg?.name ?? null,
    hasPackageJson: pkg !== null,
    hasGit: existsSync(join(dir, ".git")),
    hasToolsPzz: existsSync(join(dir, "tools", "pzz")),
    hasInitScript: scripts["pzz:init"] !== undefined,
    hasLogoScript: scripts["pzz:logo"] !== undefined,
    hasUpdateScript: scripts["pzz:update"] !== undefined,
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
  if (!info.hasToolsPzz) actions.push({ type: "submodule" });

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
      "`bun run pzz:update` updates tools/pzz and stages the new submodule commit.",
    ],
  };
}
