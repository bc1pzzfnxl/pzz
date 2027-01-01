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
  hasLegacyDeepsecSkill,
  hasLegacyLogoSkill,
  installSkills,
  missingSkills,
  removeLegacyDeepsecSkill,
  removeLegacyLogoSkill,
  removeSkill,
  SKILLS,
  SKILLS_DIR,
  skillSourceFiles,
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
  test("lists all ten pzz skills", () => {
    expect([...SKILLS]).toEqual([
      "pzz-audit",
      "pzz-env-style",
      "pzz-glyph-kit",
      "pzz-init",
      "pzz-lat",
      "pzz-portless",
      "pzz-tear",
      "pzz-tla",
      "pzz-vite-plus",
      "pzz-wish",
    ]);
  });

  test("installs skill directories recursively including references and TLA helpers", () => {
    const dir = temp();
    expect(missingSkills(dir)).toEqual([...SKILLS]);
    const result = installSkills(dir);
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
    expect(
      existsSync(
        join(
          dir,
          ".agents",
          "skills",
          "pzz-glyph-kit",
          "scripts",
          "glyph-kit.mjs",
        ),
      ),
    ).toBe(true);
    expect(missingSkills(dir)).toEqual([]);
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
    expect(read("pzz-portless")).toContain(
      "bunx portless proxy start --port 1355 --https",
    );
    expect(read("pzz-portless")).toContain("pzz dev-test");
    expect(read("pzz-portless")).toContain("vp dev");
    expect(read("pzz-portless")).toContain("pzz-vite-plus");
    expect(read("pzz-lat")).toContain("lat.md/");
    const tla = read("pzz-tla");
    expect(tla).toContain("TLA");
    expect(tla).toContain("tla-ts");
    expect(tla).toContain("ab47137575b5b09e072f958f225ced60b7d86086");
    expect(tla).toContain("assets/tla/LICENSE");
    expect(tla).toContain("npx tla");
    const audit = read("pzz-audit");
    expect(audit).toContain("name: pzz-audit\n");
    expect(audit).toContain("pzz-tear");
    expect(audit).toContain("pzz-tla");
    expect(audit).toContain("Sequential only");
    expect(audit).toContain("Observe");
    expect(audit).toContain("Report");
    expect(audit).not.toContain("deepsec");
    const glyph = read("pzz-glyph-kit");
    expect(glyph).toContain("name: pzz-glyph-kit\n");
    expect(glyph).toContain("alextraykov/glyph-kit");
    expect(glyph).toContain("8385085d61036f5175c7b9379a7410f8f670406a");
    expect(glyph).toContain("assets/glyph-kit/LICENSE");
    expect(glyph).toContain("glyph-kit.mjs");
    expect(glyph).toContain("## In pzz projects");
    expect(glyph).not.toContain("node scripts/glyph-kit.mjs");
    const vitePlus = read("pzz-vite-plus");
    expect(vitePlus).toContain("name: pzz-vite-plus");
    expect(vitePlus).toContain("vite-plus@1.12.0");
    expect(vitePlus).toContain("vp check");
    expect(vitePlus).toContain("vp pack");
    expect(vitePlus).toContain("## Routing and portless");
    expect(vitePlus).toContain("vp create");
    expect(vitePlus).toContain("vp dev");
    expect(vitePlus).toContain("vp build");
    expect(vitePlus).toContain("vp test");
    expect(vitePlus).toContain("vp env");
    expect(vitePlus).toContain("vpx");
    expect(vitePlus).toContain("vite-plus/test");
    expect(vitePlus).toContain("bun run dev:portless");
    expect(vitePlus).toContain("pzz-portless");
    expect(vitePlus).toContain("## In pzz projects");
    for (const skill of SKILLS) {
      const body = read(skill);
      expect(body).not.toContain("/tmp/wish-");
      expect(body).not.toContain("`pzz setup` installs");
      expect(body).not.toContain("`pzz setup` and `pzz init`");
      expect(body).not.toContain("pzz-logo");
      expect(body).not.toContain("bun run pzz:logo");
      expect(body).not.toContain("generate logo files");
      expect(body).not.toContain("@opencode/plugin");
      expect(body).not.toContain("@opencode-ai/plugin");
      expect(body).not.toContain("--no-portless");
      expect(body).not.toContain("--no-lat");
      expect(body).not.toContain("--no-opencode");
    }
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

  test("detects and removes the former pzz-owned deepsec skill only", () => {
    const dir = temp();
    installSkills(dir, ["pzz-tear"]);
    const deepsecDir = join(dir, ".agents", "skills", "pzz-deepsec");
    mkdirSync(deepsecDir, { recursive: true });
    writeFileSync(
      join(deepsecDir, "SKILL.md"),
      "---\nname: pzz-deepsec\ndescription: old\n---\n\nSee `vercel-labs/deepsec` and `.deepsec/`.\n",
    );
    expect(hasLegacyDeepsecSkill(dir)).toBe(true);
    expect(removeLegacyDeepsecSkill(dir)).toBe(true);
    expect(existsSync(deepsecDir)).toBe(false);
    expect(hasLegacyDeepsecSkill(dir)).toBe(false);

    const custom = join(dir, ".agents", "skills", "pzz-deepsec");
    mkdirSync(custom, { recursive: true });
    writeFileSync(
      join(custom, "SKILL.md"),
      "---\nname: pzz-deepsec\n---\n\nMy own security notes.\n",
    );
    expect(hasLegacyDeepsecSkill(dir)).toBe(false);
    expect(removeLegacyDeepsecSkill(dir)).toBe(false);
    expect(existsSync(join(custom, "SKILL.md"))).toBe(true);
  });

  test("rejects an empty or missing skill source", () => {
    const dir = temp();
    mkdirSync(join(dir, ".agents", "skills", "pzz-init"), { recursive: true });
    expect(missingSkills(dir, ["pzz-init"])).toEqual(["pzz-init"]);
    expect(skillSourceFiles("missing-skill")).toEqual([]);
    removeSkill(dir, "pzz-init");
    expect(existsSync(join(dir, ".agents", "skills", "pzz-init"))).toBe(false);
  });
});
