import { describe, expect, test } from "bun:test";
import { renderLatPlugin } from "../scripts/lib/lat-plugin.ts";

describe("renderLatPlugin", () => {
  const source = renderLatPlugin();

  test("targets the OpenCode 2 plugin API", () => {
    expect(source).toContain('from "@opencode/plugin"');
    expect(source).toContain("Plugin.define({");
    expect(source).toContain('id: "lat.md"');
  });

  test("never uses the OpenCode 1 package", () => {
    expect(source).not.toContain("@opencode-ai/plugin");
    expect(source).not.toContain("export const LatPlugin");
    expect(source).not.toContain("hooks:");
  });

  test("resolves bun and the CLI at load time", () => {
    expect(source).toContain("process.execPath");
    expect(source).toContain("node_modules");
    expect(source).toContain("lat.md");
    expect(source).toContain('Bun.resolveSync("lat.md/package.json", root)');
    expect(source).toContain("const parent = dirname(current)");
    expect(source).not.toMatch(/[A-Za-z]:\\/);
    expect(source).not.toContain("scoop");
  });

  test("does not block the event loop with synchronous child processes", () => {
    expect(source).not.toContain("execFileSync");
    expect(source).not.toContain("sync: (args");
    expect(source).not.toContain("lat.sync(");
    expect(source).toContain('await lat.spawn(["check"])');
    expect(source).toContain("await execFileAsync(");
  });

  test("runs from the project location", () => {
    expect(source).toContain("ctx.location.directory");
    expect(source).not.toContain("process.cwd()");
  });

  test("registers the six lat tools", () => {
    for (const name of [
      "lat_search",
      "lat_section",
      "lat_locate",
      "lat_check",
      "lat_expand",
      "lat_refs",
    ]) {
      expect(source).toContain(`name: "${name}"`);
    }
  });

  test("subscribes to session.idle instead of a V1 hook", () => {
    expect(source).toContain('types: ["session.idle"]');
    expect(source).toContain("controller.abort()");
  });

  test("keeps listening after a clean session.idle", () => {
    expect(source).toContain("if (!checkFailed && !needsSync) continue");
    expect(source).not.toContain("if (!checkFailed && !needsSync) return");
  });
});
