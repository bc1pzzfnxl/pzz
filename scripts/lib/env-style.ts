import { builders, generateCode, parseModule } from "magicast";
import {
  addVitePlugin,
  findVitePluginCall,
  getDefaultExportOptions,
} from "magicast/helpers";

export type PatchResult =
  | { ok: true; changed: boolean; code: string }
  | { ok: false; reason: string };

function failure(error: unknown): PatchResult {
  return {
    ok: false,
    reason: error instanceof Error ? error.message : String(error),
  };
}

function finish(code: string, original: string): string {
  return original.endsWith("\n") && !code.endsWith("\n") ? `${code}\n` : code;
}

export function patchNextConfig(code: string): PatchResult {
  try {
    const mod = parseModule(code);
    const original = mod.exports.default;
    if (!original) {
      return { ok: false, reason: "no default export found" };
    }
    if (
      original.$type === "function-expression" ||
      original.$type === "arrow-function-expression"
    ) {
      return {
        ok: false,
        reason:
          "function configs are not supported; add withEnvStyles manually",
      };
    }
    if (
      original.$type === "function-call" &&
      original.$callee === "withEnvStyles"
    ) {
      return { ok: true, changed: false, code };
    }

    const existing = mod.imports.$items.find(
      (item) => item.from === "env.style" && item.imported === "withEnvStyles",
    );
    const local = existing?.local ?? "withEnvStyles";
    if (!existing) {
      mod.imports.$prepend({
        from: "env.style",
        imported: "withEnvStyles",
        local,
      });
    }
    mod.exports.default = builders.functionCall(local, original);
    return {
      ok: true,
      changed: true,
      code: finish(generateCode(mod).code, code),
    };
  } catch (error) {
    return failure(error);
  }
}

export function patchViteConfig(code: string): PatchResult {
  try {
    const mod = parseModule(code);
    const original = mod.exports.default;
    if (!original) {
      return { ok: false, reason: "no default export found" };
    }
    const options =
      original.$type === "function-call" ? original.$args[0] : original;
    if (
      options?.$type === "function-expression" ||
      options?.$type === "arrow-function-expression"
    ) {
      return {
        ok: false,
        reason: "function configs are not supported; add envStyle manually",
      };
    }
    const existing = findVitePluginCall(mod, {
      from: "env.style/vite",
      imported: "envStyle",
    });
    if (existing) {
      return { ok: true, changed: false, code };
    }
    addVitePlugin(mod, {
      from: "env.style/vite",
      imported: "envStyle",
      constructor: "envStyle",
    });
    return {
      ok: true,
      changed: true,
      code: finish(generateCode(mod).code, code),
    };
  } catch (error) {
    return failure(error);
  }
}

export function patchAstroConfig(code: string): PatchResult {
  try {
    const mod = parseModule(code);
    if (!mod.exports.default) {
      return { ok: false, reason: "no default export found" };
    }
    const config = getDefaultExportOptions(mod);
    const type = (config as { $type?: string }).$type;
    if (type === "identifier") {
      return {
        ok: false,
        reason:
          "identifier configs are not supported; add envStyle to vite.plugins manually",
      };
    }
    if (
      type === "function-expression" ||
      type === "arrow-function-expression"
    ) {
      return {
        ok: false,
        reason: "function configs are not supported; add envStyle manually",
      };
    }

    const existingImport = mod.imports.$items.find(
      (item) => item.from === "env.style/vite" && item.imported === "envStyle",
    );
    const local = existingImport?.local ?? "envStyle";
    const vite = config.vite;
    const plugins = vite?.plugins;
    const configured = Boolean(
      plugins?.find(
        (plugin: { $type?: string; $callee?: string }) =>
          plugin?.$type === "function-call" && plugin.$callee === local,
      ),
    );
    if (configured) {
      return { ok: true, changed: false, code };
    }

    if (!vite) {
      config.vite = { plugins: [builders.functionCall(local)] };
    } else if (plugins) {
      plugins.push(builders.functionCall(local));
    } else {
      vite.plugins = [builders.functionCall(local)];
    }

    if (!existingImport) {
      mod.imports.$prepend({
        from: "env.style/vite",
        imported: "envStyle",
        local,
      });
    }
    return {
      ok: true,
      changed: true,
      code: finish(generateCode(mod).code, code),
    };
  } catch (error) {
    return failure(error);
  }
}

function containsCall(
  node: unknown,
  names: Set<string>,
  seen: WeakSet<object>,
): boolean {
  if (!node || typeof node !== "object") return false;
  if (seen.has(node)) return false;
  seen.add(node);
  if (Array.isArray(node)) {
    return node.some((item) => containsCall(item, names, seen));
  }
  const record = node as Record<string, unknown>;
  if (
    record.type === "CallExpression" &&
    record.callee &&
    typeof record.callee === "object"
  ) {
    const callee = record.callee as { type?: string; name?: string };
    if (callee.type === "Identifier" && callee.name && names.has(callee.name)) {
      return true;
    }
  }
  for (const [key, value] of Object.entries(record)) {
    if (key === "loc" || key === "start" || key === "end") continue;
    if (containsCall(value, names, seen)) return true;
  }
  return false;
}

/** True when the config AST actually calls env.style, not just mentions it. */
export function configUsesEnvStyle(
  code: string,
  framework: "next" | "vite" | "astro",
): boolean {
  try {
    const mod = parseModule(code);
    const names =
      framework === "next" ? new Set(["withEnvStyles"]) : new Set(["envStyle"]);
    return containsCall(mod.$ast, names, new WeakSet<object>());
  } catch {
    return false;
  }
}

export function envStyleSnippet(framework: "next" | "vite" | "astro"): string {
  if (framework === "next") {
    return [
      'import { withEnvStyles } from "env.style";',
      "",
      "export default withEnvStyles(nextConfig);",
    ].join("\n");
  }
  if (framework === "astro") {
    return [
      'import { defineConfig } from "astro/config";',
      'import { envStyle } from "env.style/vite";',
      "",
      "export default defineConfig({",
      "  vite: { plugins: [envStyle()] },",
      "});",
    ].join("\n");
  }
  return [
    'import { envStyle } from "env.style/vite";',
    "",
    "export default defineConfig({",
    "  plugins: [envStyle()],",
    "});",
  ].join("\n");
}
