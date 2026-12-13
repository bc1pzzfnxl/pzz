import { resolve } from "node:path";
import TextToSVG from "text-to-svg";

export type LogoStyle = "soft" | "pixel" | "badge";
export type FontRole = "mark" | "label";

const fontFiles: Record<LogoStyle, Record<FontRole, string>> = {
  soft: {
    mark: "Allo-Bold.otf",
    label: "Allo-Medium.otf",
  },
  pixel: {
    mark: "GeistPixel-Square.otf",
    label: "GeistPixel-Square.otf",
  },
  // Subset of OpenMono Bold (A-Z, 0-9, hyphen, space): the only glyphs a
  // badge name can contain. Full font: https://openmono.com (OFL).
  badge: {
    mark: "OpenMono-Bold.ttf",
    label: "OpenMono-Bold.ttf",
  },
};

const fontDir = resolve(import.meta.dir, "../../../assets/fonts");
const cache = new Map<string, TextToSVG>();

export function loadFont(style: LogoStyle, role: FontRole): TextToSVG {
  const file = resolve(fontDir, fontFiles[style][role]);
  const cached = cache.get(file);
  if (cached) return cached;
  const font = TextToSVG.loadSync(file);
  cache.set(file, font);
  return font;
}
