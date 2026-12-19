import { afterEach, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  installSkills,
  isExactPackageSkillCopy,
  missingSkills,
  REPO_LEVEL_SKILLS,
  removeSkill,
  SKILLS,
  SKILLS_DIR,
  skillSourceFiles,
  skillsForWorkspace,
  staleRepoLevelSkills,
} from "../scripts/lib/skills.ts";

const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-skills-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("pzz skills", () => {
  test("lists all eight pzz skills", () => {
    expect([...SKILLS]).toEqual([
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

  test("installs skill directories recursively including portless references", () => {
    const dir = temp();
    expect(missingSkills(dir, [...SKILLS])).toEqual([...SKILLS]);
    const result = installSkills(dir, [...SKILLS]);
    expect(result.written).toBeGreaterThan(8);
    for (const skill of SKILLS) {
      for (const rel of skillSourceFiles(skill)) {
        expect(existsSync(join(dir, ".agents", "skills", skill, rel))).toBe(
          true,
        );
      }
    }
    expect(
      existsSync(
        join(
          dir,
          ".agents",
          "skills",
          "pzz-portless",
          "references",
          "portless.md",
        ),
      ),
    ).toBe(true);
    expect(missingSkills(dir, [...SKILLS])).toEqual([]);
  });

  test("detects a stale reference file and refreshes the whole skill", () => {
    const dir = temp();
    installSkills(dir, ["pzz-portless"]);
    writeFileSync(
      join(
        dir,
        ".agents",
        "skills",
        "pzz-portless",
        "references",
        "portless.md",
      ),
      "stale\n",
    );
    expect(missingSkills(dir, ["pzz-portless"])).toEqual(["pzz-portless"]);
    installSkills(dir, ["pzz-portless"]);
    expect(missingSkills(dir, ["pzz-portless"])).toEqual([]);
  });

  test("keeps worktrees compact: pzz-portless references are not loaded as SKILL.md", () => {
    const skillFile = join(SKILLS_DIR, "pzz-portless", "SKILL.md");
    const reference = join(
      SKILLS_DIR,
      "pzz-portless",
      "references",
      "portless.md",
    );
    const skillSize = readFileSync(skillFile).length;
    expect(skillSize).toBeLessThan(12_000);
    expect(readFileSync(reference).length).toBeGreaterThan(skillSize * 2);
    const skill = readFileSync(skillFile, "utf8");
    expect(skill).not.toContain("npm install -g portless\n");
    expect(skill).toContain("references/portless.md");
    expect(skill).toContain("pzz init");
  });

  test("trigger descriptions cover the one-command flow and tool boundaries", () => {
    const read = (skill: string) =>
      readFileSync(join(SKILLS_DIR, skill, "SKILL.md"), "utf8");
    const init = read("pzz-init");
    expect(init).toContain('"add pzz to this project"');
    expect(init).toContain('"install pzz"');
    expect(init).toContain("managed AGENTS.md notice");
    expect(read("pzz-portless")).toContain("Not for bootstrapping pzz");
    expect(read("pzz-env-style")).toContain(
      "Not for generating a new project logo",
    );
    expect(read("pzz-logo")).toContain("Not for environment-tinted favicons");
    expect(read("pzz-lat")).toContain("lat.md/");
    for (const skill of SKILLS) {
      const body = read(skill);
      expect(body).not.toContain("/tmp/wish-");
      expect(body).not.toContain("`pzz setup` installs");
      expect(body).not.toContain("`pzz setup` and `pzz init`");
    }
  });

  test("omits repo-level skills in a workspace subdirectory", () => {
    expect(skillsForWorkspace(true, true)).toEqual([...SKILLS]);
    expect(skillsForWorkspace(false, false)).toEqual(
      SKILLS.filter((skill) => !REPO_LEVEL_SKILLS.includes(skill)),
    );
  });

  test("removes stale unmodified repo-level skill copies in subdirs", () => {
    const dir = temp();
    installSkills(dir, [...SKILLS]);
    const active = skillsForWorkspace(false, false);
    expect(isExactPackageSkillCopy(dir, "pzz-wish")).toBe(true);
    expect(staleRepoLevelSkills(dir, active)).toEqual({
      removable: ["pzz-deepsec", "pzz-wish"],
      modified: [],
    });

    writeFileSync(
      join(dir, ".agents", "skills", "pzz-wish", "SKILL.md"),
      "custom\n",
    );
    expect(isExactPackageSkillCopy(dir, "pzz-wish")).toBe(false);
    expect(staleRepoLevelSkills(dir, active)).toEqual({
      removable: ["pzz-deepsec"],
      modified: ["pzz-wish"],
    });

    writeFileSync(
      join(dir, ".agents", "skills", "pzz-wish", "extra.md"),
      "extra\n",
    );
    removeSkill(dir, "pzz-deepsec");
    expect(existsSync(join(dir, ".agents", "skills", "pzz-deepsec"))).toBe(
      false,
    );
  });

  test("detects stale or modified skills by content", () => {
    const dir = temp();
    installSkills(dir, ["pzz-logo"]);
    expect(missingSkills(dir, ["pzz-logo"])).toEqual([]);
    writeFileSync(
      join(dir, ".agents", "skills", "pzz-logo", "SKILL.md"),
      "custom\n",
    );
    expect(missingSkills(dir, ["pzz-logo"])).toEqual(["pzz-logo"]);
  });

  test("rejects an empty or missing skill source", () => {
    const dir = temp();
    mkdirSync(join(dir, ".agents", "skills", "pzz-init"), { recursive: true });
    expect(missingSkills(dir, ["pzz-init"])).toEqual(["pzz-init"]);
    expect(skillSourceFiles("missing-skill")).toEqual([]);
  });
});
