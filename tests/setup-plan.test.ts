import { afterEach, describe, expect, test } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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
import {
  appendWishAgents,
  appendWishGitignore,
  WISH_FILES,
  writeWishConfig,
  writeWishFiles,
} from "../scripts/lib/wish.ts";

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

function copySkill(dir: string, skill: string): void {
  const target = join(dir, ".agents", "skills", skill);
  mkdirSync(target, { recursive: true });
  writeFileSync(
    join(target, "SKILL.md"),
    readFileSync(join(import.meta.dir, "..", "skills", skill, "SKILL.md")),
  );
}

function copySkillsFixture(dir: string): void {
  for (const skill of SKILLS) {
    copySkill(dir, skill);
  }
}

function writeWishKit(dir: string): void {
  writeWishFiles(
    dir,
    WISH_FILES.map((file) => file.target),
  );
  writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");
  appendWishAgents(dir, "AGENTS.md");
  appendWishGitignore(dir);
  writeWishConfig(dir);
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
    expect(plan.actions).toContainEqual({ type: "install-wish-kit" });
    expect(plan.notes.join("\n")).toContain(
      "apply new dependencies and scaffolds",
    );
  });

  test("update ignores the pinned caret range and refreshes skills", () => {
    expect(UPDATE_SCRIPT).toContain("@latest");
    expect(UPDATE_SCRIPT).toContain("bun add -d");
    expect(UPDATE_SCRIPT).toContain("pzz setup");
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
    copySkillsFixture(dir);
    writeWishKit(dir);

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
    copySkill(dir, "pzz-logo");

    const plan = createSetupPlan(detectTarget(dir), versions);
    expect(plan.actions).toContainEqual({ type: "install-skills" });
  });

  test("installs the pzz-prefixed skills", () => {
    expect(SKILLS).toEqual([
      "pzz-deepsec",
      "pzz-env-style",
      "pzz-init",
      "pzz-lat",
      "pzz-logo",
      "pzz-portless",
      "pzz-tear",
      "pzz-wish",
    ]);
  });

  test("refreshes the Wish kit and removes the legacy wish skill", () => {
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
    copySkillsFixture(dir);
    writeWishKit(dir);
    const legacy = join(dir, ".agents", "skills", "wish");
    mkdirSync(legacy, { recursive: true });
    writeFileSync(
      join(legacy, "SKILL.md"),
      "---\nname: wish\n---\n\n`bun scripts/wish-viz.mjs`\n",
    );

    const info = detectTarget(dir);
    expect(info.hasSkills).toBe(true);
    expect(info.hasLegacyWishSkill).toBe(true);
    const plan = createSetupPlan(info, versions);
    expect(plan.actions).toContainEqual({ type: "install-skills" });
    expect(plan.actions).toContainEqual({ type: "install-wish-kit" });
  });

  test("skips the Wish kit inside a parent Git repository", () => {
    const parent = temp();
    mkdirSync(join(parent, ".git"));
    const dir = join(parent, "apps", "site");
    mkdirSync(dir, { recursive: true });
    writePackage(dir, { name: "site" });

    const info = detectTarget(dir);
    expect(info.canInstallWish).toBe(false);
    const plan = createSetupPlan(info, versions);
    expect(plan.actions).not.toContainEqual({ type: "install-wish-kit" });
    expect(plan.notes.join("\n")).toContain("repo-level");
  });

  test("notes invalid .wish.json and locked proof directories", () => {
    const dir = temp();
    writePackage(dir, { name: "demo" });
    writeFileSync(join(dir, ".wish.json"), "{\n");
    mkdirSync(join(dir, "bench"));

    const info = detectTarget(dir);
    expect(info.wishConfigInvalid).toBe(true);
    expect(info.hasLockedProofDirs).toBe(true);
    const plan = createSetupPlan(info, versions);
    expect(plan.notes.join("\n")).toContain("not valid JSON");
    expect(plan.notes.join("\n")).toContain("WISH_LOCKED_PATHS");
  });

  test("refreshes a stale skill", () => {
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
    copySkillsFixture(dir);
    writeWishKit(dir);
    writeFileSync(
      join(dir, ".agents", "skills", "pzz-logo", "SKILL.md"),
      "---\nname: pzz-logo\n---\n",
    );

    const info = detectTarget(dir);
    expect(info.hasSkills).toBe(false);
    const plan = createSetupPlan(info, versions);
    expect(plan.actions).toContainEqual({ type: "install-skills" });
  });

  test("rejects a missing package.json", () => {
    expect(() => createSetupPlan(detectTarget(temp()), versions)).toThrow(
      "package.json",
    );
  });
});
