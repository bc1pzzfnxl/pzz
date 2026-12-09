import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createSetupPlan,
  detectTarget,
  INIT_SCRIPT,
  LOGO_SCRIPT,
  UPDATE_SCRIPT,
} from "../scripts/lib/setup-plan.ts";

const dirs: string[] = [];
const versions = { magicast: "0.5.5", textToSvg: "3.1.5" };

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

  test("plans the full setup for a fresh package", () => {
    const dir = temp();
    writePackage(dir, { name: "demo" });

    const plan = createSetupPlan(detectTarget(dir), versions);
    expect(plan.actions).toContainEqual({ type: "git-init" });
    expect(plan.actions).toContainEqual({ type: "clone" });
    expect(plan.actions).toContainEqual({ type: "gitignore" });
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
    expect(plan.actions).toContainEqual({
      type: "add-dependencies",
      dependencies: ["magicast@0.5.5", "text-to-svg@3.1.5"],
    });
    expect(plan.actions).toContainEqual({ type: "install-skill" });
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
      devDependencies: {
        magicast: "0.5.5",
        "text-to-svg": "3.1.5",
      },
    });
    mkdirSync(join(dir, ".git"));
    mkdirSync(join(dir, "tools", "pzz"), { recursive: true });
    mkdirSync(join(dir, ".agents", "skills", "pzz-logo"), {
      recursive: true,
    });
    writeFileSync(join(dir, ".gitignore"), "node_modules/\ntools/pzz/\n");
    writeFileSync(
      join(dir, ".agents", "skills", "pzz-logo", "SKILL.md"),
      "---\nname: pzz-logo\n---\n",
    );

    const plan = createSetupPlan(detectTarget(dir), versions);
    expect(plan.actions).toEqual([]);
  });

  test("adds the gitignore entry only when missing", () => {
    const dir = temp();
    writePackage(dir, { name: "demo" });
    mkdirSync(join(dir, ".git"));
    mkdirSync(join(dir, "tools", "pzz"), { recursive: true });
    writeFileSync(join(dir, ".gitignore"), "node_modules/\ntools/pzz/\n");
    const plan = createSetupPlan(detectTarget(dir), versions);
    expect(plan.actions).not.toContainEqual({ type: "gitignore" });

    writeFileSync(join(dir, ".gitignore"), "node_modules/\n");
    const next = createSetupPlan(detectTarget(dir), versions);
    expect(next.actions).toContainEqual({ type: "gitignore" });
  });

  test("rejects a missing package.json", () => {
    expect(() => createSetupPlan(detectTarget(temp()), versions)).toThrow(
      "package.json",
    );
  });
});
