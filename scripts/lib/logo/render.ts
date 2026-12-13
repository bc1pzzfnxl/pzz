import { type LogoStyle, loadFont } from "./fonts.ts";
import { badgeLabel, logoTitle, projectLabel } from "./label.ts";
import {
  BADGE_MARK_ORIGIN,
  BADGE_MARK_PATH,
  BADGE_PLATE_PATH,
  layoutBadge,
  layoutLogo,
  SIZE,
} from "./layout.ts";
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

function formatNumber(value: number): string {
  return String(Number(value.toFixed(2)));
}

function renderBadgeLogo(options: LogoOptions): string {
  const { name, palette, variant } = options;
  const title = logoTitle(name);
  const description = `${title} logo, badge style, ${palette.name} palette`;
  const attrs = `width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-labelledby="title desc" data-name="${escapeXml(name)}" data-style="badge" data-palette="${palette.name}" data-variant="${variant}" shape-rendering="geometricPrecision"`;

  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>`,
    `  <title id="title">${escapeXml(title)}</title>`,
    `  <desc id="desc">${escapeXml(description)}</desc>`,
    `  <path fill="${palette.bg}" d="${BADGE_PLATE_PATH}"/>`,
  ];

  if (variant === "mark") {
    lines.push(`  <path fill="${palette.mark}" d="${BADGE_MARK_PATH}"/>`);
  } else {
    const layout = layoutBadge(loadFont("badge", "mark"), badgeLabel(name));
    const transform = `translate(${formatNumber(layout.mark.x)} ${formatNumber(layout.mark.y)}) scale(${layout.mark.scale}) translate(-${BADGE_MARK_ORIGIN.x} -${BADGE_MARK_ORIGIN.y})`;
    lines.push(
      `  <path fill="${palette.mark}" transform="${transform}" d="${BADGE_MARK_PATH}"/>`,
    );
    for (const line of layout.lines) {
      lines.push(`  <path d="${line.d}" fill="${palette.text}"/>`);
    }
  }

  lines.push("</svg>", "");
  return lines.join("\n");
}

export function renderLogo(options: LogoOptions): string {
  if (options.style === "badge") return renderBadgeLogo(options);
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
