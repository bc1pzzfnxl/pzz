import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createSetupPlan,
  detectTarget,
  INIT_SCRIPT,
  LOGO_SCRIPT,
  PZZ_PACKAGE,
  SKILLS,
  UPDATE_SCRIPT,
} from "../scripts/lib/setup-plan.ts";

const dirs: string[] = [];
const versions = { pzz: "0.1.0" };

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-setup-"));
  dirs.push(dir);
  return dir;
}

function writePackage(dir: string, pkg: Record<string, unknown>): void {
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2));
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("setup plan", () => {
  test("reports a missing package.json", () => {
    expect(detectTarget(temp()).hasPackageJson).toBe(false);
  });

  test("plans the dependency, scripts and skill", () => {
    const dir = temp();
    writePackage(dir, { name: "demo" });

    const plan = createSetupPlan(detectTarget(dir), versions);
    expect(plan.actions).toContainEqual({
      type: "add-dependency",
      dependency: `${PZZ_PACKAGE}@^0.1.0`,
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "pzz:init",
      command: INIT_SCRIPT,
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "pzz:logo",
      command: LOGO_SCRIPT,
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "pzz:update",
      command: UPDATE_SCRIPT,
    });
    expect(plan.actions).toContainEqual({ type: "install-skills" });
  });

  test("update ignores the pinned caret range", () => {
    expect(UPDATE_SCRIPT).toContain("@latest");
    expect(UPDATE_SCRIPT).toContain("bun add -d");
  });

  test("is idempotent when everything exists", () => {
    const dir = temp();
    writePackage(dir, {
      name: "demo",
      scripts: {
        "pzz:init": INIT_SCRIPT,
        "pzz:logo": LOGO_SCRIPT,
        "pzz:update": UPDATE_SCRIPT,
      },
      devDependencies: { [PZZ_PACKAGE]: "^0.1.0" },
    });
    for (const skill of SKILLS) {
      mkdirSync(join(dir, ".agents", "skills", skill), { recursive: true });
      writeFileSync(
        join(dir, ".agents", "skills", skill, "SKILL.md"),
        `---\nname: ${skill}\n---\n`,
      );
    }

    const plan = createSetupPlan(detectTarget(dir), versions);
    expect(plan.actions).toEqual([]);
  });

  test("plans skills when one is missing", () => {
    const dir = temp();
    writePackage(dir, {
      name: "demo",
      scripts: {
        "pzz:init": INIT_SCRIPT,
        "pzz:logo": LOGO_SCRIPT,
        "pzz:update": UPDATE_SCRIPT,
      },
      devDependencies: { [PZZ_PACKAGE]: "^0.1.0" },
    });
    mkdirSync(join(dir, ".agents", "skills", "pzz-logo"), {
      recursive: true,
    });
    writeFileSync(
      join(dir, ".agents", "skills", "pzz-logo", "SKILL.md"),
      "---\nname: pzz-logo\n---\n",
    );

    const plan = createSetupPlan(detectTarget(dir), versions);
    expect(plan.actions).toContainEqual({ type: "install-skills" });
  });

  test("rejects a missing package.json", () => {
    expect(() => createSetupPlan(detectTarget(temp()), versions)).toThrow(
      "package.json",
    );
  });
});
