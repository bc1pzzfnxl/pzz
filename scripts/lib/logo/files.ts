import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { LogoStyle } from "./fonts.ts";
import { logoSlug } from "./label.ts";
import {
  assertBadgePalette,
  BADGE_DEFAULT_PALETTE,
  DEFAULT_PALETTE,
  getPalette,
  type Palette,
} from "./palettes.ts";
import { type LogoVariant, renderLogo } from "./render.ts";

export type LogoGenerateOptions = {
  name: string;
  outDir: string;
  styles?: LogoStyle[];
  palettes?: Palette[];
  variant?: LogoVariant;
  force?: boolean;
  favicon?: boolean;
};

export type LogoGenerateResult = {
  written: string[];
  skipped: string[];
};

function writeIfMissing(
  file: string,
  content: string,
  force: boolean,
  result: LogoGenerateResult,
): void {
  if (!force && existsSync(file)) {
    result.skipped.push(file);
    return;
  }
  writeFileSync(file, content, "utf8");
  result.written.push(file);
}

export function generateLogos(
  options: LogoGenerateOptions,
): LogoGenerateResult {
  const styles = options.styles ?? ["badge"];
  const palettes = options.palettes ?? [getPalette(DEFAULT_PALETTE)];
  const variant = options.variant ?? "badge";
  const force = options.force ?? false;
  const result: LogoGenerateResult = { written: [], skipped: [] };

  mkdirSync(options.outDir, { recursive: true });

  for (const style of styles) {
    // The badge tile takes the project palette; its own default is the cobalt
    // tile unless the caller chose a palette.
    const stylePalettes =
      style === "badge"
        ? (options.palettes ?? [getPalette(BADGE_DEFAULT_PALETTE)])
        : palettes;
    for (const palette of stylePalettes) {
      if (style === "badge") assertBadgePalette(palette);
      const paletteSuffix =
        stylePalettes.length > 1 || palette.name !== DEFAULT_PALETTE
          ? `-${palette.name}`
          : "";
      const suffix =
        style === "badge"
          ? `${variant === "mark" ? "-mark" : ""}${palette.name === BADGE_DEFAULT_PALETTE ? "" : `-${palette.name}`}`
          : variant === "mark"
            ? `-mark-${style}${paletteSuffix}`
            : `-${style}${paletteSuffix}`;
      const file = join(
        options.outDir,
        `${logoSlug(options.name)}${suffix}.svg`,
      );
      writeIfMissing(
        file,
        renderLogo({
          name: options.name,
          style,
          palette,
          variant,
        }),
        force,
        result,
      );
    }
  }

  if (options.favicon) {
    const faviconPalette =
      options.palettes?.find((p) => p.name === BADGE_DEFAULT_PALETTE) ??
      options.palettes?.[0] ??
      getPalette(BADGE_DEFAULT_PALETTE);
    assertBadgePalette(faviconPalette);
    const faviconSvg = join(options.outDir, "favicon.svg");
    const hasFavicon = ["favicon.svg", "favicon.ico", "favicon.png"].some(
      (file) => existsSync(join(options.outDir, file)),
    );
    if (hasFavicon && !force) {
      result.skipped.push(faviconSvg);
    } else {
      writeIfMissing(
        faviconSvg,
        renderLogo({
          name: options.name,
          style: "badge",
          palette: faviconPalette,
          variant: "mark",
        }),
        force,
        result,
      );
    }
  }

  return result;
}

export function generateInitLogos(
  name: string,
  outDir: string,
): LogoGenerateResult {
  const ink = getPalette(DEFAULT_PALETTE);
  const result: LogoGenerateResult = { written: [], skipped: [] };
  mkdirSync(outDir, { recursive: true });

  for (const style of ["pixel", "soft"] as const) {
    writeIfMissing(
      join(outDir, `logo-${style}.svg`),
      renderLogo({ name, style, palette: ink, variant: "badge" }),
      false,
      result,
    );
  }

  const tile = getPalette(BADGE_DEFAULT_PALETTE);

  writeIfMissing(
    join(outDir, "logo.svg"),
    renderLogo({ name, style: "badge", palette: tile, variant: "badge" }),
    false,
    result,
  );

  const favicon = join(outDir, "favicon.svg");
  const hasFavicon = ["favicon.svg", "favicon.ico", "favicon.png"].some(
    (file) => existsSync(join(outDir, file)),
  );
  if (hasFavicon) {
    result.skipped.push(favicon);
  } else {
    writeIfMissing(
      favicon,
      renderLogo({ name, style: "badge", palette: tile, variant: "mark" }),
      false,
      result,
    );
  }

  return result;
}
