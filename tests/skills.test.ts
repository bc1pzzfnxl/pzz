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
  hasLegacyLogoSkill,
  installSkills,
  isExactPackageSkillCopy,
  missingSkills,
  REPO_LEVEL_SKILLS,
  removeLegacyLogoSkill,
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
      "pzz-portless",
      "pzz-tear",
      "pzz-tla",
      "pzz-wish",
    ]);
  });

  test("installs skill directories recursively including portless references and tla helpers", () => {
    const dir = temp();
    expect(missingSkills(dir, [...SKILLS])).toEqual([...SKILLS]);
    const result = installSkills(dir, [...SKILLS]);
    expect(result.written).toBeGreaterThan(10);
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
    for (const file of ["draw.ts", "layout.ts", "statechart.ts"]) {
      expect(existsSync(join(dir, ".agents", "skills", "pzz-tla", file))).toBe(
        true,
      );
    }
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
    expect(read("pzz-lat")).toContain("lat.md/");
    const tla = read("pzz-tla");
    expect(tla).toContain("TLA");
    expect(tla).toContain("tla-ts");
    expect(tla).toContain("ac89c50789c96eb3b7f2fb815b4ec56ef3789bf4");
    expect(tla).toContain("assets/tla/LICENSE");
    expect(tla).toContain("npx --yes tla");
    for (const file of ["draw.ts", "layout.ts", "statechart.ts"]) {
      expect(existsSync(join(SKILLS_DIR, "pzz-tla", file))).toBe(true);
    }
    for (const skill of SKILLS) {
      const body = read(skill);
      expect(body).not.toContain("/tmp/wish-");
      expect(body).not.toContain("`pzz setup` installs");
      expect(body).not.toContain("`pzz setup` and `pzz init`");
      expect(body).not.toContain("pzz-logo");
      expect(body).not.toContain("bun run pzz:logo");
      expect(body).not.toContain("generate logo files");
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
    installSkills(dir, ["pzz-tear"]);
    expect(missingSkills(dir, ["pzz-tear"])).toEqual([]);
    writeFileSync(
      join(dir, ".agents", "skills", "pzz-tear", "SKILL.md"),
      "custom\n",
    );
    expect(missingSkills(dir, ["pzz-tear"])).toEqual(["pzz-tear"]);
  });

  test("detects and removes the former pzz-owned logo skill only", () => {
    const dir = temp();
    installSkills(dir, ["pzz-tear"]);
    const logoDir = join(dir, ".agents", "skills", "pzz-logo");
    mkdirSync(logoDir, { recursive: true });
    writeFileSync(
      join(logoDir, "SKILL.md"),
      "---\nname: pzz-logo\ndescription: old\n---\n\nRun `bun run pzz:logo`.\n",
    );
    expect(hasLegacyLogoSkill(dir)).toBe(true);
    expect(removeLegacyLogoSkill(dir)).toBe(true);
    expect(existsSync(logoDir)).toBe(false);
    expect(hasLegacyLogoSkill(dir)).toBe(false);

    const custom = join(dir, ".agents", "skills", "pzz-logo");
    mkdirSync(custom, { recursive: true });
    writeFileSync(
      join(custom, "SKILL.md"),
      "---\nname: pzz-logo\n---\n\nMy own brand workflow.\n",
    );
    expect(hasLegacyLogoSkill(dir)).toBe(false);
    expect(removeLegacyLogoSkill(dir)).toBe(false);
    expect(existsSync(join(custom, "SKILL.md"))).toBe(true);
  });

  test("rejects an empty or missing skill source", () => {
    const dir = temp();
    mkdirSync(join(dir, ".agents", "skills", "pzz-init"), { recursive: true });
    expect(missingSkills(dir, ["pzz-init"])).toEqual(["pzz-init"]);
    expect(skillSourceFiles("missing-skill")).toEqual([]);
  });
});
