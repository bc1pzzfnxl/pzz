import { afterEach, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateInitLogos, generateLogos } from "../scripts/lib/logo/files.ts";
import { loadFont } from "../scripts/lib/logo/fonts.ts";
import {
  badgeLabel,
  logoSlug,
  logoTitle,
  projectLabel,
} from "../scripts/lib/logo/label.ts";
import {
  BADGE_MARK_PATH,
  layoutBadge,
  layoutLogo,
} from "../scripts/lib/logo/layout.ts";
import {
  BADGE_PALETTES,
  contrastRatio,
  getPalette,
  paletteContrast,
} from "../scripts/lib/logo/palettes.ts";
import { renderLogo } from "../scripts/lib/logo/render.ts";
import { parseArgs } from "../scripts/logo.ts";

const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-logo-"));
  dirs.push(dir);
  return dir;
}

function pathWidth(d: string): number {
  const numbers = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const xs = numbers.filter((_, index) => index % 2 === 0);
  return Math.max(...xs) - Math.min(...xs);
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("palettes", () => {
  test("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
  });

  test("the default palettes pass the mark and text thresholds", () => {
    for (const name of [
      "ink",
      "paper",
      "cobalt",
      "forest",
      "plum",
      "ember",
      "slate",
      "mono",
      "tile",
    ]) {
      const contrast = paletteContrast(getPalette(name));
      expect(contrast.mark).toBeGreaterThanOrEqual(3);
      expect(contrast.text).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("badge palettes are the dark tiles and pass the thresholds", () => {
    expect(BADGE_PALETTES).not.toContain("paper");
    expect(BADGE_PALETTES).not.toContain("mono");
    for (const name of BADGE_PALETTES) {
      const contrast = paletteContrast(getPalette(name));
      expect(contrast.mark).toBeGreaterThanOrEqual(3);
      expect(contrast.text).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("labels", () => {
  test("derives the project label and slug", () => {
    expect(projectLabel("pzz cms")).toBe("CMS");
    expect(projectLabel("pzz-cms-dev")).toBe("CMS DEV");
    expect(projectLabel("@scope/foo")).toBe("FOO");
    expect(projectLabel("pzz")).toBeNull();

    expect(logoSlug("pzz cms")).toBe("pzz-cms");
    expect(logoSlug("cms")).toBe("pzz-cms");
    expect(logoSlug("@scope/foo")).toBe("pzz-foo");
    expect(logoSlug("pzz")).toBe("pzz");
    expect(logoTitle("pzz-cms")).toBe("pzz cms");
    expect(badgeLabel("pzz")).toBe("PZZ");
    expect(badgeLabel("pzz-cms")).toBe("PZZ-CMS");
    expect(badgeLabel("cms")).toBe("PZZ-CMS");
    expect(badgeLabel("@scope/foo")).toBe("PZZ-FOO");
  });
});

describe("renderLogo", () => {
  test("renders a badge with paths, title and desc", () => {
    const svg = renderLogo({
      name: "pzz-cms",
      style: "pixel",
      palette: getPalette("ink"),
      variant: "badge",
    });
    expect(svg).toContain('role="img"');
    expect(svg).toContain('<title id="title">pzz cms</title>');
    expect(svg).toContain('<desc id="desc">');
    expect(svg).toContain("<path");
    expect(svg).toContain('data-style="pixel"');
    expect(svg).toContain('data-palette="ink"');
    expect(svg).toContain('fill="#0B0B0F"');
    expect(svg).toContain('fill="#FAFAF9"');
    expect(svg).toContain('fill="#D4D4D8"');
    expect(svg).not.toContain("<text");
  });

  test("soft and pixel use different tile radii", () => {
    const pixel = renderLogo({
      name: "pzz-cms",
      style: "pixel",
      palette: getPalette("ink"),
      variant: "badge",
    });
    const soft = renderLogo({
      name: "pzz-cms",
      style: "soft",
      palette: getPalette("ink"),
      variant: "badge",
    });
    expect(pixel).toContain('rx="0"');
    expect(soft).toContain('rx="96"');
    expect(pixel).not.toBe(soft);
  });

  test("badge uses the double-Z mark and the full name", () => {
    const svg = renderLogo({
      name: "pzz-cms",
      style: "badge",
      palette: getPalette("tile"),
      variant: "badge",
    });
    expect(svg).toContain('data-style="badge"');
    expect(svg).toContain('fill="#3157D5"');
    expect(svg).toContain('fill="#FFF4D6"');
    expect(svg).toContain(BADGE_MARK_PATH);
    expect(svg).toContain("scale(0.72)");
    expect(svg).not.toContain("<text");
  });

  test("badge honors the chosen palette tints", () => {
    const svg = renderLogo({
      name: "pzz-cms",
      style: "badge",
      palette: getPalette("plum"),
      variant: "badge",
    });
    expect(svg).toContain('data-palette="plum"');
    expect(svg).toContain('fill="#4C1D95"');
    expect(svg).toContain('fill="#F3E8FF"');
    expect(svg).toContain('fill="#E9D5FF"');
    expect(svg).not.toContain('fill="#3157D5"');
  });

  test("badge mark-only has no name underneath", () => {
    const svg = renderLogo({
      name: "pzz-cms",
      style: "badge",
      palette: getPalette("tile"),
      variant: "mark",
    });
    expect(svg).toContain(BADGE_MARK_PATH);
    expect(svg).not.toContain("scale(");
    expect(svg.match(/<path/g)).toHaveLength(2);
  });

  test("keeps a normal badge name on one line", () => {
    const layout = layoutBadge(
      loadFont("badge", "label"),
      badgeLabel("pzz-cms"),
    );
    expect(layout.lines).toHaveLength(1);
  });

  test("wraps a long badge name onto two lines", () => {
    const name = `pzz-${"x".repeat(60)}`;
    const layout = layoutBadge(loadFont("badge", "label"), badgeLabel(name));
    expect(layout.lines).toHaveLength(2);
    for (const line of layout.lines) {
      expect(pathWidth(line.d)).toBeGreaterThan(0);
      expect(pathWidth(line.d)).toBeLessThanOrEqual(312);
    }

    const svg = renderLogo({
      name,
      style: "badge",
      palette: getPalette("tile"),
      variant: "badge",
    });
    expect(svg.match(/<path/g)).toHaveLength(4);
  });

  test("handles a long project name", () => {
    const fonts = {
      mark: loadFont("pixel", "mark"),
      label: loadFont("pixel", "label"),
    };
    const layout = layoutLogo(
      fonts,
      "A VERY LONG PROJECT NAME THAT NEEDS FITTING",
      "pixel",
    );
    expect(layout.lines.length).toBeGreaterThan(0);
    expect(layout.lines.every((line) => line.d.length > 0)).toBe(true);
  });
});

describe("generateLogos", () => {
  test("writes a pixel badge once", () => {
    const dir = temp();
    const first = generateLogos({
      name: "pzz-cms",
      outDir: dir,
      styles: ["pixel"],
      palettes: [getPalette("ink")],
    });
    expect(first.written).toHaveLength(1);
    expect(existsSync(join(dir, "pzz-cms-pixel.svg"))).toBe(true);

    const second = generateLogos({
      name: "pzz-cms",
      outDir: dir,
      styles: ["pixel"],
      palettes: [getPalette("ink")],
    });
    expect(second.written).toHaveLength(0);
    expect(second.skipped).toHaveLength(1);
  });

  test("writes a badge", () => {
    const dir = temp();
    const first = generateLogos({
      name: "pzz-cms",
      outDir: dir,
      styles: ["badge"],
    });
    expect(first.written).toHaveLength(1);
    expect(existsSync(join(dir, "pzz-cms.svg"))).toBe(true);
    const svg = readFileSync(join(dir, "pzz-cms.svg"), "utf8");
    expect(svg).toContain('data-palette="tile"');
    expect(svg).toContain("#3157D5");
  });

  test("writes a colored badge with a palette suffix", () => {
    const dir = temp();
    const first = generateLogos({
      name: "pzz-cms",
      outDir: dir,
      styles: ["badge"],
      palettes: [getPalette("plum")],
    });
    expect(first.written).toHaveLength(1);
    expect(existsSync(join(dir, "pzz-cms-plum.svg"))).toBe(true);
    expect(readFileSync(join(dir, "pzz-cms-plum.svg"), "utf8")).toContain(
      "#4C1D95",
    );
  });

  test("writes a colored badge mark with a palette suffix", () => {
    const dir = temp();
    generateLogos({
      name: "pzz-cms",
      outDir: dir,
      styles: ["badge"],
      palettes: [getPalette("forest")],
      variant: "mark",
    });
    expect(existsSync(join(dir, "pzz-cms-mark-forest.svg"))).toBe(true);
    expect(
      readFileSync(join(dir, "pzz-cms-mark-forest.svg"), "utf8"),
    ).toContain("#14532D");
  });

  test("writes every badge palette, default tile unsuffixed", () => {
    const dir = temp();
    const first = generateLogos({
      name: "pzz-cms",
      outDir: dir,
      styles: ["badge"],
      palettes: BADGE_PALETTES.map((name) => getPalette(name)),
    });
    expect(first.written).toHaveLength(BADGE_PALETTES.length);
    expect(existsSync(join(dir, "pzz-cms.svg"))).toBe(true);
    expect(existsSync(join(dir, "pzz-cms-plum.svg"))).toBe(true);
    expect(existsSync(join(dir, "pzz-cms-tile.svg"))).toBe(false);
  });

  test("rejects light palettes for the badge tile", () => {
    const dir = temp();
    expect(() =>
      generateLogos({
        name: "pzz-cms",
        outDir: dir,
        styles: ["badge"],
        palettes: [getPalette("paper")],
      }),
    ).toThrow("cannot color the badge tile");
  });

  test("rejects an ineligible palette before writing anything", () => {
    const dir = temp();
    expect(() =>
      generateLogos({
        name: "pzz-cms",
        outDir: dir,
        styles: ["badge"],
        palettes: [getPalette("tile"), getPalette("paper")],
      }),
    ).toThrow("cannot color the badge tile");
    expect(existsSync(join(dir, "pzz-cms.svg"))).toBe(false);
  });

  test("init logos create only the badge and the favicon", () => {
    const dir = temp();
    generateInitLogos("pzz-cms", dir);
    for (const file of ["favicon.svg", "logo.svg"]) {
      expect(existsSync(join(dir, file))).toBe(true);
    }
    for (const file of ["logo-pixel.svg", "logo-soft.svg"]) {
      expect(existsSync(join(dir, file))).toBe(false);
    }
    expect(readFileSync(join(dir, "favicon.svg"), "utf8")).toContain("pzz cms");
    expect(readFileSync(join(dir, "favicon.svg"), "utf8")).toContain("#3157D5");
    expect(readFileSync(join(dir, "favicon.svg"), "utf8")).not.toContain(
      "scale(",
    );
  });

  test("force overwrites an existing file", () => {
    const dir = temp();
    const file = join(dir, "pzz-cms-pixel.svg");
    writeFileSync(file, "old", "utf8");
    const result = generateLogos({
      name: "pzz-cms",
      outDir: dir,
      styles: ["pixel"],
      palettes: [getPalette("ink")],
      force: true,
    });
    expect(result.written).toContain(file);
    expect(readFileSync(file, "utf8")).not.toBe("old");
  });
});

describe("logo cli", () => {
  test("accepts the badge style explicitly", () => {
    const args = parseArgs(["--style", "badge"]);
    expect(args.styles).toEqual(["badge"]);
    expect(args.palettes.map((palette) => palette.name)).toEqual(["tile"]);
  });

  test("keeps ink for the typographic styles", () => {
    expect(
      parseArgs(["--style", "soft"]).palettes.map((palette) => palette.name),
    ).toEqual(["ink"]);
  });

  test("rejects light palettes for the badge", () => {
    expect(() => parseArgs(["--palette", "paper"])).toThrow(
      "cannot color the badge tile",
    );
  });

  test("rejects a missing value for --style", () => {
    expect(() => parseArgs(["--style"])).toThrow(
      "--style requires badge, soft, pixel or both",
    );
    expect(() => parseArgs(["--style", "unknown"])).toThrow(
      'unknown style "unknown"',
    );
  });
});
