import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

export const SKILLS = [
  "pzz-deepsec",
  "pzz-env-style",
  "pzz-init",
  "pzz-lat",
  "pzz-portless",
  "pzz-tear",
  "pzz-tla",
  "pzz-wish",
] as const;

export type SkillName = (typeof SKILLS)[number];

/** Skills that only make sense at the repository root (repo-level tools). */
export const REPO_LEVEL_SKILLS: readonly SkillName[] = [
  "pzz-deepsec",
  "pzz-wish",
];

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
  let current = true;
  for (const rel of files) {
    const source = join(root, rel);
    const target = join(skillTargetDir(dir, skill), rel);
    if (!existsSync(target)) {
      current = false;
      break;
    }
    try {
      if (
        normalize(readFileSync(source, "utf8")) !==
        normalize(readFileSync(target, "utf8"))
      ) {
        current = false;
        break;
      }
    } catch {
      current = false;
      break;
    }
  }
  return current;
}

export function missingSkills(
  dir: string,
  skills: readonly string[],
): string[] {
  return skills.filter((skill) => !skillIsCurrent(dir, skill));
}

/** Skills that apply to the current target workspace and tool options. */
export function skillsForWorkspace(
  canInstallWish: boolean,
  canInstallDeepsec: boolean,
): SkillName[] {
  return SKILLS.filter((skill) => {
    if (skill === "pzz-wish") return canInstallWish;
    if (skill === "pzz-deepsec") return canInstallDeepsec;
    return true;
  });
}

export function installSkills(
  dir: string,
  skills: readonly string[],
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

/** True when the local skill directory is an unmodified package copy. */
export function isExactPackageSkillCopy(dir: string, skill: string): boolean {
  const target = skillTargetDir(dir, skill);
  if (!existsSync(target) || !statSync(target).isDirectory()) return false;
  const expected = skillSourceFiles(skill);
  if (expected.length === 0) return false;
  const actual = walkFiles(target)
    .map((file) => relative(target, file).replaceAll("\\", "/"))
    .sort();
  if (
    actual.length !== expected.length ||
    actual.some((file, index) => file !== expected[index])
  ) {
    return false;
  }
  return expected.every((rel) => {
    try {
      return (
        normalize(readFileSync(join(SKILLS_DIR, skill, rel), "utf8")) ===
        normalize(readFileSync(join(target, rel), "utf8"))
      );
    } catch {
      return false;
    }
  });
}

/**
 * Repo-level skills installed locally in a workspace subdirectory by older
 * versions. Only exact package copies are safe to remove.
 */
export function staleRepoLevelSkills(
  dir: string,
  activeSkills: readonly string[],
): { removable: SkillName[]; modified: SkillName[] } {
  const removable: SkillName[] = [];
  const modified: SkillName[] = [];
  for (const skill of REPO_LEVEL_SKILLS) {
    if (activeSkills.includes(skill)) continue;
    const target = skillTargetDir(dir, skill);
    if (!existsSync(target)) continue;
    if (isExactPackageSkillCopy(dir, skill)) removable.push(skill);
    else modified.push(skill);
  }
  return { removable, modified };
}

export function removeSkill(dir: string, skill: string): void {
  rmSync(skillTargetDir(dir, skill), { recursive: true, force: true });
}
