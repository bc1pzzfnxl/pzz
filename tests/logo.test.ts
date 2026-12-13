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
import { BADGE_MARK_PATH, layoutLogo } from "../scripts/lib/logo/layout.ts";
import {
  contrastRatio,
  getPalette,
  paletteContrast,
} from "../scripts/lib/logo/palettes.ts";
import { renderLogo } from "../scripts/lib/logo/render.ts";

const dirs: string[] = [];

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "pzz-logo-"));
  dirs.push(dir);
  return dir;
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
      palette: getPalette("ink"),
      variant: "badge",
    });
    expect(svg).toContain('data-style="badge"');
    expect(svg).toContain('fill="#3157D5"');
    expect(svg).toContain('fill="#FFF4D6"');
    expect(svg).toContain(BADGE_MARK_PATH);
    expect(svg).toContain("scale(0.72)");
    expect(svg).not.toContain("<text");
  });

  test("badge mark-only has no name underneath", () => {
    const svg = renderLogo({
      name: "pzz-cms",
      style: "badge",
      palette: getPalette("ink"),
      variant: "mark",
    });
    expect(svg).toContain(BADGE_MARK_PATH);
    expect(svg).not.toContain("scale(");
    expect(svg.match(/<path/g)).toHaveLength(2);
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
      palettes: [getPalette("ink")],
    });
    expect(first.written).toHaveLength(1);
    expect(existsSync(join(dir, "pzz-cms.svg"))).toBe(true);
  });

  test("init logos create favicon and both styles", () => {
    const dir = temp();
    generateInitLogos("pzz-cms", dir);
    for (const file of [
      "favicon.svg",
      "logo-pixel.svg",
      "logo-soft.svg",
      "logo.svg",
    ]) {
      expect(existsSync(join(dir, file))).toBe(true);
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
