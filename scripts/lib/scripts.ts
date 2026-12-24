import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PZZ_PACKAGE } from "./versions.ts";

export const INIT_SCRIPT = "pzz init";
export const UPDATE_SCRIPT = `bun add -d ${PZZ_PACKAGE}@latest && bun run pzz:init`;

/** Exact pzz:update defaults shipped by earlier versions. */
export const LEGACY_UPDATE_SCRIPTS = [
  `bun add -d ${PZZ_PACKAGE}@latest && pzz setup`,
  `bun add -d ${PZZ_PACKAGE}@latest && pzz init`,
] as const;

/** Removed tool-selection flags that an old pzz:init script may still carry. */
const LEGACY_INIT_FLAGS = new Set([
  "--no-portless",
  "--no-lat",
  "--no-opencode",
  "--no-env-style",
  "--no-write-config",
  "--no-agents",
  "--yes",
  "-y",
]);

function isLegacyInitScript(value: string): boolean {
  const parts = value.trim().split(/\s+/);
  if (parts[0] !== "pzz" || parts[1] !== "init") return false;
  if (parts.length === 2) return false;
  return parts.slice(2).every((part) => LEGACY_INIT_FLAGS.has(part));
}

type ScriptName =
  | "pzz:init"
  | "pzz:update"
  | "check"
  | "lint"
  | "format"
  | "format:check"
  | "typecheck";

export type ScriptDefault = {
  name: ScriptName;
  command: string;
};

export const DEFAULT_SCRIPTS: readonly ScriptDefault[] = [
  { name: "pzz:init", command: INIT_SCRIPT },
  { name: "pzz:update", command: UPDATE_SCRIPT },
];

/** Vite+ scripts added when missing; existing custom scripts are preserved. */
export const VITE_PLUS_SCRIPTS: readonly ScriptDefault[] = [
  { name: "check", command: "vp check" },
  { name: "lint", command: "vp lint" },
  { name: "format", command: "vp fmt" },
  { name: "format:check", command: "vp fmt --check" },
  { name: "typecheck", command: "vp check --no-fmt --no-lint" },
];

export type ScriptPlanAction =
  | {
      type: "add-script";
      name: ScriptName;
      command: string;
      /** Set when a known pzz default or legacy default is being migrated. */
      previous?: string;
    }
  | { type: "remove-script"; name: "pzz:logo"; previous: string };

export type ScriptPlan = {
  actions: ScriptPlanAction[];
  custom: ScriptName[];
};

function isLegacyUpdateScript(value: string): boolean {
  return (
    value === LEGACY_UPDATE_SCRIPTS[0] || value === LEGACY_UPDATE_SCRIPTS[1]
  );
}

/** pzz logo was removed in 0.16.0; remove its former pzz-owned script. */
function isLegacyLogoScript(value: string): boolean {
  return value === "pzz logo" || value.startsWith("pzz logo ");
}

/**
 * Plan pzz-owned scripts without ever overwriting a user's custom command.
 * Missing scripts are added, known defaults/legacy defaults are refreshed,
 * and the removed pzz:logo script is deleted when it is a pzz logo command.
 */
export function planScripts(
  scripts: Record<string, string> | undefined,
): ScriptPlan {
  const actions: ScriptPlanAction[] = [];
  const custom: ScriptName[] = [];
  for (const entry of [...DEFAULT_SCRIPTS, ...VITE_PLUS_SCRIPTS]) {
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
    if (
      (entry.name === "pzz:init" && isLegacyInitScript(current)) ||
      (entry.name === "pzz:update" && isLegacyUpdateScript(current))
    ) {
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
  const logoScript = scripts?.["pzz:logo"];
  if (logoScript !== undefined && isLegacyLogoScript(logoScript)) {
    actions.push({
      type: "remove-script",
      name: "pzz:logo",
      previous: logoScript,
    });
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
    if (action.type === "remove-script") {
      delete pkg.scripts[action.name];
    } else {
      pkg.scripts[action.name] = action.command;
    }
  }
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}
