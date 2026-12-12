import { describe, expect, test } from "bun:test";
import {
  envStyleSnippet,
  patchAstroConfig,
  patchNextConfig,
  patchViteConfig,
} from "../scripts/lib/env-style.ts";

describe("patchNextConfig", () => {
  test("wraps an object default export", () => {
    const result = patchNextConfig(
      "export default { reactStrictMode: true };\n",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(true);
    expect(result.code).toContain('from "env.style"');
    expect(result.code).toContain("withEnvStyles({");
  });

  test("wraps an identifier default export", () => {
    const result = patchNextConfig(
      "const nextConfig = { reactStrictMode: true };\nexport default nextConfig;\n",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toContain("withEnvStyles(nextConfig)");
  });

  test("leaves an already wrapped config alone", () => {
    const input = [
      'import { withEnvStyles } from "env.style";',
      "const nextConfig = {};",
      "export default withEnvStyles(nextConfig);",
      "",
    ].join("\n");
    const result = patchNextConfig(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(false);
    expect(result.code).toBe(input);
  });

  test("refuses a function config", () => {
    const result = patchNextConfig("export default async () => ({});\n");
    expect(result.ok).toBe(false);
  });

  test("refuses CommonJS", () => {
    const result = patchNextConfig("module.exports = {};\n");
    expect(result.ok).toBe(false);
  });

  test("fails on invalid code", () => {
    const result = patchNextConfig("export default {\n");
    expect(result.ok).toBe(false);
  });
});

describe("patchAstroConfig", () => {
  test("adds envStyle to an existing vite.plugins array", () => {
    const input = [
      'import { defineConfig } from "astro/config";',
      'import tailwindcss from "@tailwindcss/vite";',
      'export default defineConfig({ output: "server", vite: { plugins: [tailwindcss()] } });',
      "",
    ].join("\n");
    const result = patchAstroConfig(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(true);
    expect(result.code).toContain('import { envStyle } from "env.style/vite";');
    expect(result.code).toContain("plugins: [tailwindcss(), envStyle()]");
  });

  test("creates vite.plugins when missing", () => {
    const result = patchAstroConfig(
      'import { defineConfig } from "astro/config";\nexport default defineConfig({ site: "x" });\n',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(true);
    expect(result.code).toContain("envStyle()");
    expect(result.code).toContain("vite:");
  });

  test("leaves an already configured file alone", () => {
    const input = [
      'import { envStyle } from "env.style/vite";',
      "export default { vite: { plugins: [envStyle()] } };",
      "",
    ].join("\n");
    const result = patchAstroConfig(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(false);
    expect(result.code).toBe(input);
  });

  test("refuses an identifier config", () => {
    const result = patchAstroConfig(
      "const config = { vite: {} };\nexport default config;\n",
    );
    expect(result.ok).toBe(false);
  });

  test("refuses a function config", () => {
    const result = patchAstroConfig(
      "export default async () => ({ vite: {} });\n",
    );
    expect(result.ok).toBe(false);
  });

  test("fails on invalid code", () => {
    expect(patchAstroConfig("export default {\n").ok).toBe(false);
  });
});

describe("envStyleSnippet", () => {
  test("shows the Astro vite.plugins form", () => {
    const snippet = envStyleSnippet("astro");
    expect(snippet).toContain('import { defineConfig } from "astro/config";');
    expect(snippet).toContain("vite: { plugins: [envStyle()] }");
  });
});

describe("patchViteConfig", () => {
  test("adds the plugin to defineConfig", () => {
    const result = patchViteConfig(
      'import { defineConfig } from "vite";\nexport default defineConfig({ plugins: [] });\n',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(true);
    expect(result.code).toContain('from "env.style/vite"');
    expect(result.code).toContain("envStyle()");
  });

  test("adds the plugin to an identifier config", () => {
    const result = patchViteConfig(
      "const config = { plugins: [] };\nexport default config;\n",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toContain("envStyle()");
  });

  test("leaves an already configured file alone", () => {
    const input = [
      'import { envStyle } from "env.style/vite";',
      "export default { plugins: [envStyle()] };",
      "",
    ].join("\n");
    const result = patchViteConfig(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(false);
  });

  test("fails on a function config", () => {
    const result = patchViteConfig("export default () => ({ plugins: [] });\n");
    expect(result.ok).toBe(false);
  });
});
