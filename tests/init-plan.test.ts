import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createPlan,
  detectProject,
  renderAgentsFile,
  TEAR_DEPENDENCY,
} from "../scripts/lib/init-plan.ts";
import { renderLatPlugin } from "../scripts/lib/lat-plugin.ts";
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
    expect(info.hasDocsAgents).toBe(true);
    expect(info.hasGit).toBe(true);
  });
});

describe("createPlan", () => {
  test("plans Next.js setup", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: { dev: "next dev" },
      dependencies: { next: "16.0.0" },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "add-dependencies",
      dependencies: ["portless", "lat.md", "env.style", TEAR_DEPENDENCY],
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
      expect.objectContaining({ type: "write-agents" }),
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
      dependencies: ["portless", "lat.md", TEAR_DEPENDENCY],
    });
  });

  test("writes AGENTS.md matching the workspace and enabled tools", () => {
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
      (item): item is Extract<typeof item, { type: "write-agents" }> =>
        item.type === "write-agents",
    );
    expect(action?.tools).toEqual({
      portless: true,
      lat: false,
      envStyle: false,
      wish: false,
      deepsec: false,
      tear: true,
    });

    const content = renderAgentsFile(action?.tools);
    expect(content).toContain("portless");
    expect(content).toContain("Tear: when");
    expect(content).not.toContain("## Wish programming");
    expect(content).not.toContain("env.style: when");
    expect(content).not.toContain("lat.md: when");
    expect(content).not.toContain("Deepsec:");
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
      devDependencies: { "@anomaly/tear": "0.4.0" },
    });
    info = detectProject(dir);
    expect(info.hasTear).toBe(true);
    plan = createPlan(info, onlyTear);
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "add-dependencies" }),
    );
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

  test("is idempotent when everything exists", () => {
    const dir = temp();
    writePackage(dir, {
      name: "app",
      scripts: {
        dev: "next dev",
        "dev:portless": "portless",
        "lat:init": "lat init",
        "lat:check": "lat check",
      },
      dependencies: { next: "16" },
      devDependencies: {
        portless: "1",
        "lat.md": "1",
        "env.style": "1",
        "@anomaly/tear": "0.4.0",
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
    writeFileSync(
      join(dir, ".opencode", "plugins", "lat.ts"),
      renderLatPlugin(),
    );
    mkdirSync(join(dir, ".git"));
    writeFileSync(join(dir, "AGENTS.md"), "# AGENTS\n");
    mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
    writeFileSync(
      join(dir, ".git", "hooks", "commit-msg"),
      "#!/bin/sh\n# wish-lock-check\n",
    );
    writeWishFiles(dir, WISH_TARGETS);
    appendWishAgents(dir, "AGENTS.md");
    appendWishGitignore(dir);
    writeWishConfig(dir);
    mkdirSync(join(dir, ".deepsec"));
    writeFileSync(
      join(dir, ".deepsec", "deepsec.config.ts"),
      "export default {};\n",
    );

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
      devDependencies: { "env.style": "1" },
    });
    writeFileSync(join(dir, "next.config.ts"), "export default {};\n");

    const plan = createPlan(detectProject(dir), options);
    expect(plan.actions).toContainEqual({
      type: "patch-env-style",
      framework: "next",
      file: "next.config.ts",
    });
  });

  test("skips AGENTS.md when disabled", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const plan = createPlan(detectProject(dir), {
      ...options,
      agents: false,
    });
    expect(plan.actions).not.toContainEqual({ type: "write-agents" });
  });

  test("plans a logo when requested and public/ is empty", () => {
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

  test("generates the missing logos when only a favicon exists", () => {
    const dir = temp();
    writePackage(dir, { name: "pzz-cms" });
    mkdirSync(join(dir, "public"), { recursive: true });
    writeFileSync(join(dir, "public", "favicon.svg"), "<svg/>\n");

    const plan = createPlan(detectProject(dir), { ...options, logo: true });
    expect(plan.actions).toContainEqual({
      type: "logo",
      name: "pzz-cms",
    });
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
      expect.objectContaining({ type: "write-agents" }),
    );
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "append-wish-agents" }),
    );
    expect(plan.actions).toContainEqual({ type: "append-wish-gitignore" });
    expect(plan.actions).toContainEqual({
      type: "write-wish-config",
      mode: "create",
    });
    expect(plan.actions).toContainEqual({ type: "install-wish-hook" });
    const types = plan.actions.map((action) => action.type);
    expect(types.indexOf("git-init")).toBeLessThan(
      types.indexOf("install-wish-hook"),
    );
    expect(types.indexOf("write-agents")).toBeLessThan(
      types.indexOf("write-wish-files"),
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
    expect(plan.actions).not.toContainEqual({ type: "write-agents" });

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
    const plan = createPlan(info, options);
    expect(plan.actions).toContainEqual({
      type: "append-wish-agents",
      file: "CLAUDE.md",
    });
    expect(plan.actions).not.toContainEqual({ type: "write-agents" });
  });

  test("skips the Wish AGENTS section when agents are off", () => {
    const dir = temp();
    writePackage(dir, { name: "app" });

    const plan = createPlan(detectProject(dir), {
      ...options,
      agents: false,
    });
    expect(plan.actions).not.toContainEqual({ type: "write-agents" });
    expect(plan.actions).not.toContainEqual(
      expect.objectContaining({ type: "append-wish-agents" }),
    );
    expect(plan.notes.join("\n")).toContain("--no-agents");
    expect(plan.actions).toContainEqual({
      type: "write-wish-files",
      files: WISH_TARGETS,
    });
    expect(plan.actions).toContainEqual({ type: "install-wish-hook" });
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
    expect(nextPlan.actions).not.toContainEqual({ type: "scaffold-deepsec" });
  });

  test("skips Deepsec in a workspace subdirectory", () => {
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
    expect(plan.notes.join("\n")).toContain("repo-level");
  });
});

test("renderAgentsFile stays a pointer", () => {
  const content = renderAgentsFile();
  expect(content).toContain("adds to the global `AGENTS.md`");
  expect(content).toContain("pzz init");
  expect(content).toContain("Astro");
  expect(content).toContain("vite.plugins");
  expect(content).toContain("## Wish programming");
  expect(content).toContain("deepsec");
  expect(content).toContain("Tear:");
  expect(content).not.toContain("## Toolbox");
});
