import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SCRIPTS,
  INIT_SCRIPT,
  LEGACY_UPDATE_SCRIPTS,
  planScripts,
  UPDATE_SCRIPT,
  VITE_PLUS_SCRIPTS,
} from "../scripts/lib/scripts.ts";

const viteScripts = Object.fromEntries(
  VITE_PLUS_SCRIPTS.map((script) => [script.name, script.command]),
);
const viteActions = VITE_PLUS_SCRIPTS.map((script) => ({
  type: "add-script" as const,
  name: script.name,
  command: script.command,
}));

function withVite(scripts: Record<string, string>): Record<string, string> {
  return { ...scripts, ...viteScripts };
}

describe("pzz script reconciliation", () => {
  test("defaults are the single-command flow", () => {
    expect(INIT_SCRIPT).toBe("pzz init");
    expect(UPDATE_SCRIPT).toBe(
      "bun add -d @bc1pzzfnxl/pzz@latest && bun run pzz:init",
    );
    expect(DEFAULT_SCRIPTS).toHaveLength(2);
    expect(VITE_PLUS_SCRIPTS.map((script) => script.name)).toEqual([
      "check",
      "lint",
      "format",
      "format:check",
      "typecheck",
    ]);
  });

  test("adds all missing scripts", () => {
    const plan = planScripts(undefined);
    expect(plan.custom).toEqual([]);
    expect(plan.actions).toEqual([
      { type: "add-script", name: "pzz:init", command: INIT_SCRIPT },
      {
        type: "add-script",
        name: "pzz:update",
        command: UPDATE_SCRIPT,
      },
      ...viteActions,
    ]);
  });

  test("keeps current defaults untouched", () => {
    const plan = planScripts(
      withVite({
        "pzz:init": INIT_SCRIPT,
        "pzz:update": UPDATE_SCRIPT,
      }),
    );
    expect(plan.actions).toEqual([]);
    expect(plan.custom).toEqual([]);
  });

  test("migrates both legacy update defaults", () => {
    for (const legacy of LEGACY_UPDATE_SCRIPTS) {
      const plan = planScripts(
        withVite({
          "pzz:init": INIT_SCRIPT,
          "pzz:update": legacy,
        }),
      );
      expect(plan.actions).toEqual([
        {
          type: "add-script",
          name: "pzz:update",
          command: UPDATE_SCRIPT,
          previous: legacy,
        },
      ]);
      expect(plan.custom).toEqual([]);
    }
  });

  test("removes the former pzz-owned logo script", () => {
    for (const previous of ["pzz logo", "pzz logo --palette ember"]) {
      const plan = planScripts(
        withVite({
          "pzz:init": INIT_SCRIPT,
          "pzz:update": UPDATE_SCRIPT,
          "pzz:logo": previous,
        }),
      );
      expect(plan.actions).toEqual([
        { type: "remove-script", name: "pzz:logo", previous },
      ]);
      expect(plan.custom).toEqual([]);
    }
  });

  test("leaves a custom pzz:logo script alone", () => {
    const plan = planScripts(
      withVite({
        "pzz:init": INIT_SCRIPT,
        "pzz:update": UPDATE_SCRIPT,
        "pzz:logo": "node scripts/export-brand-assets.mjs",
      }),
    );
    expect(plan.actions).toEqual([]);
  });

  test("migrates legacy pzz:init scripts that only used removed flags", () => {
    for (const previous of [
      "pzz init --no-env-style",
      "pzz init --no-lat",
      "pzz init --no-opencode --yes",
    ]) {
      const plan = planScripts(
        withVite({
          "pzz:init": previous,
          "pzz:update": UPDATE_SCRIPT,
        }),
      );
      expect(plan.actions).toEqual([
        {
          type: "add-script",
          name: "pzz:init",
          command: INIT_SCRIPT,
          previous,
        },
      ]);
      expect(plan.custom).toEqual([]);
    }
  });

  test("never overwrites custom pzz scripts", () => {
    const plan = planScripts(
      withVite({
        "pzz:init": "pzz init --custom",
        "pzz:update": "echo custom",
      }),
    );
    expect(plan.actions).toEqual([]);
    expect(plan.custom).toEqual(["pzz:init", "pzz:update"]);
  });

  test("never overwrites an existing custom Vite+ script", () => {
    const plan = planScripts({
      "pzz:init": INIT_SCRIPT,
      "pzz:update": UPDATE_SCRIPT,
      lint: "eslint .",
    });
    expect(plan.custom).toEqual(["lint"]);
    expect(plan.actions.map((action) => action.name)).toEqual([
      "check",
      "format",
      "format:check",
      "typecheck",
    ]);
  });

  test("adds missing defaults while preserving unrelated scripts", () => {
    const plan = planScripts({
      dev: "next dev",
      "pzz:init": "node scripts/setup.mjs",
    });
    expect(plan.custom).toEqual(["pzz:init"]);
    expect(plan.actions.map((action) => action.name)).toEqual([
      "pzz:update",
      ...VITE_PLUS_SCRIPTS.map((script) => script.name),
    ]);
  });
});
