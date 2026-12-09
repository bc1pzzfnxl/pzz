import { type LogoStyle, loadFont } from "./fonts.ts";
import { logoTitle, projectLabel } from "./label.ts";
import { layoutLogo, SIZE } from "./layout.ts";
import type { Palette } from "./palettes.ts";

export type LogoVariant = "badge" | "mark";

export type LogoOptions = {
  name: string;
  style: LogoStyle;
  palette: Palette;
  variant: LogoVariant;
};

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderLogo(options: LogoOptions): string {
  const { name, style, palette, variant } = options;
  const label = variant === "badge" ? projectLabel(name) : null;
  const fonts = {
    mark: loadFont(style, "mark"),
    label: loadFont(style, "label"),
  };
  const layout = layoutLogo(fonts, label, style);
  const title = logoTitle(name);
  const description = `${title} logo, ${style} style, ${palette.name} palette`;
  const radius = style === "soft" ? layout.rectRadius : 0;

  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-labelledby="title desc" data-name="${escapeXml(name)}" data-style="${style}" data-palette="${palette.name}" data-variant="${variant}" shape-rendering="geometricPrecision">`,
    `  <title id="title">${escapeXml(title)}</title>`,
    `  <desc id="desc">${escapeXml(description)}</desc>`,
    `  <rect width="${SIZE}" height="${SIZE}" rx="${radius}" fill="${palette.bg}"/>`,
    `  <path d="${layout.mark.d}" fill="${palette.mark}"/>`,
  ];

  for (const line of layout.lines) {
    lines.push(`  <path d="${line.d}" fill="${palette.text}"/>`);
  }

  lines.push("</svg>", "");
  return lines.join("\n");
}
