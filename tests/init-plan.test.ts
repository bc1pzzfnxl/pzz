import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  renderToolboxNotice,
  upsertManagedBlock,
} from "../scripts/lib/agents-notice.ts";
import {
  type AgentsTools,
  createPlan,
  detectProject,
  TEAR_DEPENDENCY,
} from "../scripts/lib/init-plan.ts";
import { renderLatPlugin } from "../scripts/lib/lat-plugin.ts";
import {
  INIT_SCRIPT,
  LOGO_SCRIPT,
  UPDATE_SCRIPT,
} from "../scripts/lib/scripts.ts";
import { installSkills, SKILLS } from "../scripts/lib/skills.ts";
import {
  ENV_STYLE_VERSION,
  LAT_VERSION,
  PORTLESS_VERSION,
  PZZ_PACKAGE,
  pzzVersion,
  TEAR_VERSION,
  TOOL_DEPENDENCIES,
} from "../scripts/lib/versions.ts";
import {
  appendWishAgents,
  appendWishGitignore,
  WISH_FILES,
  writeWishConfig,
  writeWishFiles,
} from "../scripts/lib/wish.ts";

const WISH_TARGETS = WISH_FILES.map((file) => file.target);

const dirs: string[] = [];
const options = {
  portless: true,
  lat: true,
  opencode: true,
  envStyle: true,
  writeConfig: true,
  agents: true,
  logo: false,
};

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-init-"));
  dirs.push(dir);
  return dir;
}

function writePackage(dir: string, pkg: Record<string, unknown>): void {
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2));
}

function fullTools(overrides: Partial<AgentsTools> = {}): AgentsTools {
  return {
    portless: true,
    lat: true,
    envStyle: true,
    tear: true,
    wish: true,
    deepsec: true,
    ...overrides,
  };
}

function writeCurrentNotice(dir: string, tools = fullTools()): void {
  const notice = renderToolboxNotice(
    { ...tools, logo: true },
    tools.wish ? "root" : "subdir",
  );
  const result = upsertManagedBlock("# AGENTS.md\n", notice, {
    title: "AGENTS.md",
  });
  writeFileSync(join(dir, "AGENTS.md"), result.content);
  if (tools.wish) appendWishAgents(dir, "AGENTS.md");
}

function writeCompleteProject(dir: string): void {
  writePackage(dir, {
    name: "app",
    scripts: {
      dev: "next dev",
      "dev:portless": "portless",
      "lat:init": "lat init",
      "lat:check": "lat check",
      "pzz:init": INIT_SCRIPT,
      "pzz:logo": LOGO_SCRIPT,
      "pzz:update": UPDATE_SCRIPT,
    },
    dependencies: { next: "16" },
    devDependencies: {
      [PZZ_PACKAGE]: "^0.1.0",
      portless: PORTLESS_VERSION,
      "lat.md": LAT_VERSION,
      "env.style": ENV_STYLE_VERSION,
      "@anomaly/tear": TEAR_VERSION,
    },
  });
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
  mkdirSync(join(dir, ".opencode", "plugins"), { recursive: true });
  writeFileSync(join(dir, ".opencode", "plugins", "lat.ts"), renderLatPlugin());
  installSkills(dir, [...SKILLS]);
  mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
  writeFileSync(
    join(dir, ".git", "hooks", "commit-msg"),
    "#!/bin/sh\n# wish-lock-check\n",
  );
  writeWishFiles(dir, WISH_TARGETS);
  appendWishGitignore(dir);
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

  test("detects existing setup", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: {
        dev: "vite",
        "dev:portless": "portless",
        "lat:check": "lat check",
      },
      devDependencies: { portless: "1", "lat.md": "1", "env.style": "1" },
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
    expect(info.agentFiles).toEqual(["AGENTS.md"]);
    expect(info.hasDocsAgents).toBe(true);
    expect(info.hasGit).toBe(true);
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

  test("lists both AGENTS.md and CLAUDE.md when both exist", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");
    writeFileSync(join(dir, "CLAUDE.md"), "# CLAUDE\n");
    const info = detectProject(dir);
    expect(info.agentFiles).toEqual(["AGENTS.md", "CLAUDE.md"]);
    expect(info.agentsFile).toBe("AGENTS.md");
  });
});

