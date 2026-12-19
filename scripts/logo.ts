import { resolve } from "node:path";
import { generateLogos } from "./lib/logo/files.ts";
import type { LogoStyle } from "./lib/logo/fonts.ts";
import {
  assertBadgePalette,
  BADGE_DEFAULT_PALETTE,
  BADGE_PALETTES,
  badgePalettes,
  DEFAULT_PALETTE,
  getPalette,
  type Palette,
  paletteContrast,
  palettes,
} from "./lib/logo/palettes.ts";
import type { LogoVariant } from "./lib/logo/render.ts";

export type Args = {
  name: string;
  styles: LogoStyle[];
  palettes: Palette[];
  variant: LogoVariant;
  outDir: string;
  force: boolean;
  help: boolean;
};

const usage = `Usage: pzz logo [name] [options]

Generate a square project logo (badge by default).

Options:
  --style <badge|soft|pixel|both>  Logo style (default: badge)
  --palette <name>           Palette (default: badge tile; soft/pixel: ink)
  --all-palettes             Generate every eligible palette
  --mark-only                Mark only, without the project name
  --out <dir>                Output directory (default: public)
  --force                    Overwrite existing files
  --help, -h                 Show this help

Palettes: ${Object.keys(palettes).join(", ")}
Badge palettes: ${BADGE_PALETTES.join(", ")}`;

export function parseArgs(argv: string[]): Args {
  const args: Args = {
    name: "pzz",
    styles: ["badge"],
    palettes: [getPalette(DEFAULT_PALETTE)],
    variant: "badge",
    outDir: "public",
    force: false,
    help: false,
  };
  const positional: string[] = [];
  let allPalettes = false;
  let paletteExplicit = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case "--style": {
        const value = argv[++index];
        if (!value) {
          throw new Error("--style requires badge, soft, pixel or both");
        }
        if (value === "badge") args.styles = ["badge"];
        else if (value === "soft") args.styles = ["soft"];
        else if (value === "pixel") args.styles = ["pixel"];
        else if (value === "both") args.styles = ["soft", "pixel"];
        else throw new Error(`unknown style "${value}"`);
        break;
      }
      case "--palette": {
        const value = argv[++index];
        if (!value) throw new Error("--palette requires a name");
        args.palettes = [getPalette(value)];
        paletteExplicit = true;
        break;
      }
      case "--all-palettes":
        allPalettes = true;
        break;
      case "--mark-only":
        args.variant = "mark";
        break;
      case "--out": {
        const value = argv[++index];
        if (!value) throw new Error("--out requires a directory");
        args.outDir = value;
        break;
      }
      case "--force":
        args.force = true;
        break;
      case "--help":
      case "-h":
        args.help = true;
        break;
      default:
        if (arg?.startsWith("-")) throw new Error(`unknown option ${arg}`);
        if (arg) positional.push(arg);
    }
  }

  if (positional.length > 0) args.name = positional.join(" ");
  const onlyBadge = args.styles.length === 1 && args.styles[0] === "badge";
  if (allPalettes) {
    args.palettes = onlyBadge ? badgePalettes() : Object.values(palettes);
  } else if (!paletteExplicit && onlyBadge) {
    args.palettes = [getPalette(BADGE_DEFAULT_PALETTE)];
  }
  if (onlyBadge) {
    for (const palette of args.palettes) assertBadgePalette(palette);
  }
  args.outDir = resolve(args.outDir);
  return args;
}

export async function runLogo(argv: string[]): Promise<void> {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(
      `pzz logo: ${error instanceof Error ? error.message : error}`,
    );
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  if (args.help) {
    console.log(usage);
    return;
  }

  for (const palette of args.palettes) {
    const contrast = paletteContrast(palette);
    if (contrast.mark < 3) {
      console.warn(
        `warning: palette "${palette.name}" mark contrast is ${contrast.mark.toFixed(2)}:1`,
      );
    }
    if (contrast.text < 4.5) {
      console.warn(
        `warning: palette "${palette.name}" text contrast is ${contrast.text.toFixed(2)}:1`,
      );
    }
  }

  let result: ReturnType<typeof generateLogos>;
  try {
    result = generateLogos({
      name: args.name,
      outDir: args.outDir,
      styles: args.styles,
      palettes: args.palettes,
      variant: args.variant,
      force: args.force,
    });
  } catch (error) {
    console.error(
      `pzz logo: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(`pzz logo ${args.name}`);
  for (const file of result.written) console.log(`  wrote ${file}`);
  for (const file of result.skipped) console.log(`  skipped ${file}`);
}
