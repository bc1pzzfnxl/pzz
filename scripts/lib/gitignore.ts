import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Baseline ignores that every pzz target project should have. */
export const BASE_GITIGNORE_ENTRIES = [
  "node_modules/",
  "dist/",
  "coverage/",
  "*.tgz",
  ".env",
  ".env.*",
  "!.env.example",
  ".lat-build",
  "lat.md/.cache/",
] as const;

/** Return entries not already present as whole lines in .gitignore. */
export function missingGitignoreEntries(
  dir: string,
  entries: readonly string[] = BASE_GITIGNORE_ENTRIES,
): string[] {
  const file = join(dir, ".gitignore");
  const existing = new Set<string>();
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed) existing.add(trimmed);
    }
  }
  return entries.filter((entry) => !existing.has(entry));
}

export function appendGitignoreEntries(dir: string, entries: string[]): void {
  const file = join(dir, ".gitignore");
  const existed = existsSync(file);
  const current = existed ? readFileSync(file, "utf8") : "";
  const present = new Set(
    current
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean),
  );
  const missing = entries.filter((entry) => !present.has(entry));
  if (missing.length === 0) return;
  const prefix = current.length > 0 && !current.endsWith("\n") ? "\n" : "";
  writeFileSync(file, `${current}${prefix}${missing.join("\n")}\n`, "utf8");
  console.log(
    `  ${existed ? "updated" : "wrote"} .gitignore (+ ${missing.join(", ")})`,
  );
}
