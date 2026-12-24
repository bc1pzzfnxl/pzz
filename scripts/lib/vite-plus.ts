export const VITE_PLUS_CONFIG_FILE = "vite.config.ts";

/** Marker for the minimal Vite+ tooling config scaffolded by pzz init. */
export const PZZ_VITE_PLUS_MARKER = "// pzz: vite-plus tooling config";

const IGNORE_PATTERNS = [
  "node_modules/**",
  "dist/**",
  "coverage/**",
  ".agents/**",
  ".deepsec/**",
  ".wish/**",
  ".lat-build/**",
  "lat.md/.cache/**",
  ".scratch/**",
  "scripts/wish-*",
  "AGENTS.md",
  ".wish.json",
];

export function renderVitePlusConfig(): string {
  const patterns = IGNORE_PATTERNS.map((pattern) => `      "${pattern}",`).join(
    "\n",
  );
  return `${PZZ_VITE_PLUS_MARKER}
import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    ignorePatterns: [
${patterns}
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  fmt: {
    ignorePatterns: [
${patterns}
    ],
  },
});
`;
}

export function isPzzVitePlusConfig(content: string): boolean {
  return content.includes(PZZ_VITE_PLUS_MARKER);
}

export function isVitePlusConfig(content: string): boolean {
  return /\bfrom\s+["']vite-plus["']|\brequire\(\s*["']vite-plus["']\s*\)/.test(
    content,
  );
}
