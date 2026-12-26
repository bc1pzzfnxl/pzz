import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

export const SKILLS = [
  "pzz-audit",
  "pzz-env-style",
  "pzz-glyph-kit",
  "pzz-init",
  "pzz-lat",
  "pzz-portless",
  "pzz-tear",
  "pzz-tla",
  "pzz-vite-plus",
  "pzz-wish",
] as const;

export type SkillName = (typeof SKILLS)[number];

/**
 * The pzz-logo skill was removed in 0.16.0. Detect the former pzz-owned copy
 * so init can delete it without touching a user-authored skill.
 */
export function hasLegacyLogoSkill(dir: string): boolean {
  const file = join(skillTargetDir(dir, "pzz-logo"), "SKILL.md");
  if (!existsSync(file)) return false;
  try {
    const content = readFileSync(file, "utf8");
    return (
      content.startsWith("---\nname: pzz-logo\n") &&
      (content.includes("pzz:logo") || content.includes("pzz logo"))
    );
  } catch {
    return false;
  }
}

export function removeLegacyLogoSkill(dir: string): boolean {
  if (!hasLegacyLogoSkill(dir)) return false;
  removeSkill(dir, "pzz-logo");
  console.log("  removed .agents/skills/pzz-logo (logo generation removed)");
  return true;
}

export const SKILLS_DIR = resolve(import.meta.dir, "../../skills");

function normalize(content: string): string {
  return content.replaceAll("\r\n", "\n");
}

function walkFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

/** Files shipped in the package for one skill, relative to its directory. */
export function skillSourceFiles(skill: string): string[] {
  const root = join(SKILLS_DIR, skill);
  if (!existsSync(root)) return [];
  return walkFiles(root)
    .map((file) => relative(root, file).replaceAll("\\", "/"))
    .sort();
}

function skillTargetDir(dir: string, skill: string): string {
  return join(dir, ".agents", "skills", skill);
}

function skillIsCurrent(dir: string, skill: string): boolean {
  const root = join(SKILLS_DIR, skill);
  const files = skillSourceFiles(skill);
  if (files.length === 0) return false;
  for (const rel of files) {
    const source = join(root, rel);
    const target = join(skillTargetDir(dir, skill), rel);
    if (!existsSync(target)) return false;
    try {
      if (
        normalize(readFileSync(source, "utf8")) !==
        normalize(readFileSync(target, "utf8"))
      ) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

export function missingSkills(
  dir: string,
  skills: readonly string[] = SKILLS,
): string[] {
  return skills.filter((skill) => !skillIsCurrent(dir, skill));
}

export function installSkills(
  dir: string,
  skills: readonly string[] = SKILLS,
): { written: number } {
  let written = 0;
  for (const skill of skills) {
    const root = join(SKILLS_DIR, skill);
    for (const rel of skillSourceFiles(skill)) {
      const source = join(root, rel);
      const target = join(skillTargetDir(dir, skill), rel);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(source, target);
      written += 1;
    }
  }
  return { written };
}

export function removeSkill(dir: string, skill: string): void {
  rmSync(skillTargetDir(dir, skill), { recursive: true, force: true });
}

/**
 * Deepsec was removed from the toolbox in 1.3.0. Detect the former
 * pzz-owned skill so init can delete it without touching user work.
 */
export function hasLegacyDeepsecSkill(dir: string): boolean {
  const file = join(skillTargetDir(dir, "pzz-deepsec"), "SKILL.md");
  if (!existsSync(file)) return false;
  try {
    const content = readFileSync(file, "utf8");
    return (
      content.startsWith("---\nname: pzz-deepsec\n") &&
      (content.includes("vercel-labs/deepsec") || content.includes(".deepsec/"))
    );
  } catch {
    return false;
  }
}

export function removeLegacyDeepsecSkill(dir: string): boolean {
  if (!hasLegacyDeepsecSkill(dir)) return false;
  removeSkill(dir, "pzz-deepsec");
  console.log(
    "  removed .agents/skills/pzz-deepsec (deepsec removed from the toolbox)",
  );
  return true;
}
