import { builders, generateCode, parseModule } from "magicast";
import { addVitePlugin, findVitePluginCall } from "magicast/helpers";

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

export function envStyleSnippet(framework: "next" | "vite"): string {
  if (framework === "next") {
    return [
      'import { withEnvStyles } from "env.style";',
      "",
      "export default withEnvStyles(nextConfig);",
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
