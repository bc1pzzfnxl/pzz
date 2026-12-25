import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  renderToolboxNotice,
  upsertManagedBlock,
} from "../scripts/lib/agents-notice.ts";
import {
  createPlan,
  detectProject,
  TEAR_DEPENDENCY,
} from "../scripts/lib/init-plan.ts";
import { INIT_SCRIPT, UPDATE_SCRIPT } from "../scripts/lib/scripts.ts";
import { installSkills, SKILLS } from "../scripts/lib/skills.ts";
import {
  ENV_STYLE_VERSION,
  LAT_VERSION,
  PORTLESS_VERSION,
  PZZ_PACKAGE,
  pzzVersion,
  TEAR_VERSION,
  TLA_VERSION,
  TOOL_DEPENDENCIES,
  VITE_PLUS_VERSION,
} from "../scripts/lib/versions.ts";
import {
  PZZ_VITE_PLUS_MARKER,
  renderVitePlusConfig,
  VITE_PLUS_CONFIG_FILE,
} from "../scripts/lib/vite-plus.ts";
import {
  appendWishAgents,
  WISH_FILES,
  writeWishConfig,
  writeWishFiles,
} from "../scripts/lib/wish.ts";

const WISH_TARGETS = WISH_FILES.map((file) => file.target);
const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-init-"));
  dirs.push(dir);
  return dir;
}

function writePackage(dir: string, pkg: Record<string, unknown>): void {
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2));
}

function writeCurrentNotice(dir: string): void {
  const notice = renderToolboxNotice();
  const result = upsertManagedBlock("# AGENTS.md\n", notice, {
    title: "AGENTS.md",
  });
  writeFileSync(join(dir, "AGENTS.md"), result.content);
  appendWishAgents(dir);
}

function writeCompleteProject(dir: string): void {
  writePackage(dir, {
    name: "app",
    scripts: {
      dev: "next dev",
      "dev:portless": "portless",
      "dev:test": "pzz dev-test",
      "lat:init": "lat init",
      "lat:check": "lat check",
      "pzz:init": INIT_SCRIPT,
      "pzz:update": UPDATE_SCRIPT,
      check: "vp check",
      lint: "vp lint",
      format: "vp fmt",
      "format:check": "vp fmt --check",
      typecheck: "vp check --no-fmt --no-lint",
    },
    dependencies: { next: "16" },
    devDependencies: {
      [PZZ_PACKAGE]: "^0.1.0",
      portless: PORTLESS_VERSION,
      "lat.md": LAT_VERSION,
      "env.style": ENV_STYLE_VERSION,
      "@anomaly/tear": TEAR_VERSION,
      tla: TLA_VERSION,
      "vite-plus": VITE_PLUS_VERSION,
    },
  });
  writeFileSync(join(dir, VITE_PLUS_CONFIG_FILE), renderVitePlusConfig());
  writeFileSync(
    join(dir, "next.config.ts"),
    [
      'import { withEnvStyles } from "env.style";',
      "export default withEnvStyles({});",
      "",
    ].join("\n"),
  );
  mkdirSync(join(dir, "lat.md"));
  mkdirSync(join(dir, "docs", "agents"), { recursive: true });
  installSkills(dir);
  mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
  writeFileSync(
    join(dir, ".git", "hooks", "commit-msg"),
    "#!/bin/sh\n# wish-lock-check\n",
  );
  writeFileSync(
    join(dir, ".gitignore"),
    "node_modules/\ndist/\ncoverage/\n*.tgz\n.env\n.env.*\n!.env.example\n.lat-build\nlat.md/.cache/\n.wish/\n",
  );
  writeWishFiles(dir, WISH_TARGETS);
  writeWishConfig(dir);
  writeCurrentNotice(dir);
  mkdirSync(join(dir, ".deepsec"));
  writeFileSync(
    join(dir, ".deepsec", "deepsec.config.ts"),
    "export default {};\n",
  );
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("detectProject", () => {
  test("detects Next.js and its config", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "next dev" },
      dependencies: { next: "16.0.0" },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const info = detectProject(dir);
    expect(info.framework).toBe("next");
    expect(info.configFile).toBe("next.config.ts");
    expect(info.hasDevScript).toBe(true);
  });

  test("detects Vite and Astro", () => {
    const viteDir = temp();
    writePackage(viteDir, { name: "vite-app", dependencies: { vite: "8" } });
    writeFileSync(join(viteDir, "vite.config.ts"), "export default {};\n");
    expect(detectProject(viteDir).framework).toBe("vite");

    const astroDir = temp();
    writePackage(astroDir, { name: "astro-app", dependencies: { astro: "7" } });
    writeFileSync(join(astroDir, "astro.config.mjs"), "export default {};\n");
    expect(detectProject(astroDir).framework).toBe("astro");
  });

  test("reports a missing package.json", () => {
    expect(detectProject(temp()).hasPackageJson).toBe(false);
  });

  test("detects existing setup and TLA dependency", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: {
        dev: "vite",
        "dev:portless": "portless",
        "lat:check": "lat check",
      },
      devDependencies: {
        portless: "1",
        "lat.md": "1",
        "env.style": "1",
        tla: TLA_VERSION,
      },
    });
    mkdirSync(join(dir, "lat.md"));
    mkdirSync(join(dir, "docs", "agents"), { recursive: true });
    mkdirSync(join(dir, ".git"));
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");
    writeFileSync(join(dir, "vite.config.ts"), "export default {};\n");

    const info = detectProject(dir);
    expect(info.hasPortless).toBe(true);
    expect(info.hasPortlessScript).toBe(true);
    expect(info.hasLat).toBe(true);
    expect(info.hasLatDir).toBe(true);
    expect(info.hasEnvStyle).toBe(true);
    expect(info.hasAgentsFile).toBe(true);
    expect(info.hasDocsAgents).toBe(true);
    expect(info.hasGit).toBe(true);
    expect(info.hasTla).toBe(true);
  });

  test("detects env.style from the AST, not a comment", () => {
    const dir = temp();
    writePackage(dir, { name: "app", dependencies: { vite: "8" } });
    writeFileSync(
      join(dir, "vite.config.ts"),
      "// envStyle()\nexport default {};\n",
    );
    expect(detectProject(dir).hasEnvStyleConfig).toBe(false);

    writeFileSync(
      join(dir, "vite.config.ts"),
      'import { envStyle } from "env.style/vite";\nexport default { plugins: [envStyle()] };\n',
    );
    expect(detectProject(dir).hasEnvStyleConfig).toBe(true);
  });
});

