/**
 * Source of the OpenCode plugin that exposes lat.md as native tools.
 *
 * OpenCode 2 only runs V2 plugins: `@opencode/plugin` and `Plugin.define`.
 * `lat init` still writes the V1 template (`@opencode-ai/plugin`), which
 * OpenCode 2 fails to import, so pzz writes its own portable file.
 *
 * The file resolves `bun` and the lat.md CLI at load time, so it contains no
 * machine-specific path and can be committed safely.
 */

export const LAT_PLUGIN_PATH = ".opencode/plugins/lat.ts";

/** Name of the package only OpenCode 1 understands. */
export const V1_PLUGIN_MARKER = "@opencode-ai/plugin";

const source = `import { Plugin } from "@opencode/plugin"
import { execFile } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

/** Timeout for a single lat query. */
const TIMEOUT_MS = 30_000

/** A first search may build the whole index, so it gets longer. */
const SEARCH_TIMEOUT_MS = 120_000

/** Locate Bun, without hardcoding an install path. */
async function findBun(): Promise<string> {
  if (/bun(\\.exe)?$/i.test(process.execPath)) return process.execPath
  try {
    const finder = process.platform === "win32" ? "where" : "which"
    const { stdout } = await execFileAsync(finder, ["bun"], {
      encoding: "utf-8",
    })
    const first = String(stdout)
      .split(/\\r?\\n/)
      .map((line) => line.trim())
      .find(Boolean)
    if (first) return first
  } catch {
    // Fall back to the bare name and let spawn resolve it from PATH.
  }
  return "bun"
}

/** Resolve the lat.md CLI through its package manifest, not a fixed path. */
function findCli(root: string): string | null {
  const manifests: string[] = []
  try {
    const resolved = Bun.resolveSync("lat.md/package.json", root)
    manifests.push(resolved)
  } catch {
    // Fall back to walking node_modules ancestors (Bun workspace hoisting).
  }
  let current = root
  while (true) {
    manifests.push(join(current, "node_modules", "lat.md", "package.json"))
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  const seen = new Set<string>()
  for (const manifest of manifests) {
    if (seen.has(manifest)) continue
    seen.add(manifest)
    if (!existsSync(manifest)) continue
    try {
      const pkg = JSON.parse(readFileSync(manifest, "utf-8")) as {
        bin?: string | Record<string, string>
      }
      const bin = typeof pkg.bin === "string" ? pkg.bin : pkg.bin?.lat
      if (bin) return resolve(dirname(manifest), bin)
    } catch {
      // Try the next candidate.
    }
  }
  return null
}

type Runner = {
  spawn: (
    args: string[],
    signal?: AbortSignal,
    timeout?: number,
  ) => Promise<string>
}

/** Run the CLI from the project root, with the caller's abort signal. */
function makeRunner(bun: string, cli: string, root: string): Runner {
  const spawn = (
    args: string[],
    signal?: AbortSignal,
    timeout = TIMEOUT_MS,
  ) =>
    new Promise<string>((settle, fail) => {
      execFile(
        bun,
        [cli, ...args],
        { cwd: root, encoding: "utf-8", timeout, signal },
        (error, stdout, stderr) => {
          if (!error) return settle(stdout)
          if (signal?.aborted) {
            return fail(new Error(\`lat \${args[0]} was cancelled.\`))
          }
          const detail = (stderr || stdout || "").trim()
          if (error.killed) {
            const hint =
              args[0] === "search"
                ? " The search index may still be building. Run \`lat search\` in a shell to finish it, then retry."
                : ""
            return fail(
              new Error(
                \`lat \${args[0]} timed out after \${timeout / 1000}s.\${hint}\`,
              ),
            )
          }
          fail(new Error(detail || error.message))
        },
      )
    })

  return { spawn }
}

export default Plugin.define({
  id: "lat.md",
  async setup(ctx) {
    const root = ctx.location.directory
    const cli = findCli(root)
    if (!cli) {
      console.warn("[lat.md] not installed in this project; plugin disabled.")
      return
    }
    const lat = makeRunner(await findBun(), cli, root)

    await ctx.tool.transform((editor) => {
      editor.add({
        name: "lat_search",
        description:
          "Semantic search across lat.md sections using embeddings. Use before starting any task to find relevant design context.",
        input: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search query in natural language",
            },
            limit: { type: "number", description: "Max results (default 5)" },
          },
          required: ["query"],
          additionalProperties: false,
        },
        async execute(input, context) {
          const { query, limit } = input as {
            query: string
            limit?: number
          }
          const args = ["search", query]
          if (limit) args.push("--limit", String(limit))
          const output = await lat.spawn(args, context.signal, SEARCH_TIMEOUT_MS)
          return { content: output || "No results found." }
        },
      })

      editor.add({
        name: "lat_section",
        description:
          "Show full content of a lat.md section with outgoing/incoming refs",
        input: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description:
                'Section ID or name (e.g. "cli#init", "Tests#User login")',
            },
          },
          required: ["query"],
          additionalProperties: false,
        },
        async execute(input, context) {
          const { query } = input as { query: string }
          const output = await lat.spawn(["section", query], context.signal)
          return { content: output || "Section not found." }
        },
      })

      editor.add({
        name: "lat_locate",
        description:
          "Find a section by name (exact, subsection tail, or fuzzy match)",
        input: {
          type: "object",
          properties: {
            query: { type: "string", description: "Section name to locate" },
          },
          required: ["query"],
          additionalProperties: false,
        },
        async execute(input, context) {
          const { query } = input as { query: string }
          const output = await lat.spawn(["locate", query], context.signal)
          return { content: output || "No sections matching query." }
        },
      })

      editor.add({
        name: "lat_check",
        description:
          "Run full lat.md validation. Returns errors or 'All checks passed'",
        input: { type: "object", properties: {}, additionalProperties: false },
        async execute() {
          try {
            return { content: await lat.spawn(["check"]) }
          } catch (error) {
            return {
              content:
                error instanceof Error ? error.message : "Check failed",
            }
          }
        },
      })

      editor.add({
        name: "lat_expand",
        description:
          "Expand [[refs]] in text to resolved file locations and context",
        input: {
          type: "object",
          properties: {
            text: {
              type: "string",
              description: "Text containing [[refs]] to expand",
            },
          },
          required: ["text"],
          additionalProperties: false,
        },
        async execute(input, context) {
          const { text } = input as { text: string }
          const output = await lat.spawn(["expand", text], context.signal)
          return { content: output || text }
        },
      })

      editor.add({
        name: "lat_refs",
        description:
          "Find what references a given section via wiki links or @lat code comments",
        input: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: 'Section ID (e.g. "cli#init", "file#Section")',
            },
          },
          required: ["query"],
          additionalProperties: false,
        },
        async execute(input, context) {
          const { query } = input as { query: string }
          const output = await lat.spawn(["refs", query], context.signal)
          return { content: output || "No references found." }
        },
      })
    })

    const controller = new AbortController()
    void (async () => {
      for await (const event of ctx.event.subscribe({
        types: ["session.idle"],
        signal: controller.signal,
      })) {
        if (event.type !== "session.idle") continue

        let checkFailed = false
        try {
          await lat.spawn(["check"])
        } catch {
          checkFailed = true
        }

        let needsSync = false
        let codeLines = 0
        try {
          const { stdout } = await execFileAsync(
            "git",
            ["diff", "HEAD", "--numstat"],
            {
              cwd: root,
              encoding: "utf-8",
              timeout: 5_000,
              maxBuffer: 1024 * 1024,
            },
          )
          const numstat = String(stdout)
          let latMdLines = 0
          for (const line of numstat.split("\\n")) {
            const parts = line.split("\\t")
            if (parts.length < 3) continue
            const added = Number.parseInt(parts[0] ?? "", 10) || 0
            const removed = Number.parseInt(parts[1] ?? "", 10) || 0
            const file = parts[2] ?? ""
            const changed = added + removed
            if (file.startsWith("lat.md/")) latMdLines += changed
            else if (/\\.(ts|tsx|js|jsx|py|rs|go|c|h)$/.test(file))
              codeLines += changed
          }
          if (codeLines >= 5) {
            needsSync = latMdLines < codeLines * 0.05
          }
        } catch {
          // No git, or no HEAD: nothing to compare.
        }

        if (!checkFailed && !needsSync) continue

        const message =
          checkFailed && needsSync
            ? \`lat check failed and lat.md/ may be out of sync (\${codeLines} code lines changed). Run lat_check, fix errors, and update only relevant current-state lat.md/ sections.\`
            : checkFailed
              ? "lat check failed. Run lat_check and fix the errors."
              : \`lat.md/ may be out of sync — \${codeLines} code lines changed but lat.md/ was not updated. Review whether current-state lat.md/ sections need updates; do not add journal/changelog notes.\`

        console.warn(\`[lat.md] \${message}\`)
      }
    })()

    return () => controller.abort()
  },
})
`;

/** Return the OpenCode 2 plugin source written by `pzz init`. */
export function renderLatPlugin(): string {
  return source;
}
