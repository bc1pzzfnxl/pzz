import { describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Network end-to-end check. Run after publishing a release:
 *   PZZ_E2E=1 bun test tests/e2e.test.ts
 * It installs the published package into a fresh project and runs the full
 * single-command flow, update flow, and idempotence check.
 */
const e2eTest = process.env.PZZ_E2E === "1" ? test : test.skip;

describe("published e2e", () => {
  e2eTest(
    "fresh project: init, idempotence, update",
    () => {
      const dir = mkdtempSync(join(tmpdir(), "pzz-e2e-"));
      try {
        writeFileSync(
          join(dir, "package.json"),
          JSON.stringify(
            {
              name: "pzz-e2e",
              private: true,
              scripts: { dev: "bun --version" },
            },
            null,
            2,
          ),
        );
        const init = Bun.spawnSync(["bunx", "@bc1pzzfnxl/pzz@latest", "init"], {
          cwd: dir,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 240_000,
        });
        expect(init.exitCode).toBe(0);
        expect(existsSync(join(dir, "AGENTS.md"))).toBe(true);
        expect(existsSync(join(dir, "lat.md"))).toBe(true);
        expect(existsSync(join(dir, ".opencode", "plugins", "lat.ts"))).toBe(
          false,
        );
        expect(readFileSync(join(dir, "vite.config.ts"), "utf8")).toContain(
          'from "vite-plus"',
        );
        expect(existsSync(join(dir, "CLAUDE.md"))).toBe(false);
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
        const agents = readFileSync(join(dir, "AGENTS.md"), "utf8");
        expect(agents).toContain("<!-- pzz:begin v1 -->");
        expect(agents).toContain("## Wish programming");
        expect(agents).toContain(".agents/skills/pzz-tla/SKILL.md");
        expect(
          existsSync(
            join(dir, ".agents", "skills", "pzz-tla", "statechart.ts"),
          ),
        ).toBe(true);
        expect(
          existsSync(join(dir, ".agents", "skills", "pzz-audit", "SKILL.md")),
        ).toBe(true);
        expect(existsSync(join(dir, ".agents", "skills", "pzz-deepsec"))).toBe(
          false,
        );
        const pkg = JSON.parse(
          readFileSync(join(dir, "package.json"), "utf8"),
        ) as {
          devDependencies: Record<string, string>;
          scripts: Record<string, string>;
        };
        expect(pkg.scripts["pzz:logo"]).toBeUndefined();
        expect(pkg.devDependencies.portless).toBe("0.19.0");
        expect(pkg.devDependencies["lat.md"]).toBe("0.13.14");
        expect(pkg.devDependencies["env.style"]).toBe("1.0.1");
        expect(pkg.devDependencies["@anomaly/tear"]).toBe("0.4.0");
        expect(pkg.devDependencies.tla).toBe("0.0.24");
        expect(pkg.devDependencies["vite-plus"]).toBe("1.12.0");
        expect(pkg.scripts.check).toBe("vp check");

        const again = Bun.spawnSync(["bun", "run", "pzz:init"], {
          cwd: dir,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 120_000,
        });
        expect(again.exitCode).toBe(0);
        expect(again.stdout.toString()).not.toContain("  + ");

        const update = Bun.spawnSync(["bun", "run", "pzz:update"], {
          cwd: dir,
          stdin: "ignore",
          stdout: "pipe",
          stderr: "pipe",
          timeout: 240_000,
        });
        expect(update.exitCode).toBe(0);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
    300_000,
  );
});