describe("createPlan", () => {
  test("plans the full single-command setup for Next.js", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "next dev" },
      dependencies: { next: "16.0.0" },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "bootstrap-pzz",
      dependency: `${PZZ_PACKAGE}@^${pzzVersion()}`,
    });
    expect(plan.actions).toContainEqual({
      type: "add-dependencies",
      dependencies: [
        TOOL_DEPENDENCIES.portless,
        TOOL_DEPENDENCIES.lat,
        TOOL_DEPENDENCIES.envStyle,
        TEAR_DEPENDENCY,
        TOOL_DEPENDENCIES.tla,
        TOOL_DEPENDENCIES.vitePlus,
      ],
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "pzz:init",
      command: INIT_SCRIPT,
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "pzz:update",
      command: UPDATE_SCRIPT,
    });
    expect(plan.actions).toContainEqual({
      type: "install-skills",
      skills: [...SKILLS],
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "dev:portless",
      command: "portless",
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "dev:test",
      command: "pzz dev-test",
    });
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "next",
      file: "next.config.ts",
    });
    expect(plan.actions).toContainEqual({ type: "upsert-agents" });
    expect(plan.actions).toContainEqual({ type: "append-wish-agents" });
    expect(plan.actions).toContainEqual({ type: "scaffold-deepsec" });
    expect(plan.notes.join("\n")).toContain("setup-matt-pocock-skills");
  });

  test("adds dependencies even when config, scripts or data dirs exist", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { "dev:portless": "portless", "lat:check": "lat check" },
    });
    writeFileSync(join(dir, "portless.json"), '{"name":"app"}\n');
    mkdirSync(join(dir, "lat.md"));

    const info = detectProject(dir);
    expect(info.hasPortlessScript).toBe(true);
    expect(info.hasLatDir).toBe(true);
    expect(info.hasPortless).toBe(false);
    const plan = createPlan(info);
    expect(plan.actions).toContainEqual({
      type: "add-dependencies",
      dependencies: [
        TOOL_DEPENDENCIES.portless,
        TOOL_DEPENDENCIES.lat,
        TOOL_DEPENDENCIES.envStyle,
        TEAR_DEPENDENCY,
        TOOL_DEPENDENCIES.tla,
        TOOL_DEPENDENCIES.vitePlus,
      ],
    });
  });

  test("adds pzz itself when missing and skips bootstrap when present", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    let plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "bootstrap-pzz",
      dependency: `${PZZ_PACKAGE}@^${pzzVersion()}`,
    });

    writePackage(dir, {
      name: "app",
      devDependencies: { [PZZ_PACKAGE]: "^0.1.0" },
    });
    plan = createPlan(detectProject(dir));
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "bootstrap-pzz" }),
    );
  });

  test("reconciles pzz scripts and preserves custom ones", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: {
        "pzz:init": "pzz init --custom",
        "pzz:logo": "pzz logo --palette ember",
        "pzz:update": `bun add -d ${PZZ_PACKAGE}@latest && pzz setup`,
      },
    });
    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "remove-script",
      name: "pzz:logo",
      previous: "pzz logo --palette ember",
    });
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "pzz:update",
      command: UPDATE_SCRIPT,
      previous: `bun add -d ${PZZ_PACKAGE}@latest && pzz setup`,
    });
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ name: "pzz:init", command: INIT_SCRIPT }),
    );
    expect(plan.notes.join("\n")).toContain("Kept custom script `pzz:init`");
  });

  test("skips Tear and TLA dependencies when present", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      devDependencies: {
        portless: PORTLESS_VERSION,
        "lat.md": LAT_VERSION,
        "env.style": ENV_STYLE_VERSION,
        "@anomaly/tear": TEAR_VERSION,
        tla: TLA_VERSION,
        "vite-plus": VITE_PLUS_VERSION,
      },
    });
    const plan = createPlan(detectProject(dir));
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "add-dependencies" }),
    );
  });

  test("notes installed versions that differ from the tested pins", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      devDependencies: {
        portless: "^0.10.0",
        "lat.md": LAT_VERSION,
        tla: "0.0.22",
      },
    });
    const plan = createPlan(detectProject(dir));
    expect(plan.notes.join("\n")).toContain(
      `Installed portless version \`^0.10.0\` differs from the tested \`${PORTLESS_VERSION}\``,
    );
    expect(plan.notes.join("\n")).not.toContain("Installed lat.md");
    expect(plan.notes.join("\n")).toContain(
      `Installed tla version \`0.0.22\` differs from the tested \`${TLA_VERSION}\``,
    );
  });

  test("refreshes a stale notice and appends to a custom AGENTS.md", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n\nCustom rule.\n");
    const first = createPlan(detectProject(dir));
    expect(first.actions).toContainEqual({ type: "upsert-agents" });
    expect(first.actions).toContainEqual({ type: "append-wish-agents" });

    const notice = renderToolboxNotice();
    const result = upsertManagedBlock("# AGENTS\n\nCustom rule.\n", notice, {
      title: "AGENTS.md",
    });
    writeFileSync(join(dir, "AGENTS.md"), result.content);
    appendWishAgents(dir);
    const second = createPlan(detectProject(dir));
    expect(second.actions).not.toContainEqual({ type: "upsert-agents" });
    expect(second.actions).not.toContainEqual({ type: "append-wish-agents" });
  });

  test("leaves malformed AGENTS markers untouched and warns", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(
      join(dir, "AGENTS.md"),
      "<!-- pzz:begin v1 -->\nold\n<!-- pzz:begin v1 -->\n",
    );
    const plan = createPlan(detectProject(dir));
    expect(plan.warnings.join("\n")).toContain("markers");
  });

  test("migrates a legacy generated AGENTS.md", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const legacy = [
      "# AGENTS.md",
      "",
      "Repository-level guidance for agents. It adds to the global `AGENTS.md`.",
      "",
      "- This repo is managed by pzz. Use the matching `pzz-*` skill in `.agents/skills/` before acting on a tool.",
      "- Run the project's checks before finishing.",
      "",
    ].join("\n");
    writeFileSync(join(dir, "AGENTS.md"), legacy);
    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({ type: "upsert-agents" });
  });

  test("warns when there is no dev script", () => {
    const dir = temp();
    writePackage(dir, { name: "app", dependencies: { next: "16" } });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).not.toContainEqual({
      type: "add-script",
      name: "dev:portless",
      command: "portless",
    });
    expect(plan.actions).not.toContainEqual({
      type: "add-script",
      name: "dev:test",
      command: "pzz dev-test",
    });
    expect(plan.notes.join("\n")).toContain("No `dev` script");
    expect(plan.warnings.join("\n")).not.toContain("No `dev` script");
  });

  test("keeps a custom dev:test script", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "vite", "dev:test": "bun scripts/custom-dev-test.ts" },
    });

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).not.toContainEqual({
      type: "add-script",
      name: "dev:test",
      command: "pzz dev-test",
    });
  });

  test("does not guess between Next and Vite configs", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "vite" },
      dependencies: { next: "16", vite: "8" },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");
    writeFileSync(join(dir, "vite.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "patch-env-style" }),
    );
    expect(plan.notes.join("\n")).toContain("Configure it manually");
  });

  test("ignores comments when deciding if env.style is configured", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "vite" },
      dependencies: { vite: "8" },
    });
    writeFileSync(
      join(dir, "vite.config.ts"),
      "// envStyle()\nexport default {};\n",
    );
    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "vite",
      file: "vite.config.ts",
    });
  });

  test("does not initialize a nested git repo in a workspace", () => {
    const parent = temp();
    mkdirSync(join(parent, ".git"));
    const dir = join(parent, "apps", "site");
    mkdirSync(dir, { recursive: true });
    writePackage(dir, { name: "site", dependencies: { astro: "7" } });
    writeFileSync(join(dir, "astro.config.mjs"), "export default {};\n");

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).not.toContainEqual({ type: "git-init" });
  });

  test("installs the whole toolbox and repo-level files in a workspace subdirectory", () => {
    const parent = temp();
    mkdirSync(join(parent, ".git"));
    const dir = join(parent, "apps", "site");
    mkdirSync(dir, { recursive: true });
    writePackage(dir, { name: "site" });

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "install-skills",
      skills: [...SKILLS],
    });
    expect(plan.actions).toContainEqual({
      type: "write-wish-files",
      files: WISH_TARGETS,
    });
    expect(plan.actions).toContainEqual({ type: "install-wish-hook" });
    expect(plan.actions).toContainEqual({ type: "scaffold-deepsec" });
  });

  test("patches env.style for Astro", () => {
    const dir = temp();
    writePackage(dir, { name: "app", dependencies: { astro: "7" } });
    writeFileSync(join(dir, "astro.config.mjs"), "export default {};\n");

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "astro",
      file: "astro.config.mjs",
    });
    expect(plan.notes.join("\n")).not.toContain("Astro");
    expect(plan.warnings.join("\n")).not.toContain("Astro");
  });

  test("orders bootstrap and dependencies before git init and the notice last", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const plan = createPlan(detectProject(dir));
    const types = plan.actions.map((action) => action.type);
    expect(types.indexOf("bootstrap-pzz")).toBeLessThan(
      types.indexOf("add-dependencies"),
    );
    expect(types.indexOf("add-dependencies")).toBeLessThan(
      types.indexOf("git-init"),
    );
    expect(types.indexOf("lat-init")).toBeLessThan(
      types.indexOf("upsert-agents"),
    );
    expect(types.indexOf("scaffold-deepsec")).toBeLessThan(
      types.indexOf("upsert-agents"),
    );
    expect(types.indexOf("upsert-agents")).toBeLessThan(
      types.indexOf("append-wish-agents"),
    );
  });

  test("is idempotent when everything exists", () => {
    const dir = temp();
    writeCompleteProject(dir);

    const info = detectProject(dir);
    expect(info.hasEnvStyleConfig).toBe(true);
    expect(info.wishFilesToWrite).toEqual([]);
    expect(info.hasWishAgentsSection).toBe(true);
    expect(info.hasWishIgnore).toBe(true);
    expect(info.wishConfig).toBe("ok");
    expect(info.hasWishHook).toBe(true);
    expect(info.hasDeepsecScaffold).toBe(true);
    const plan = createPlan(info);
    expect(plan.actions).toEqual([]);
    expect(plan.warnings).toEqual([]);
  });

  test("configures env.style when it is installed but not wrapped", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "next dev" },
      dependencies: { next: "16" },
      devDependencies: { "env.style": ENV_STYLE_VERSION },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "next",
      file: "next.config.ts",
    });
    expect(plan.notes.join("\n")).not.toContain("env.style added.");
  });

  test("plans the vendored Wish kit", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const info = detectProject(dir);
    expect(info.wishFilesToWrite).toEqual(WISH_TARGETS);
    expect(info.wishConfig).toBe("missing");
    expect(info.hasWishIgnore).toBe(false);
    expect(info.hasWishHook).toBe(false);

    const plan = createPlan(info);
    expect(plan.actions).toContainEqual({
      type: "write-wish-files",
      files: WISH_TARGETS,
    });
    expect(plan.actions).toContainEqual({ type: "append-wish-gitignore" });
    expect(plan.actions).toContainEqual({
      type: "write-wish-config",
      mode: "create",
    });
    expect(plan.actions).toContainEqual({ type: "install-wish-hook" });
  });

  test("rewrites only stale Wish files", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeWishFiles(dir, WISH_TARGETS);
    writeFileSync(join(dir, "scripts", "wish-viz.mjs"), "// stale\n");

    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "write-wish-files",
      files: ["scripts/wish-viz.mjs"],
    });
  });

  test("plans the Deepsec scaffold until deepsec.config.ts exists", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const info = detectProject(dir);
    expect(info.hasDeepsecScaffold).toBe(false);
    const plan = createPlan(info);
    expect(plan.actions).toContainEqual({ type: "scaffold-deepsec" });

    mkdirSync(join(dir, ".deepsec"), { recursive: true });
    writeFileSync(
      join(dir, ".deepsec", "deepsec.config.ts"),
      "export default {};\n",
    );
    const next = detectProject(dir);
    expect(next.hasDeepsecScaffold).toBe(true);
    expect(createPlan(next).actions).not.toContainEqual({
      type: "scaffold-deepsec",
    });
  });

  test("plans removal of the legacy wish and logo skills", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const legacyWish = join(dir, ".agents", "skills", "wish");
    mkdirSync(legacyWish, { recursive: true });
    writeFileSync(
      join(legacyWish, "SKILL.md"),
      "---\nname: wish\n---\n\n`bun scripts/wish-viz.mjs`\n",
    );
    const legacyLogo = join(dir, ".agents", "skills", "pzz-logo");
    mkdirSync(legacyLogo, { recursive: true });
    writeFileSync(
      join(legacyLogo, "SKILL.md"),
      "---\nname: pzz-logo\n---\n\nRun `bun run pzz:logo`.\n",
    );

    const info = detectProject(dir);
    expect(info.hasLegacyWishSkill).toBe(true);
    expect(info.hasLegacyLogoSkill).toBe(true);
    const plan = createPlan(info);
    expect(plan.actions).toContainEqual({ type: "remove-legacy-wish-skill" });
    expect(plan.actions).toContainEqual({ type: "remove-legacy-logo-skill" });
    expect(plan.actions).toContainEqual({
      type: "install-skills",
      skills: [...SKILLS],
    });
  });

  test("respects .wish.json settings", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, ".wish.json"), '{"viz":false}\n');

    let info = detectProject(dir);
    expect(info.wishConfig).toBe("ok");
    let plan = createPlan(info);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "write-wish-config" }),
    );

    writeFileSync(join(dir, ".wish.json"), '{"budget":25}\n');
    info = detectProject(dir);
    expect(info.wishConfig).toBe("no-viz");
    plan = createPlan(info);
    expect(plan.actions).toContainEqual({
      type: "write-wish-config",
      mode: "update",
    });

    writeFileSync(join(dir, ".wish.json"), "{\n");
    info = detectProject(dir);
    expect(info.wishConfig).toBe("invalid");
    plan = createPlan(info);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "write-wish-config" }),
    );
    expect(plan.warnings.join("\n")).toContain("not valid JSON");
  });

  test("notes existing locked proof directories", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    mkdirSync(join(dir, "bench"));

    const plan = createPlan(detectProject(dir));
    expect(plan.notes.join("\n")).toContain("WISH_LOCKED_PATHS");
  });

  test("treats a foreign commit-msg hook as a stable warning, not a repeated action", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
    writeFileSync(
      join(dir, ".git", "hooks", "commit-msg"),
      "#!/bin/sh\necho custom\n",
    );
    const plan = createPlan(detectProject(dir));
    expect(plan.actions).not.toContainEqual({ type: "install-wish-hook" });
    expect(plan.warnings.join("\n")).toContain("foreign commit-msg hook");
  });

  test("scaffolds the Vite+ tooling config and scripts when missing", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "write-vite-plus-config",
      file: VITE_PLUS_CONFIG_FILE,
    });
    for (const [name, command] of [
      ["check", "vp check"],
      ["lint", "vp lint"],
      ["format", "vp fmt"],
      ["format:check", "vp fmt --check"],
      ["typecheck", "vp check --no-fmt --no-lint"],
    ] as const) {
      expect(plan.actions).toContainEqual({
        type: "add-script",
        name,
        command,
      });
    }
    const config = renderVitePlusConfig();
    expect(config).toContain(PZZ_VITE_PLUS_MARKER);
    expect(config).toContain('from "vite-plus"');
    expect(config).toContain('".agents/**"');
    expect(config).toContain('".deepsec/**"');
    expect(config).toContain('".wish/**"');
    expect(config).toContain('"scripts/wish-*"');
    expect(config).toContain("typeAware: true");
    expect(config).toContain("typeCheck: true");
  });

  test("patches env.style into the generated Vite+ config for Vite apps", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "vite" },
      dependencies: { vite: "8" },
    });
    const plan = createPlan(detectProject(dir));
    expect(plan.actions).toContainEqual({
      type: "write-vite-plus-config",
      file: VITE_PLUS_CONFIG_FILE,
    });
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "vite",
      file: VITE_PLUS_CONFIG_FILE,
    });
  });

  test("warns but preserves an existing non-Vite+ Vite config", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "vite" },
      dependencies: { vite: "8" },
    });
    writeFileSync(
      join(dir, "vite.config.ts"),
      'import { defineConfig } from "vite";\nexport default defineConfig({});\n',
    );
    const info = detectProject(dir);
    expect(info.hasViteConfig).toBe(true);
    expect(info.hasVitePlusConfig).toBe(false);
    const plan = createPlan(info);
    expect(plan.actions).not.toContainEqual({
      type: "write-vite-plus-config",
      file: VITE_PLUS_CONFIG_FILE,
    });
    expect(plan.warnings.join("\n")).toContain("does not import vite-plus");
  });

  test("recognizes an existing Vite+ config", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "vite" },
      dependencies: { vite: "8" },
    });
    writeFileSync(
      join(dir, "vite.config.ts"),
      'import { defineConfig } from "vite-plus";\nexport default defineConfig({});\n',
    );
    const info = detectProject(dir);
    expect(info.hasVitePlusConfig).toBe(true);
    const plan = createPlan(info);
    expect(plan.actions).not.toContainEqual({
      type: "write-vite-plus-config",
      file: VITE_PLUS_CONFIG_FILE,
    });
    expect(plan.warnings.join("\n")).not.toContain("does not import vite-plus");
  });

  test("adds missing baseline gitignore entries without overwriting user entries", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, ".gitignore"), "custom/\nnode_modules/\n");
    const plan = createPlan(detectProject(dir));
    const action = plan.actions.find(
      (item): item is Extract<typeof item, { type: "append-gitignore" }> =>
        item.type === "append-gitignore",
    );
    expect(action?.entries).toContain("dist/");
    expect(action?.entries).toContain("lat.md/.cache/");
    expect(action?.entries).not.toContain("node_modules/");
    expect(action?.entries).not.toContain("custom/");
  });

  test("does not treat the generated Vite+ config as the framework Vite config in non-Vite projects", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, VITE_PLUS_CONFIG_FILE), renderVitePlusConfig());
    const info = detectProject(dir);
    expect(info.framework).toBe("unknown");
    expect(info.configFile).toBeNull();
    expect(info.hasViteConfig).toBe(true);
    expect(info.hasVitePlusConfig).toBe(true);
  });
});
