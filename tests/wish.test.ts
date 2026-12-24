import { afterEach, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { skillSourceFiles } from "../scripts/lib/skills.ts";
import {
  appendWishAgents,
  appendWishGitignore,
  foreignCommitMsgHook,
  hasLegacyWishSkill,
  hasWishAgentsSection,
  hasWishHook,
  hasWishIgnore,
  removeLegacyWishSkill,
  WISH_COMMIT,
  WISH_FILES,
  WISH_VERSION,
  wishAgentsSnippet,
  wishConfigStatus,
  wishFilesToWrite,
  wishKitIsCurrent,
  writeWishConfig,
  writeWishFiles,
} from "../scripts/lib/wish.ts";

const PACKAGE_ROOT = resolve(import.meta.dir, "..");
const WISH_TARGETS = WISH_FILES.map((file) => file.target);
const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-wish-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("vendored Wish kit", () => {
  test("keeps the pin recorded in ADR 0002", () => {
    const adr = readFileSync(
      join(PACKAGE_ROOT, "docs", "adr", "0002-wish-skill.md"),
      "utf8",
    );
    expect(WISH_VERSION).toBe("0.2.0");
    expect(adr).toContain(`v${WISH_VERSION}`);
    expect(WISH_COMMIT).toMatch(/^[0-9a-f]{40}$/);
    expect(adr).toContain(WISH_COMMIT);
  });

  test("ships every source file", () => {
    for (const file of WISH_FILES) {
      const source = join(PACKAGE_ROOT, file.source);
      expect(existsSync(source)).toBe(true);
      expect(readFileSync(source).length).toBeGreaterThan(0);
    }
  });

  test("patches the skill for Bun and pzz", () => {
    const skill = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-wish", "SKILL.md"),
      "utf8",
    );
    expect(skill).toStartWith("---\nname: pzz-wish\n");
    expect(skill).toContain("bun scripts/wish-viz.mjs <slug>");
    expect(skill).not.toContain("node scripts/wish-viz.mjs");
    expect(skill).not.toContain("npx github:max-pantom/wish-kit --viz");
    expect(skill).toContain(".agents/skills/pzz-wish/SKILL.md");
    expect(
      readFileSync(
        join(PACKAGE_ROOT, ".agents", "skills", "pzz-wish", "SKILL.md"),
        "utf8",
      ),
    ).toBe(skill);
    const snippet = wishAgentsSnippet();
    expect(snippet).toContain(".agents/skills/pzz-wish/SKILL.md");
    expect(snippet).not.toContain(".agents/skills/wish/SKILL.md");
    expect(snippet).not.toContain(".claude/skills/wish");
  });

  test("keeps upstream licences and source notices for vendored toolbox skills", () => {
    for (const file of [
      "assets/portless/LICENSE",
      "assets/lat/LICENSE",
      "assets/wish/LICENSE",
      "assets/deepsec/LICENSE",
      "assets/deepsec/NOTICE",
      "assets/tear/LICENSE",
      "assets/tla/LICENSE",
      "assets/glyph-kit/LICENSE",
    ]) {
      expect(existsSync(join(PACKAGE_ROOT, file))).toBe(true);
    }
    const portless = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-portless", "SKILL.md"),
      "utf8",
    );
    expect(portless).toContain("name: pzz-portless");
    expect(portless).toContain("vercel-labs/portless` v0.19.0");
    expect(portless).toContain("Apache-2.0");
    expect(portless).toContain("## In pzz projects");
    expect(portless).toContain("references/portless.md");
    expect(
      readFileSync(
        join(
          PACKAGE_ROOT,
          "skills",
          "pzz-portless",
          "references",
          "portless.md",
        ),
        "utf8",
      ),
    ).toContain("## Why portless");
    const lat = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-lat", "SKILL.md"),
      "utf8",
    );
    expect(lat).toContain("name: pzz-lat");
    expect(lat).toContain("vercel-labs/lat.md` v0.13.14");
    expect(lat).toContain("## In pzz projects");
    const envStyle = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-env-style", "SKILL.md"),
      "utf8",
    );
    expect(envStyle).toContain("name: pzz-env-style");
    expect(envStyle).toContain("QuadDepo/env.style");
    const deepsec = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-deepsec", "SKILL.md"),
      "utf8",
    );
    expect(deepsec).toContain("name: pzz-deepsec");
    expect(deepsec).toContain("vercel-labs/deepsec` commit");
    expect(deepsec).toContain("Apache-2.0");
    expect(deepsec).toContain("## In pzz projects");
    const tear = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-tear", "SKILL.md"),
      "utf8",
    );
    expect(tear).toContain("name: pzz-tear");
    expect(tear).toContain("anomalyco/tear` v0.4.0");
    expect(tear).toContain("MIT");
    expect(tear).toContain("## In pzz projects");
    const tla = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-tla", "SKILL.md"),
      "utf8",
    );
    expect(tla).toContain("name: pzz-tla");
    expect(tla).toContain("aidenybai/tla-ts");
    expect(tla).toContain("ab47137575b5b09e072f958f225ced60b7d86086");
    expect(tla).toContain("tla@0.0.24");
    expect(tla).toContain("## In pzz projects");
    expect(tla).not.toContain("bc1pzzfnxl/tla-ts");
    expect(tla).not.toContain("fix-windows-paths");
    for (const file of ["draw.ts", "layout.ts", "statechart.ts"]) {
      expect(existsSync(join(PACKAGE_ROOT, "skills", "pzz-tla", file))).toBe(
        true,
      );
    }
    const glyph = readFileSync(
      join(PACKAGE_ROOT, "skills", "pzz-glyph-kit", "SKILL.md"),
      "utf8",
    );
    expect(glyph).toContain("name: pzz-glyph-kit");
    expect(glyph).toContain("alextraykov/glyph-kit");
    expect(glyph).toContain("8385085d61036f5175c7b9379a7410f8f670406a");
    expect(glyph).toContain("## In pzz projects");
    expect(glyph).not.toContain("name: glyph-kit");
    const glyphRoot = join(PACKAGE_ROOT, "skills", "pzz-glyph-kit");
    for (const file of [
      "LICENSE",
      "README.md",
      "agents/openai.yaml",
      "assets/icon.svg",
      "reference/spec.md",
      "scripts/glyph-kit.mjs",
      "templates/mdx/Glyph.jsx",
    ]) {
      expect(existsSync(join(glyphRoot, file))).toBe(true);
    }
  });

  test("prefixes every pzz skill and ships a pzz-lat skill", () => {
    const skillsDir = join(PACKAGE_ROOT, "skills");
    const sources = readdirSync(skillsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(sources).toEqual([
      "pzz-deepsec",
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
    for (const skill of sources) {
      const source = readFileSync(join(skillsDir, skill, "SKILL.md"), "utf8");
      expect(source).toContain(`name: ${skill}\n`);
      expect(source).toContain("pzz");
      for (const rel of skillSourceFiles(skill)) {
        expect(
          readFileSync(
            join(PACKAGE_ROOT, ".agents", "skills", skill, rel),
            "utf8",
          ),
        ).toBe(readFileSync(join(skillsDir, skill, rel), "utf8"));
      }
    }
  });
});

describe("Wish files", () => {
  test("detects missing, stale and current files", () => {
    const dir = temp();
    expect(wishFilesToWrite(dir)).toEqual(WISH_TARGETS);

    writeWishFiles(dir, WISH_TARGETS);
    expect(wishFilesToWrite(dir)).toEqual([]);

    writeFileSync(join(dir, "scripts", "wish-viz.mjs"), "// stale\n");
    expect(wishFilesToWrite(dir)).toEqual(["scripts/wish-viz.mjs"]);

    writeWishFiles(dir, ["scripts/wish-viz.mjs"]);
    expect(wishFilesToWrite(dir)).toEqual([]);

    const target = join(dir, "scripts", "wish-lock-check.sh");
    const crlf = readFileSync(target, "utf8").replaceAll("\n", "\r\n");
    writeFileSync(target, crlf);
    expect(wishFilesToWrite(dir)).toEqual([]);
  });

  test("writes the kit scripts, workflow and ignore/config pieces", () => {
    expect(WISH_TARGETS).not.toContain(".agents/skills/pzz-wish/SKILL.md");
    const dir = temp();
    writeWishFiles(dir, WISH_TARGETS);
    for (const target of WISH_TARGETS) {
      const file = join(dir, target);
      expect(existsSync(file)).toBe(true);
      const entry = WISH_FILES.find((item) => item.target === target);
      expect(readFileSync(file, "utf8")).toBe(
        readFileSync(join(PACKAGE_ROOT, entry?.source ?? ""), "utf8"),
      );
    }
  });

  test("detects a complete Wish kit", () => {
    const dir = temp();
    expect(wishKitIsCurrent(dir)).toBe(false);
    writeWishFiles(dir, WISH_TARGETS);
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");
    appendWishAgents(dir);
    appendWishGitignore(dir);
    writeWishConfig(dir);
    expect(wishKitIsCurrent(dir)).toBe(true);

    rmSync(join(dir, ".gitignore"));
    expect(wishKitIsCurrent(dir)).toBe(false);
  });
});

describe("Wish AGENTS section", () => {
  test("appends the section once", () => {
    const dir = temp();
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS");

    expect(hasWishAgentsSection("# AGENTS")).toBe(false);
    appendWishAgents(dir);
    const content = readFileSync(join(dir, "AGENTS.md"), "utf8");
    expect(content).toStartWith("# AGENTS\n\n## Wish programming\n");
    expect(content).toContain(".agents/skills/pzz-wish/SKILL.md");
    expect(content.endsWith("\n")).toBe(true);
    expect(hasWishAgentsSection(content)).toBe(true);

    appendWishAgents(dir);
    expect(readFileSync(join(dir, "AGENTS.md"), "utf8")).toBe(content);
  });
});

describe("Wish .gitignore", () => {
  test("creates and updates .gitignore once", () => {
    const dir = temp();
    expect(hasWishIgnore(dir)).toBe(false);
    appendWishGitignore(dir);
    expect(readFileSync(join(dir, ".gitignore"), "utf8")).toBe(".wish/\n");
    expect(hasWishIgnore(dir)).toBe(true);

    const other = temp();
    writeFileSync(join(other, ".gitignore"), "node_modules/");
    appendWishGitignore(other);
    expect(readFileSync(join(other, ".gitignore"), "utf8")).toBe(
      "node_modules/\n.wish/\n",
    );
    appendWishGitignore(other);
    expect(readFileSync(join(other, ".gitignore"), "utf8")).toBe(
      "node_modules/\n.wish/\n",
    );
  });
});

describe("Wish .wish.json", () => {
  test("creates the config with viz on", () => {
    const dir = temp();
    expect(wishConfigStatus(dir)).toBe("missing");
    writeWishConfig(dir);
    expect(readFileSync(join(dir, ".wish.json"), "utf8")).toBe(
      '{"viz":true}\n',
    );
    expect(wishConfigStatus(dir)).toBe("ok");
  });

  test("adds viz without dropping existing settings", () => {
    const dir = temp();
    writeFileSync(join(dir, ".wish.json"), '{"budget":25}\n');
    expect(wishConfigStatus(dir)).toBe("no-viz");
    writeWishConfig(dir);
    expect(JSON.parse(readFileSync(join(dir, ".wish.json"), "utf8"))).toEqual({
      budget: 25,
      viz: true,
    });
  });

  test("keeps an explicit viz choice and flags invalid JSON", () => {
    const dir = temp();
    writeFileSync(join(dir, ".wish.json"), '{"viz":false}\n');
    expect(wishConfigStatus(dir)).toBe("ok");
    writeWishConfig(dir);
    expect(readFileSync(join(dir, ".wish.json"), "utf8")).toBe(
      '{"viz":false}\n',
    );

    writeFileSync(join(dir, ".wish.json"), "{\n");
    expect(wishConfigStatus(dir)).toBe("invalid");
    writeFileSync(join(dir, ".wish.json"), "[]\n");
    expect(wishConfigStatus(dir)).toBe("invalid");
  });
});

describe("Legacy wish skill", () => {
  test("detects and removes the old pzz-owned wish skill", () => {
    const dir = temp();
    const legacy = join(dir, ".agents", "skills", "wish");
    mkdirSync(legacy, { recursive: true });
    writeFileSync(
      join(legacy, "SKILL.md"),
      "---\nname: wish\ndescription: old\n---\n\nRun `bun scripts/wish-viz.mjs`.\n",
    );
    expect(hasLegacyWishSkill(dir)).toBe(true);
    expect(wishKitIsCurrent(dir)).toBe(false);

    removeLegacyWishSkill(dir);
    expect(hasLegacyWishSkill(dir)).toBe(false);
    expect(existsSync(legacy)).toBe(false);
  });

  test("leaves a foreign wish skill alone", () => {
    const dir = temp();
    const foreign = join(dir, ".agents", "skills", "wish");
    mkdirSync(foreign, { recursive: true });
    writeFileSync(
      join(foreign, "SKILL.md"),
      "---\nname: wish\ndescription: custom\n---\n\nMy own wish skill.\n",
    );
    expect(hasLegacyWishSkill(dir)).toBe(false);
    removeLegacyWishSkill(dir);
    expect(existsSync(join(foreign, "SKILL.md"))).toBe(true);
  });
});

describe("Wish hook detection", () => {
  test("finds the installed commit-msg hook", () => {
    const dir = temp();
    expect(hasWishHook(dir)).toBe(false);

    mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
    writeFileSync(join(dir, ".git", "hooks", "commit-msg"), "#!/bin/sh\n");
    expect(hasWishHook(dir)).toBe(false);

    writeFileSync(
      join(dir, ".git", "hooks", "commit-msg"),
      "#!/bin/sh\n# wish-lock-check\nsh scripts/wish-lock-check.sh --staged\n",
    );
    expect(hasWishHook(dir)).toBe(true);

    const chained = temp();
    mkdirSync(join(chained, ".git", "wish-hooks"), { recursive: true });
    writeFileSync(
      join(chained, ".git", "wish-hooks", "commit-msg"),
      "#!/bin/sh\n# wish-lock-chain\nsh scripts/wish-lock-check.sh\n",
    );
    expect(hasWishHook(chained)).toBe(true);
  });

  test("detects hooks in a linked git worktree", () => {
    const main = temp();
    const init = Bun.spawnSync(["git", "init", "-q"], { cwd: main });
    expect(init.exitCode).toBe(0);
    Bun.spawnSync(["git", "config", "user.email", "test@example.com"], {
      cwd: main,
    });
    Bun.spawnSync(["git", "config", "user.name", "Test"], { cwd: main });
    expect(
      Bun.spawnSync(["git", "commit", "--allow-empty", "-q", "-m", "init"], {
        cwd: main,
      }).exitCode,
    ).toBe(0);
    const wt = join(temp(), "worktree");
    const added = Bun.spawnSync(["git", "worktree", "add", "-q", wt], {
      cwd: main,
    });
    expect(added.exitCode).toBe(0);
    expect(hasWishHook(wt)).toBe(false);
    mkdirSync(join(main, ".git", "hooks"), { recursive: true });
    writeFileSync(
      join(main, ".git", "hooks", "commit-msg"),
      "#!/bin/sh\n# wish-lock-check\n",
    );
    expect(hasWishHook(wt)).toBe(true);
  });

  test("reports a foreign commit-msg hook", () => {
    const dir = temp();
    expect(foreignCommitMsgHook(dir)).toBeNull();
    mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
    const hook = join(dir, ".git", "hooks", "commit-msg");
    writeFileSync(hook, "#!/bin/sh\necho custom\n");
    expect(hasWishHook(dir)).toBe(false);
    expect(foreignCommitMsgHook(dir)).toBe(hook);
  });
});

describe("Wish viz", () => {
  test("renders a self-contained report under Bun", () => {
    const dir = temp();
    writeWishFiles(dir, WISH_TARGETS);
    const slugDir = join(dir, ".wish", "demo");
    mkdirSync(slugDir, { recursive: true });
    writeFileSync(
      join(slugDir, "runs.json"),
      `${JSON.stringify(
        {
          slug: "demo",
          title: "Faster badge export",
          metric: "time",
          unit: "ms",
          lowerIsBetter: true,
          baseline: 120,
          final: 40,
          lockSha: "abc1234",
          rungs: [
            { label: "2x", value: 60 },
            { label: "3x", value: 40 },
          ],
          tries: [
            {
              n: 1,
              idea: "cache glyph paths",
              kind: "polish",
              before: 120,
              after: 70,
              equivalence: "PASS",
              kept: true,
            },
            {
              n: 2,
              idea: "precompute",
              kind: "polish",
              before: 70,
              after: 40,
              equivalence: "PASS",
              kept: true,
            },
          ],
          extra: [
            {
              name: "memory",
              unit: "MB",
              before: 80,
              after: 60,
              lowerIsBetter: true,
            },
          ],
        },
        null,
        2,
      )}\n`,
    );
    const result = Bun.spawnSync(
      [process.execPath, "scripts/wish-viz.mjs", "demo"],
      {
        cwd: dir,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    expect(result.exitCode).toBe(0);
    expect(result.stderr.toString()).toBe("");
    const report = join(slugDir, "report.html");
    expect(existsSync(report)).toBe(true);
    const html = readFileSync(report, "utf8");
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("Faster badge export");
    expect(html).toContain("120");
    expect(html).toContain("40");
    expect(html).not.toContain('src="http');
    expect(html).not.toContain('href="http');
    expect(dirname(report)).toBe(slugDir);
  });
});
