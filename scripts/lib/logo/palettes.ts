export type Palette = {
  name: string;
  bg: string;
  mark: string;
  text: string;
};

export const DEFAULT_PALETTE = "ink";

export const palettes: Record<string, Palette> = {
  ink: { name: "ink", bg: "#0B0B0F", mark: "#FAFAF9", text: "#D4D4D8" },
  paper: { name: "paper", bg: "#FAFAF9", mark: "#18181B", text: "#3F3F46" },
  cobalt: { name: "cobalt", bg: "#1E3A8A", mark: "#DBEAFE", text: "#BFDBFE" },
  forest: { name: "forest", bg: "#14532D", mark: "#DCFCE7", text: "#BBF7D0" },
  plum: { name: "plum", bg: "#4C1D95", mark: "#F3E8FF", text: "#E9D5FF" },
  ember: { name: "ember", bg: "#7C2D12", mark: "#FFEDD5", text: "#FED7AA" },
  slate: { name: "slate", bg: "#0F172A", mark: "#E2E8F0", text: "#CBD5E1" },
  mono: { name: "mono", bg: "#FFFFFF", mark: "#09090B", text: "#3F3F46" },
  tile: { name: "tile", bg: "#3157D5", mark: "#FFF4D6", text: "#FFF4D6" },
};

export const BADGE_DEFAULT_PALETTE = "tile";

/** Dark-background palettes allowed to color the badge tile. */
export const BADGE_PALETTES = [
  "tile",
  "cobalt",
  "ink",
  "forest",
  "plum",
  "ember",
  "slate",
] as const;

export function assertBadgePalette(palette: Palette): void {
  if (!(BADGE_PALETTES as readonly string[]).includes(palette.name)) {
    throw new Error(
      `Palette "${palette.name}" cannot color the badge tile (too light). Badge palettes: ${BADGE_PALETTES.join(", ")}`,
    );
  }
}

export function badgePalettes(): Palette[] {
  return BADGE_PALETTES.map((name) => getPalette(name));
}

export function getPalette(name: string): Palette {
  const palette = palettes[name];
  if (!palette) {
    throw new Error(
      `Unknown palette "${name}". Available: ${Object.keys(palettes).join(", ")}`,
    );
  }
  return palette;
}

function channel(value: string): number {
  const parsed = Number.parseInt(value, 16);
  if (Number.isNaN(parsed)) throw new Error(`Invalid hex color "${value}"`);
  const normalized = parsed / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = hex.replace(/^#/, "");
  if (value.length !== 6) throw new Error(`Expected #RRGGBB, got "${hex}"`);
  return (
    0.2126 * channel(value.slice(0, 2)) +
    0.7152 * channel(value.slice(2, 4)) +
    0.0722 * channel(value.slice(4, 6))
  );
}

export function contrastRatio(a: string, b: string): number {
  const first = luminance(a);
  const second = luminance(b);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

export function paletteContrast(palette: Palette): {
  mark: number;
  text: number;
} {
  return {
    mark: contrastRatio(palette.mark, palette.bg),
    text: contrastRatio(palette.text, palette.bg),
  };
}
