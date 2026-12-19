import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PZZ_PACKAGE } from "./versions.ts";

export const INIT_SCRIPT = "pzz init";
export const LOGO_SCRIPT = "pzz logo";
export const UPDATE_SCRIPT = `bun add -d ${PZZ_PACKAGE}@latest && bun run pzz:init`;

/** Exact pzz:update defaults shipped by earlier versions. */
export const LEGACY_UPDATE_SCRIPTS = [
  `bun add -d ${PZZ_PACKAGE}@latest && pzz setup`,
  `bun add -d ${PZZ_PACKAGE}@latest && pzz init`,
] as const;

type ScriptName = "pzz:init" | "pzz:logo" | "pzz:update";

export type ScriptDefault = {
  name: ScriptName;
  command: string;
};

export const DEFAULT_SCRIPTS: readonly ScriptDefault[] = [
  { name: "pzz:init", command: INIT_SCRIPT },
  { name: "pzz:logo", command: LOGO_SCRIPT },
  { name: "pzz:update", command: UPDATE_SCRIPT },
];

export type ScriptPlanAction = {
  type: "add-script";
  name: ScriptName;
  command: string;
  /** Set when a known pzz default or legacy default is being migrated. */
  previous?: string;
};

export type ScriptPlan = {
  actions: ScriptPlanAction[];
  custom: ScriptName[];
};

function isLegacyUpdateScript(value: string): boolean {
  return (
    value === LEGACY_UPDATE_SCRIPTS[0] || value === LEGACY_UPDATE_SCRIPTS[1]
  );
}

/**
 * Plan pzz-owned scripts without ever overwriting a user's custom command.
 * Missing scripts are added, known defaults/legacy defaults are refreshed.
 */
export function planScripts(
  scripts: Record<string, string> | undefined,
): ScriptPlan {
  const actions: ScriptPlanAction[] = [];
  const custom: ScriptName[] = [];
  for (const entry of DEFAULT_SCRIPTS) {
    const current = scripts?.[entry.name];
    if (current === undefined) {
      actions.push({
        type: "add-script",
        name: entry.name,
        command: entry.command,
      });
      continue;
    }
    if (current === entry.command) continue;
    if (entry.name === "pzz:update" && isLegacyUpdateScript(current)) {
      actions.push({
        type: "add-script",
        name: entry.name,
        command: entry.command,
        previous: current,
      });
      continue;
    }
    custom.push(entry.name);
  }
  return { actions, custom };
}

type PackageJson = {
  scripts?: Record<string, string>;
};

export function applyScriptActions(
  dir: string,
  actions: ScriptPlanAction[],
): void {
  if (actions.length === 0) return;
  const file = join(dir, "package.json");
  if (!existsSync(file)) throw new Error(`No package.json in ${dir}`);
  const pkg = JSON.parse(readFileSync(file, "utf8")) as PackageJson;
  pkg.scripts ??= {};
  for (const action of actions) {
    pkg.scripts[action.name] = action.command;
  }
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}
