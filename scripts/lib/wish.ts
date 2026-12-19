import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { WISH_COMMIT, WISH_VERSION } from "./versions.ts";

export { WISH_COMMIT, WISH_VERSION };

const PACKAGE_ROOT = resolve(import.meta.dir, "../..");

export type AgentFile = "AGENTS.md" | "CLAUDE.md";

export type WishConfigStatus = "missing" | "no-viz" | "ok" | "invalid";

type WishFile = {
  target: string;
  source: string;
  executable: boolean;
};

export const WISH_FILES: readonly WishFile[] = [
  {
    target: "scripts/wish-lock-check.sh",
    source: "assets/wish/wish-lock-check.sh",
    executable: true,
  },
  {
    target: "scripts/install-wish-lock-hooks.sh",
    source: "assets/wish/install-wish-lock-hooks.sh",
    executable: true,
  },
  {
    target: "scripts/wish-viz.mjs",
    source: "assets/wish/wish-viz.mjs",
    executable: false,
  },
  {
    target: "scripts/wish-viz-fonts.mjs",
    source: "assets/wish/wish-viz-fonts.mjs",
    executable: false,
  },
  {
    target: ".github/workflows/wish-lock.yml",
    source: "assets/wish/wish-lock.yml",
    executable: false,
  },
];

function normalize(content: string): string {
  return content.replaceAll("\r\n", "\n");
}

function sourcePath(source: string): string {
  return resolve(PACKAGE_ROOT, source);
}

export function wishAgentsSnippet(): string {
  return readFileSync(sourcePath("assets/wish/agents-snippet.md"), "utf8");
}

export function findAgentsFile(dir: string): AgentFile | null {
  if (existsSync(join(dir, "AGENTS.md"))) return "AGENTS.md";
  if (existsSync(join(dir, "CLAUDE.md"))) return "CLAUDE.md";
  return null;
}

export function hasWishAgentsSection(content: string): boolean {
  return /^## Wish programming[ \t]*$/m.test(content);
}

export function wishFilesToWrite(dir: string): string[] {
  const stale: string[] = [];
  for (const file of WISH_FILES) {
    const target = join(dir, file.target);
    if (!existsSync(target)) {
      stale.push(file.target);
      continue;
    }
    try {
      const current = normalize(readFileSync(target, "utf8"));
      const source = normalize(readFileSync(sourcePath(file.source), "utf8"));
      if (current !== source) stale.push(file.target);
    } catch {
      stale.push(file.target);
    }
  }
  return stale;
}

export function hasWishIgnore(dir: string): boolean {
  const file = join(dir, ".gitignore");
  if (!existsSync(file)) return false;
  try {
    return readFileSync(file, "utf8")
      .split(/\r?\n/)
      .some((line) => line.trim() === ".wish/");
  } catch {
    return false;
  }
}

export function wishConfigStatus(dir: string): WishConfigStatus {
  const file = join(dir, ".wish.json");
  if (!existsSync(file)) return "missing";
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return "invalid";
    }
    return Object.hasOwn(parsed, "viz") ? "ok" : "no-viz";
  } catch {
    return "invalid";
  }
}

