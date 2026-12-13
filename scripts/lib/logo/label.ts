function baseName(name: string): string {
  return name.trim().replace(/^@[^/]+\//, "");
}

export function projectLabel(name: string): string | null {
  const base = baseName(name).replace(/^pzz[-_\s]+/i, "");
  if (base === "" || /^pzz$/i.test(base)) return null;
  return base.replace(/[-_]+/g, " ").replace(/\s+/g, " ").toUpperCase();
}

export function logoSlug(name: string): string {
  const base = baseName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!base) return "pzz";
  return base.startsWith("pzz") ? base : `pzz-${base}`;
}

export function logoTitle(name: string): string {
  const label = projectLabel(name);
  return label ? `pzz ${label.toLowerCase()}` : "pzz";
}

/** Full name shown under the default badge mark: `PZZ`, or `PZZ-<project>`. */
export function badgeLabel(name: string): string {
  return logoSlug(name).toUpperCase();
}
