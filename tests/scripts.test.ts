import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SCRIPTS,
  INIT_SCRIPT,
  LEGACY_UPDATE_SCRIPTS,
  LOGO_SCRIPT,
  planScripts,
  UPDATE_SCRIPT,
} from "../scripts/lib/scripts.ts";

describe("pzz script reconciliation", () => {
  test("defaults are the single-command flow", () => {
    expect(INIT_SCRIPT).toBe("pzz init");
    expect(LOGO_SCRIPT).toBe("pzz logo");
    expect(UPDATE_SCRIPT).toBe(
      "bun add -d @bc1pzzfnxl/pzz@latest && bun run pzz:init",
    );
    expect(DEFAULT_SCRIPTS).toHaveLength(3);
  });

  test("adds all missing scripts", () => {
    const plan = planScripts(undefined);
    expect(plan.custom).toEqual([]);
    expect(plan.actions).toEqual([
      { type: "add-script", name: "pzz:init", command: INIT_SCRIPT },
      { type: "add-script", name: "pzz:logo", command: LOGO_SCRIPT },
      {
        type: "add-script",
        name: "pzz:update",
        command: UPDATE_SCRIPT,
      },
    ]);
  });

  test("keeps current defaults untouched", () => {
    const plan = planScripts({
      "pzz:init": INIT_SCRIPT,
      "pzz:logo": LOGO_SCRIPT,
      "pzz:update": UPDATE_SCRIPT,
    });
    expect(plan.actions).toEqual([]);
    expect(plan.custom).toEqual([]);
  });

  test("migrates both legacy update defaults", () => {
    for (const legacy of LEGACY_UPDATE_SCRIPTS) {
      const plan = planScripts({
        "pzz:init": INIT_SCRIPT,
        "pzz:logo": LOGO_SCRIPT,
        "pzz:update": legacy,
      });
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

  test("never overwrites custom pzz scripts", () => {
    const plan = planScripts({
      "pzz:init": "pzz init --no-env-style",
      "pzz:logo": "pzz logo --palette ember",
      "pzz:update": "echo custom",
    });
    expect(plan.actions).toEqual([]);
    expect(plan.custom).toEqual(["pzz:init", "pzz:logo", "pzz:update"]);
  });

  test("adds missing defaults while preserving unrelated scripts", () => {
    const plan = planScripts({
      dev: "next dev",
      "pzz:init": "pzz init --no-lat",
    });
    expect(plan.custom).toEqual(["pzz:init"]);
    expect(plan.actions.map((action) => action.name)).toEqual([
      "pzz:logo",
      "pzz:update",
    ]);
  });
});