function findGitRoot(dir: string): string | null {
  let current = resolve(dir);
  while (true) {
    if (existsSync(join(current, ".git"))) return current;
    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

export function canInstallWish(dir: string): boolean {
  const root = findGitRoot(dir);
  return root === null || resolve(root) === resolve(dir);
}

function isGitRoot(dir: string): boolean {
  const root = findGitRoot(dir);
  return root !== null && resolve(root) === resolve(dir);
}

export function hasLockedProofDirs(dir: string): boolean {
  return (
    existsSync(join(dir, "bench")) || existsSync(join(dir, "tests", "locked"))
  );
}

export function hasWishAgentsInFile(dir: string, file: AgentFile): boolean {
  const target = join(dir, file);
  if (!existsSync(target)) return false;
  try {
    return hasWishAgentsSection(readFileSync(target, "utf8"));
  } catch {
    return false;
  }
}

function hasWishAgents(dir: string): boolean {
  const file = findAgentsFile(dir);
  if (!file) return false;
  return hasWishAgentsInFile(dir, file);
}

export function hasLegacyWishSkill(dir: string): boolean {
  const file = join(dir, ".agents", "skills", "wish", "SKILL.md");
  if (!existsSync(file)) return false;
  try {
    const content = normalize(readFileSync(file, "utf8"));
    return (
      /^---\nname: wish\n/.test(content) &&
      content.includes("bun scripts/wish-viz.mjs")
    );
  } catch {
    return false;
  }
}

export function removeLegacyWishSkill(dir: string): void {
  if (!hasLegacyWishSkill(dir)) return;
  rmSync(join(dir, ".agents", "skills", "wish"), {
    recursive: true,
    force: true,
  });
  console.log("  removed .agents/skills/wish (renamed pzz-wish)");
}

export function wishKitIsCurrent(dir: string): boolean {
  if (hasLegacyWishSkill(dir)) return false;
  if (wishFilesToWrite(dir).length > 0) return false;
  if (!hasWishAgents(dir)) return false;
  if (!hasWishIgnore(dir)) return false;
  const config = wishConfigStatus(dir);
  if (config === "missing" || config === "no-viz") return false;
  if (isGitRoot(dir) && !hasWishHook(dir)) return false;
  return true;
}

function gitPath(dir: string, args: string[]): string | null {
  try {
    const proc = Bun.spawnSync(["git", ...args], {
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "ignore",
    });
    if (proc.exitCode !== 0) return null;
    const value = proc.stdout.toString().trim();
    return value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Resolve the commit-msg hook paths for this repo (worktrees included). */
function commitMsgHookCandidates(dir: string): string[] {
  const root = findGitRoot(dir);
  if (!root) return [];
  const candidates = new Set<string>();
  const hooksDir = gitPath(root, [
    "rev-parse",
    "--path-format=absolute",
    "--git-path",
    "hooks",
  ]);
  if (hooksDir) candidates.add(join(hooksDir, "commit-msg"));
  const commonDir = gitPath(root, [
    "rev-parse",
    "--path-format=absolute",
    "--git-common-dir",
  ]);
  if (commonDir) {
    candidates.add(join(commonDir, "hooks", "commit-msg"));
    candidates.add(join(commonDir, "wish-hooks", "commit-msg"));
  }
  candidates.add(join(root, ".git", "hooks", "commit-msg"));
  candidates.add(join(root, ".git", "wish-hooks", "commit-msg"));
  return [...candidates];
}

export function hasWishHook(dir: string): boolean {
  for (const file of commitMsgHookCandidates(dir)) {
    if (!existsSync(file)) continue;
    try {
      if (readFileSync(file, "utf8").includes("wish-lock-check")) return true;
    } catch {
      // Keep checking other candidates.
    }
  }
  return false;
}

/** A foreign commit-msg hook blocks automatic installation. */
export function foreignCommitMsgHook(dir: string): string | null {
  if (hasWishHook(dir)) return null;
  for (const file of commitMsgHookCandidates(dir)) {
    if (!existsSync(file)) continue;
    try {
      const content = readFileSync(file, "utf8");
      if (!content.includes("wish-lock-check")) return file;
    } catch {
      // Ignore unreadable hooks.
    }
  }
  return null;
}

export function writeWishFiles(dir: string, targets: string[]): void {
  for (const target of targets) {
    const file = WISH_FILES.find((entry) => entry.target === target);
    if (!file) continue;
    const destination = join(dir, file.target);
    const existed = existsSync(destination);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(sourcePath(file.source), destination);
    if (file.executable) {
      try {
        chmodSync(destination, 0o755);
      } catch {
        // Mode bits are not available on every filesystem.
      }
    }
    console.log(`  ${existed ? "updated" : "wrote"} ${file.target}`);
  }
}

export function appendWishAgents(dir: string, file: AgentFile): void {
  const target = join(dir, file);
  const existing = existsSync(target) ? readFileSync(target, "utf8") : "";
  if (hasWishAgentsSection(existing)) return;
  const snippet = wishAgentsSnippet();
  const prefix =
    existing.length > 0 && !existing.endsWith("\n")
      ? "\n\n"
      : existing.length > 0
        ? "\n"
        : "";
  writeFileSync(target, `${existing}${prefix}${snippet}`, "utf8");
  console.log(`  updated ${file} (+ Wish programming)`);
}

export function appendWishGitignore(dir: string): void {
  if (hasWishIgnore(dir)) return;
  const target = join(dir, ".gitignore");
  const existed = existsSync(target);
  const existing = existed ? readFileSync(target, "utf8") : "";
  const separator = existing.length > 0 && !existing.endsWith("\n") ? "\n" : "";
  writeFileSync(target, `${existing}${separator}.wish/\n`, "utf8");
  console.log(`  ${existed ? "updated" : "wrote"} .gitignore (+ .wish/)`);
}

export function writeWishConfig(dir: string): void {
  const file = join(dir, ".wish.json");
  if (!existsSync(file)) {
    writeFileSync(file, `${JSON.stringify({ viz: true })}\n`, "utf8");
    console.log("  wrote .wish.json (viz: true)");
    return;
  }
  let parsed: Record<string, unknown>;
  try {
    const value = JSON.parse(readFileSync(file, "utf8")) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      console.warn("  warning: `.wish.json` is not a JSON object; left alone.");
      return;
    }
    parsed = value as Record<string, unknown>;
  } catch {
    console.warn("  warning: `.wish.json` is not valid JSON; left alone.");
    return;
  }
  if (Object.hasOwn(parsed, "viz")) return;
  parsed.viz = true;
  writeFileSync(file, `${JSON.stringify(parsed)}\n`, "utf8");
  console.log("  updated .wish.json (viz: true)");
}

export async function installWishHook(dir: string): Promise<void> {
  let proc: Bun.Subprocess<"ignore", "pipe", "pipe">;
  try {
    proc = Bun.spawn(["sh", "scripts/install-wish-lock-hooks.sh"], {
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
  } catch {
    console.warn(
      "  warning: `sh` not found; skipped the local Wish lock hook. The GitHub workflow still protects locked files.",
    );
    return;
  }
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  for (const line of stdout.trim().split(/\r?\n/)) {
    if (line.trim()) console.log(`  ${line}`);
  }
  if (code !== 0) {
    const detail = stderr.trim();
    console.warn(
      `  warning: Wish lock hook install failed${detail ? `: ${detail}` : ""}. The GitHub workflow still protects locked files; run \`sh scripts/install-wish-lock-hooks.sh\` manually.`,
    );
  }
}
