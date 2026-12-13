import { resolve } from "node:path";
import { generateLogos } from "./lib/logo/files.ts";
import type { LogoStyle } from "./lib/logo/fonts.ts";
import {
  DEFAULT_PALETTE,
  getPalette,
  type Palette,
  paletteContrast,
  palettes,
} from "./lib/logo/palettes.ts";
import type { LogoVariant } from "./lib/logo/render.ts";

type Args = {
  name: string;
  styles: LogoStyle[];
  palettes: Palette[];
  variant: LogoVariant;
  outDir: string;
  force: boolean;
  help: boolean;
};

const usage = `Usage: pzz logo [name] [options]

Generate a square typographic logo for a project.

Options:
  --style <soft|pixel|gpt|both> Logo style (default: both)
  --palette <name>           Palette (default: ink)
  --all-palettes             Generate every palette
  --mark-only                Mark only, without the project name
  --out <dir>                Output directory (default: public)
  --force                    Overwrite existing files
  --help, -h                 Show this help

Palettes: ${Object.keys(palettes).join(", ")}`;

function parseArgs(argv: string[]): Args {
  const args: Args = {
    name: "pzz",
    styles: ["soft", "pixel"],
    palettes: [getPalette(DEFAULT_PALETTE)],
    variant: "badge",
    outDir: "public",
    force: false,
    help: false,
  };
  const positional: string[] = [];
  let allPalettes = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case "--style": {
        const value = argv[++index];
        if (value === "soft") args.styles = ["soft"];
        else if (value === "pixel") args.styles = ["pixel"];
        else if (value === "gpt") args.styles = ["gpt"];
        else if (value === "both") args.styles = ["soft", "pixel"];
        else throw new Error(`unknown style "${value}"`);
        break;
      }
      case "--palette": {
        const value = argv[++index];
        if (!value) throw new Error("--palette requires a name");
        args.palettes = [getPalette(value)];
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
  if (allPalettes) args.palettes = Object.values(palettes);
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

  const result = generateLogos({
    name: args.name,
    outDir: args.outDir,
    styles: args.styles,
    palettes: args.palettes,
    variant: args.variant,
    force: args.force,
  });

  console.log(`pzz logo ${args.name}`);
  for (const file of result.written) console.log(`  wrote ${file}`);
  for (const file of result.skipped) console.log(`  skipped ${file}`);
}