describe("createPlan", () => {
  test("plans the single-command setup for Next.js", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "next dev" },
      dependencies: { next: "16.0.0" },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir), options);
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
      ],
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
      type: "patch-env-style",
      framework: "next",
      file: "next.config.ts",
    });
    expect(plan.actions).toContainEqual(
      expect.objectContaining({ type: "upsert-agents" }),
    );
    expect(plan.notes.join("\n")).toContain("setup-matt-pocock-skills");
  });

  test("adds portless and lat.md even when config, script or data dir exists", () => {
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
    expect(info.hasLat).toBe(false);
    const plan = createPlan(info, {
      ...options,
      envStyle: false,
    });
    expect(plan.actions).toContainEqual({
      type: "add-dependencies",
      dependencies: [
        TOOL_DEPENDENCIES.portless,
        TOOL_DEPENDENCIES.lat,
        TEAR_DEPENDENCY,
      ],
    });
  });

  test("adds pzz itself when missing and skips bootstrap when present", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    let plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "bootstrap-pzz",
      dependency: `${PZZ_PACKAGE}@^${pzzVersion()}`,
    });

    writePackage(dir, {
      name: "app",
      devDependencies: { [PZZ_PACKAGE]: "^0.1.0" },
    });
    plan = createPlan(detectProject(dir), options);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "bootstrap-pzz" }),
    );
  });

  test("reconciles pzz scripts and preserves custom ones", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: {
        "pzz:init": "pzz init --no-lat",
        "pzz:update": `bun add -d ${PZZ_PACKAGE}@latest && pzz setup`,
      },
    });
    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "add-script",
      name: "pzz:logo",
      command: LOGO_SCRIPT,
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

  test("writes the managed notice matching the workspace and enabled tools", () => {
    const parent = temp();
    mkdirSync(join(parent, ".git"));
    const dir = join(parent, "apps", "site");
    mkdirSync(dir, { recursive: true });
    writePackage(dir, { name: "site" });

    const plan = createPlan(detectProject(dir), {
      ...options,
      lat: false,
      envStyle: false,
    });
    const action = plan.actions.find(
      (item): item is Extract<typeof item, { type: "upsert-agents" }> =>
        item.type === "upsert-agents",
    );
    expect(action?.workspace).toBe("subdir");
    expect(action?.tools).toEqual({
      portless: true,
      lat: false,
      envStyle: false,
      tear: true,
      wish: false,
      deepsec: false,
    });
    expect(plan.actions).toContainEqual({
      type: "install-skills",
      skills: SKILLS.filter(
        (skill) => skill !== "pzz-wish" && skill !== "pzz-deepsec",
      ),
    });
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "append-wish-agents" }),
    );

    const content = renderToolboxNotice(
      { ...(action?.tools as AgentsTools), logo: true },
      "subdir",
    );
    expect(content).toContain("pzz-portless");
    expect(content).toContain("pzz-tear");
    expect(content).not.toContain("pzz-wish");
    expect(content).not.toContain("pzz-deepsec");
    expect(content).not.toContain("pzz-env-style");
    expect(content).not.toContain("pzz-lat");
  });

  test("refreshes a stale notice and appends to a custom AGENTS.md", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n\nCustom rule.\n");
    const first = createPlan(detectProject(dir), options);
    expect(first.actions).toContainEqual(
      expect.objectContaining({ type: "upsert-agents" }),
    );
    expect(first.actions).toContainEqual({
      type: "append-wish-agents",
      file: "AGENTS.md",
    });

    // Simulate the applied notice only, keeping user text and adding Wish.
    const notice = renderToolboxNotice({ ...fullTools(), logo: true }, "root");
    const result = upsertManagedBlock("# AGENTS\n\nCustom rule.\n", notice);
    writeFileSync(join(dir, "AGENTS.md"), result.content);
    appendWishAgents(dir, "AGENTS.md");
    const second = createPlan(detectProject(dir), options);
    expect(second.actions).not.toContainEqual(
      expect.objectContaining({ type: "upsert-agents" }),
    );
    expect(second.actions).not.toContainEqual(
      expect.objectContaining({ type: "append-wish-agents" }),
    );
  });

  test("updates notices in both AGENTS.md and CLAUDE.md when present", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");
    writeFileSync(join(dir, "CLAUDE.md"), "# CLAUDE\n");
    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual(
      expect.objectContaining({ type: "upsert-agents" }),
    );
    expect(plan.actions).toContainEqual({
      type: "append-wish-agents",
      file: "AGENTS.md",
    });
    expect(plan.actions).toContainEqual({
      type: "append-wish-agents",
      file: "CLAUDE.md",
    });
  });

  test("leaves malformed AGENTS markers untouched and warns", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(
      join(dir, "AGENTS.md"),
      "<!-- pzz:begin v1 -->\nold\n<!-- pzz:begin v1 -->\n",
    );
    const plan = createPlan(detectProject(dir), options);
    expect(plan.warnings.join("\n")).toContain("markers");
  });

  test("migrates a legacy generated AGENTS.md and skips the stale edit", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const legacy = [
      "# AGENTS.md",
      "",
      "Repository-level guidance for agents. It adds to the global `AGENTS.md`.",
      "",
      "- This repo is managed by pzz. Use the matching `pzz-*` skill in `.agents/skills/` before acting on a tool; `pzz init` only adds missing files and never overwrites user work. Do not assume a disabled tool is installed.",
      "- Run the project's checks before finishing.",
      "",
    ].join("\n");
    writeFileSync(join(dir, "AGENTS.md"), legacy);
    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual(
      expect.objectContaining({ type: "upsert-agents" }),
    );
  });

  test("plans the Tear dependency when missing and skips it when present", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const onlyTear = {
      ...options,
      portless: false,
      lat: false,
      envStyle: false,
    };

    let info = detectProject(dir);
    expect(info.hasTear).toBe(false);
    let plan = createPlan(info, onlyTear);
    expect(plan.actions).toContainEqual({
      type: "add-dependencies",
      dependencies: [TEAR_DEPENDENCY],
    });

    writePackage(dir, {
      name: "app",
      devDependencies: { "@anomaly/tear": TEAR_VERSION },
    });
    info = detectProject(dir);
    expect(info.hasTear).toBe(true);
    plan = createPlan(info, onlyTear);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "add-dependencies" }),
    );
  });

  test("notes installed versions that differ from the tested pins", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      devDependencies: { portless: "^0.10.0", "lat.md": "0.13.14" },
    });
    const plan = createPlan(detectProject(dir), options);
    expect(plan.notes.join("\n")).toContain(
      `Installed portless version \`^0.10.0\` differs from the tested \`${PORTLESS_VERSION}\``,
    );
    expect(plan.notes.join("\n")).not.toContain("Installed lat.md");
  });

  test("warns when there is no dev script", () => {
    const dir = temp();
    writePackage(dir, { name: "app", dependencies: { next: "16" } });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).not.toContainEqual({
      type: "add-script",
      name: "dev:portless",
      command: "portless",
    });
    expect(plan.warnings.join("\n")).toContain("No `dev` script");
  });

  test("does not patch when config writing is off", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "next dev" },
      dependencies: { next: "16" },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir), {
      ...options,
      writeConfig: false,
    });
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "patch-env-style" }),
    );
    expect(plan.notes.join("\n")).toContain("withEnvStyles");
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

    const plan = createPlan(detectProject(dir), options);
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
    const plan = createPlan(detectProject(dir), options);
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

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).not.toContainEqual({ type: "git-init" });
  });

  test("patches env.style for Astro", () => {
    const dir = temp();
    writePackage(dir, { name: "app", dependencies: { astro: "7" } });
    writeFileSync(join(dir, "astro.config.mjs"), "export default {};\n");

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "astro",
      file: "astro.config.mjs",
    });
    expect(plan.warnings.join("\n")).not.toContain("Astro");
  });

  test("orders bootstrap and dependencies before git init and the notice last", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const plan = createPlan(detectProject(dir), options);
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
    expect(info.hasLatPlugin).toBe(true);
    expect(info.latPluginV1).toBe(false);
    expect(info.wishFilesToWrite).toEqual([]);
    expect(info.hasWishAgentsSection).toBe(true);
    expect(info.hasWishIgnore).toBe(true);
    expect(info.wishConfig).toBe("ok");
    expect(info.hasWishHook).toBe(true);
    expect(info.hasDeepsecScaffold).toBe(true);
    const plan = createPlan(info, options);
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

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "next",
      file: "next.config.ts",
    });
  });

  test("skips AGENTS notice and Wish section when agents are off", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const plan = createPlan(detectProject(dir), {
      ...options,
      agents: false,
    });
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "upsert-agents" }),
    );
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "append-wish-agents" }),
    );
    expect(plan.notes.join("\n")).not.toContain("--no-agents");
    expect(plan.actions).toContainEqual({
      type: "write-wish-files",
      files: WISH_TARGETS,
    });
    expect(plan.actions).toContainEqual({ type: "install-wish-hook" });
  });

  test("notes skipped Wish section only when a file exists", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");
    const plan = createPlan(detectProject(dir), {
      ...options,
      agents: false,
    });
    expect(plan.notes.join("\n")).toContain("--no-agents");
    expect(plan.notes.join("\n")).toContain("AGENTS.md");
  });

  test("plans a logo by default when public/ is empty", () => {
    const dir = temp();
    writePackage(dir, { name: "pzz-cms" });

    const plan = createPlan(detectProject(dir), { ...options, logo: true });
    expect(plan.actions).toContainEqual({
      type: "logo",
      name: "pzz-cms",
    });
  });

  test("skips logo generation when the badge and favicon exist", () => {
    const dir = temp();
    writePackage(dir, { name: "pzz-cms" });
    mkdirSync(join(dir, "public"), { recursive: true });
    for (const file of ["favicon.svg", "logo.svg"]) {
      writeFileSync(join(dir, "public", file), "<svg/>\n");
    }

    const plan = createPlan(detectProject(dir), { ...options, logo: true });
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "logo" }),
    );
    expect(plan.notes.join("\n")).toContain("already exist");
  });

  test("ignores typographic exports when the badge is missing", () => {
    const dir = temp();
    writePackage(dir, { name: "pzz-cms" });
    mkdirSync(join(dir, "public"), { recursive: true });
    for (const file of ["favicon.svg", "logo-pixel.svg", "logo-soft.svg"]) {
      writeFileSync(join(dir, "public", file), "<svg/>\n");
    }

    const plan = createPlan(detectProject(dir), { ...options, logo: true });
    expect(plan.actions).toContainEqual({
      type: "logo",
      name: "pzz-cms",
    });
  });

  test("plans the OpenCode 2 lat plugin", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({ type: "write-lat-plugin" });
  });

  test("skips the lat plugin when disabled", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const plan = createPlan(detectProject(dir), {
      ...options,
      opencode: false,
    });
    expect(plan.actions).not.toContainEqual({ type: "write-lat-plugin" });
  });

  test("replaces an OpenCode 1 lat plugin", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    mkdirSync(join(dir, ".opencode", "plugins"), { recursive: true });
    writeFileSync(
      join(dir, ".opencode", "plugins", "lat.ts"),
      [
        'import { type Plugin, tool } from "@opencode-ai/plugin"',
        "export const LatPlugin: Plugin = async () => ({})",
        "",
      ].join("\n"),
    );

    const info = detectProject(dir);
    expect(info.latPluginV1).toBe(true);
    const plan = createPlan(info, options);
    expect(plan.actions).toContainEqual({ type: "write-lat-plugin" });
    expect(plan.notes.join("\n")).toContain("OpenCode 1 plugin");
  });

  test("keeps the lat plugin when lat is off", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    mkdirSync(join(dir, ".opencode", "plugins"), { recursive: true });
    writeFileSync(
      join(dir, ".opencode", "plugins", "lat.ts"),
      'import { type Plugin } from "@opencode-ai/plugin"\n',
    );

    const plan = createPlan(detectProject(dir), { ...options, lat: false });
    expect(plan.actions).not.toContainEqual({ type: "write-lat-plugin" });
    expect(plan.notes.join("\n")).toContain("does not load in OpenCode 2");
  });

  test("plans the vendored Wish kit by default", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const info = detectProject(dir);
    expect(info.wishFilesToWrite).toEqual(WISH_TARGETS);
    expect(info.agentsFile).toBeNull();
    expect(info.wishConfig).toBe("missing");
    expect(info.hasWishIgnore).toBe(false);
    expect(info.hasWishHook).toBe(false);
    expect(info.canInstallWish).toBe(true);

    const plan = createPlan(info, options);
    expect(plan.actions).toContainEqual({
      type: "write-wish-files",
      files: WISH_TARGETS,
    });
    expect(plan.actions).toContainEqual(
      expect.objectContaining({ type: "upsert-agents" }),
    );
    expect(plan.actions).toContainEqual({
      type: "append-wish-agents",
      file: "AGENTS.md",
    });
    expect(plan.actions).toContainEqual({ type: "append-wish-gitignore" });
    expect(plan.actions).toContainEqual({
      type: "write-wish-config",
      mode: "create",
    });
    expect(plan.actions).toContainEqual({ type: "install-wish-hook" });
    const types = plan.actions.map((action) => action.type);
    expect(types.indexOf("add-dependencies")).toBeLessThan(
      types.indexOf("git-init"),
    );
    expect(types.indexOf("git-init")).toBeLessThan(
      types.indexOf("install-wish-hook"),
    );
    expect(types.indexOf("upsert-agents")).toBeLessThan(
      types.indexOf("append-wish-agents"),
    );
  });

  test("adds the Wish section to an existing AGENTS.md once", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "append-wish-agents",
      file: "AGENTS.md",
    });

    appendWishAgents(dir, "AGENTS.md");
    const next = createPlan(detectProject(dir), options);
    expect(next.actions).not.toContainEqual(
      expect.objectContaining({ type: "append-wish-agents" }),
    );
  });

  test("adds the Wish section to CLAUDE.md when it is the agent file", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, "CLAUDE.md"), "# CLAUDE\n");

    const info = detectProject(dir);
    expect(info.agentsFile).toBe("CLAUDE.md");
    expect(info.agentFiles).toEqual(["CLAUDE.md"]);
    const plan = createPlan(info, options);
    expect(plan.actions).toContainEqual({
      type: "append-wish-agents",
      file: "CLAUDE.md",
    });
  });

  test("rewrites only stale Wish files", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeWishFiles(dir, WISH_TARGETS);
    writeFileSync(join(dir, "scripts", "wish-viz.mjs"), "// stale\n");

    const plain = createPlan(detectProject(dir), {
      ...options,
      portless: false,
      lat: false,
      envStyle: false,
    });
    expect(plain.actions).toContainEqual({
      type: "write-wish-files",
      files: ["scripts/wish-viz.mjs"],
    });
  });

  test("plans the Deepsec scaffold until deepsec.config.ts exists", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const info = detectProject(dir);
    expect(info.hasDeepsecScaffold).toBe(false);
    expect(info.canInstallDeepsec).toBe(true);
    const plan = createPlan(info, options);
    expect(plan.actions).toContainEqual({ type: "scaffold-deepsec" });

    mkdirSync(join(dir, ".deepsec"), { recursive: true });
    writeFileSync(
      join(dir, ".deepsec", "deepsec.config.ts"),
      "export default {};\n",
    );
    const next = detectProject(dir);
    expect(next.hasDeepsecScaffold).toBe(true);
    const nextPlan = createPlan(next, options);
    expect(nextPlan.actions).not.toContainEqual({
      type: "scaffold-deepsec",
    });
  });

  test("skips Deepsec and repo-level skills in a workspace subdirectory", () => {
    const parent = temp();
    mkdirSync(join(parent, ".git"));
    const dir = join(parent, "apps", "site");
    mkdirSync(dir, { recursive: true });
    writePackage(dir, { name: "site" });

    const info = detectProject(dir);
    expect(info.canInstallDeepsec).toBe(false);
    const plan = createPlan(info, options);
    expect(plan.actions).not.toContainEqual({ type: "scaffold-deepsec" });
    expect(plan.notes.join("\n")).toContain("Deepsec is repo-level");
  });

  test("plans removal of the legacy wish skill", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    const legacy = join(dir, ".agents", "skills", "wish");
    mkdirSync(legacy, { recursive: true });
    writeFileSync(
      join(legacy, "SKILL.md"),
      "---\nname: wish\n---\n\n`bun scripts/wish-viz.mjs`\n",
    );

    const info = detectProject(dir);
    expect(info.hasLegacyWishSkill).toBe(true);
    const plan = createPlan(info, options);
    expect(plan.actions).toContainEqual({ type: "remove-legacy-wish-skill" });
  });

  test("removes stale unmodified repo-level skills in a subdir and warns on modified ones", () => {
    const parent = temp();
    mkdirSync(join(parent, ".git"));
    const dir = join(parent, "apps", "site");
    mkdirSync(dir, { recursive: true });
    writePackage(dir, { name: "site" });
    installSkills(dir, ["pzz-wish", "pzz-deepsec"]);
    writeFileSync(
      join(dir, ".agents", "skills", "pzz-deepsec", "SKILL.md"),
      "custom\n",
    );
    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "remove-stale-skills",
      skills: ["pzz-wish"],
    });
    expect(plan.warnings.join("\n")).toContain("pzz-deepsec");
  });

  test("respects .wish.json settings", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    writeFileSync(join(dir, ".wish.json"), '{"viz":false}\n');

    let info = detectProject(dir);
    expect(info.wishConfig).toBe("ok");
    let plan = createPlan(info, options);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "write-wish-config" }),
    );

    writeFileSync(join(dir, ".wish.json"), '{"budget":25}\n');
    info = detectProject(dir);
    expect(info.wishConfig).toBe("no-viz");
    plan = createPlan(info, options);
    expect(plan.actions).toContainEqual({
      type: "write-wish-config",
      mode: "update",
    });

    writeFileSync(join(dir, ".wish.json"), "{\n");
    info = detectProject(dir);
    expect(info.wishConfig).toBe("invalid");
    plan = createPlan(info, options);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "write-wish-config" }),
    );
    expect(plan.warnings.join("\n")).toContain("not valid JSON");
  });

  test("notes existing locked proof directories", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    mkdirSync(join(dir, "bench"));

    const plan = createPlan(detectProject(dir), options);
    expect(plan.notes.join("\n")).toContain("WISH_LOCKED_PATHS");
  });

  test("skips Wish in a workspace subdirectory", () => {
    const parent = temp();
    mkdirSync(join(parent, ".git"));
    const dir = join(parent, "apps", "site");
    mkdirSync(dir, { recursive: true });
    writePackage(dir, { name: "site" });

    const info = detectProject(dir);
    expect(info.canInstallWish).toBe(false);
    const plan = createPlan(info, options);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "write-wish-files" }),
    );
    expect(plan.actions).not.toContainEqual({ type: "install-wish-hook" });
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "append-wish-agents" }),
    );
    expect(plan.notes.join("\n")).toContain("repo-level");
  });

  test("treats a foreign commit-msg hook as a stable warning, not a repeated action", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });
    mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
    writeFileSync(
      join(dir, ".git", "hooks", "commit-msg"),
      "#!/bin/sh\necho custom\n",
    );
    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).not.toContainEqual({ type: "install-wish-hook" });
    expect(plan.warnings.join("\n")).toContain("foreign commit-msg hook");
  });

  test("does not report env.style as added when it was already installed", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "vite" },
      dependencies: { vite: "8" },
      devDependencies: { "env.style": ENV_STYLE_VERSION },
    });
    writeFileSync(join(dir, "vite.config.ts"), "export default {};\n");
    const plan = createPlan(detectProject(dir), {
      ...options,
      writeConfig: false,
    });
    expect(plan.notes.join("\n")).toContain("env.style is installed.");
    expect(plan.notes.join("\n")).not.toContain("env.style added.");
  });
});
