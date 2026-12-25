import { afterEach, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const REPO = resolve(import.meta.dir, "..");
const CLI = join(REPO, "scripts", "cli.ts");
const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-cli-"));
  dirs.push(dir);
  return dir;
}

function cli(args: string[], cwd = REPO) {
  return Bun.spawnSync([process.execPath, CLI, ...args], {
    cwd,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("pzz cli", () => {
  test("prints the package version", () => {
    const pkg = JSON.parse(
      readFileSync(join(REPO, "package.json"), "utf8"),
    ) as { version: string };
    for (const flag of ["--version", "-v", "version"]) {
      const result = cli([flag]);
      expect(result.exitCode).toBe(0);
      expect(result.stdout.toString().trim()).toBe(pkg.version);
    }
  });

  test("lists the single-command flow in help", () => {
    const result = cli(["help"]);
    expect(result.exitCode).toBe(0);
    const out = result.stdout.toString();
    expect(out).toContain("init [dir]");
    expect(out).toContain("dev-test [dir]");
    expect(out).toContain("update [dir]");
    expect(out).toContain("setup [dir]");
    expect(out).not.toContain("logo");
    expect(out).toContain("--version");
  });

  test("rejects unknown commands", () => {
    const result = cli(["nope"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain('unknown command "nope"');
  });

  test("refuses to mutate the pzz repository itself", () => {
    for (const command of ["init", "setup", "update"]) {
      const result = cli([command, REPO, "--dry-run"]);
      expect(result.exitCode).toBe(1);
      expect(result.stderr.toString()).toContain(
        "run it from a target project",
      );
    }
  });

  test("init dry-run plans the full toolbox without writing", () => {
    const dir = temp();
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo", private: true }, null, 2),
    );
    const result = cli(["init", dir, "--dry-run"]);
    expect(result.exitCode).toBe(0);
    const out = result.stdout.toString();
    expect(out).toContain("bun add -d @bc1pzzfnxl/pzz@^");
    expect(out).toContain(
      "bun add -d -E portless@0.19.0 lat.md@0.13.14 env.style@1.0.1 @anomaly/tear@0.4.0 tla@0.0.24 vite-plus@1.12.0",
    );
    expect(out).toContain("scripts.pzz:init");
    expect(out).toContain("scripts.pzz:update");
    expect(out).toContain("bun run dev:portless");
    expect(out).toContain("write vite.config.ts (vite-plus)");
    expect(out).toContain('scripts.check = "vp check"');
    expect(out).toContain('scripts.lint = "vp lint"');
    expect(out).toContain('scripts.format = "vp fmt"');
    expect(out).toContain('scripts.typecheck = "vp check --no-fmt --no-lint"');
    expect(out).toContain("install .agents/skills/");
    expect(out).toContain("scaffold .deepsec with deepsec@2.3.16");
    expect(out).not.toContain("logo");
    expect(out).toContain("update the managed pzz notice");
    expect(out).toContain("dry run: no files changed.");
    expect(existsSync(join(dir, "AGENTS.md"))).toBe(false);
    expect(existsSync(join(dir, ".git"))).toBe(false);
    expect(existsSync(join(dir, ".agents"))).toBe(false);
    expect(existsSync(join(dir, "public"))).toBe(false);
  });

  test("init dry-run previews the generated Vite+ config before env.style", () => {
    const dir = temp();
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify(
        {
          name: "demo",
          private: true,
          scripts: { dev: "vite" },
          dependencies: { vite: "8" },
        },
        null,
        2,
      ),
    );
    const result = cli(["init", dir, "--dry-run"]);
    expect(result.exitCode).toBe(0);
    const out = result.stdout.toString();
    expect(out).toContain("write vite.config.ts (vite-plus)");
    expect(out).toContain("patch vite.config.ts (env.style)");
    expect(out).toContain("env.style/vite");
    expect(existsSync(join(dir, "vite.config.ts"))).toBe(false);
  });

  test("setup is a deprecated alias of init", () => {
    const dir = temp();
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo", private: true }, null, 2),
    );
    const result = cli(["setup", dir, "--dry-run"]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr.toString()).toContain(
      "`pzz setup` is a deprecated alias for `pzz init`",
    );
    expect(result.stdout.toString()).toContain("update the managed pzz notice");
    expect(existsSync(join(dir, "AGENTS.md"))).toBe(false);
  });

  test("dev-test prints help and rejects a project without a dev script", () => {
    const help = cli(["dev-test", "--help"]);
    expect(help.exitCode).toBe(0);
    expect(help.stdout.toString()).toContain("Usage: pzz dev-test [dir]");
    expect(help.stdout.toString()).toContain("DEV_TEST_EXPECT");

    const dir = temp();
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo", private: true }, null, 2),
    );
    const result = cli(["dev-test", dir]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain("No `dev` script");
  });

  test("update dry-run shows the single update command", () => {
    const dir = temp();
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo", private: true }, null, 2),
    );
    const before = readFileSync(join(dir, "package.json"), "utf8");
    const result = cli(["update", dir, "--dry-run"]);
    expect(result.exitCode).toBe(0);
    const out = result.stdout.toString();
    expect(out).toContain("bun add -d @bc1pzzfnxl/pzz@latest");
    expect(out).toContain("bun run pzz:init");
    expect(out).toContain("dry run: no files changed.");
    expect(readFileSync(join(dir, "package.json"), "utf8")).toBe(before);
  });

  test("removed logo command is rejected", () => {
    const result = cli(["logo", "demo"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain('unknown command "logo"');
  });

  test("removed tool-selection and logo flags are rejected by init", () => {
    const dir = temp();
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name: "demo", private: true }, null, 2),
    );
    for (const flag of [
      "--logo",
      "--no-logo",
      "--no-portless",
      "--no-lat",
      "--no-opencode",
      "--no-env-style",
      "--no-write-config",
      "--no-agents",
      "--yes",
    ]) {
      const result = cli(["init", dir, flag, "--dry-run"]);
      expect(result.exitCode).toBe(1);
      expect(result.stderr.toString()).toContain(`unknown option ${flag}`);
    }
  });
});
