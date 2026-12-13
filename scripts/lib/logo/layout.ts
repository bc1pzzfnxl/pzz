import type TextToSVG from "text-to-svg";
import type { LogoStyle } from "./fonts.ts";

export const SIZE = 512;
const PADDING = 48;
const MAX_WIDTH = SIZE - PADDING * 2;
const MARK_SIZE = 224;
const MARK_TRACKING = -0.02;
const LABEL_SIZE = 38;
const LABEL_MIN = 18;
const LABEL_TRACKING = 0.12;
const GAP = 44;
const LINE_GAP = 4;

type Fonts = { mark: TextToSVG; label: TextToSVG };

type Ink = {
  d: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
};

type LabelLine = {
  text: string;
  size: number;
  ink: Ink;
};

export type LogoLayout = {
  mark: { d: string };
  lines: Array<{ d: string }>;
  rectRadius: number;
};

function pathBounds(d: string): Omit<Ink, "d"> {
  const numbers = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (numbers.length < 2 || numbers.length % 2 !== 0) {
    throw new Error("Unexpected SVG path data");
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < numbers.length; index += 2) {
    const x = numbers[index] as number;
    const y = numbers[index + 1] as number;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function measureInk(
  font: TextToSVG,
  text: string,
  size: number,
  tracking: number,
): Ink {
  const d = font.getD(text, {
    x: 0,
    y: 0,
    fontSize: size,
    letterSpacing: tracking,
    kerning: true,
  });
  return { d, ...pathBounds(d) };
}

function placeInk(
  font: TextToSVG,
  text: string,
  size: number,
  tracking: number,
  ink: Ink,
  top: number,
): { x: number; y: number; d: string } {
  const x = (SIZE - ink.width) / 2 - ink.minX;
  const y = top - ink.minY;
  const d = font.getD(text, {
    x,
    y,
    fontSize: size,
    letterSpacing: tracking,
    kerning: true,
  });
  return { x, y, d };
}

function fitOneLine(font: TextToSVG, text: string): LabelLine | null {
  for (let size = LABEL_SIZE; size >= LABEL_MIN; size -= 1) {
    const ink = measureInk(font, text, size, LABEL_TRACKING);
    if (ink.width <= MAX_WIDTH) return { text, size, ink };
  }
  return null;
}

function splitLines(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2) return [text];
  let best = [text];
  let bestDiff = Number.POSITIVE_INFINITY;
  for (let index = 1; index < words.length; index += 1) {
    const first = words.slice(0, index).join(" ");
    const second = words.slice(index).join(" ");
    const diff = Math.abs(first.length - second.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = [first, second];
    }
  }
  return best;
}

function fitLabel(font: TextToSVG, label: string): LabelLine[] {
  const one = fitOneLine(font, label);
  if (one) return [one];

  const parts = splitLines(label);
  if (parts.length === 2) {
    for (let size = LABEL_SIZE; size >= LABEL_MIN; size -= 1) {
      const inks = parts.map((part) =>
        measureInk(font, part, size, LABEL_TRACKING),
      );
      const [first, second] = inks;
      if (
        first &&
        second &&
        first.width <= MAX_WIDTH &&
        second.width <= MAX_WIDTH
      ) {
        return parts.map((text, index) => ({
          text,
          size,
          ink: inks[index] as Ink,
        }));
      }
    }
  }

  const initials = label
    .split(/\s+/)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  const initialLine = fitOneLine(font, initials);
  if (initialLine) return [initialLine];

  let truncated = label;
  while (
    truncated.length > 1 &&
    measureInk(font, `${truncated}…`, LABEL_MIN, LABEL_TRACKING).width >
      MAX_WIDTH
  ) {
    truncated = truncated.slice(0, -1);
  }
  return [
    {
      text: `${truncated}…`,
      size: LABEL_MIN,
      ink: measureInk(font, `${truncated}…`, LABEL_MIN, LABEL_TRACKING),
    },
  ];
}

export function layoutLogo(
  fonts: Fonts,
  label: string | null,
  style: LogoStyle,
): LogoLayout {
  let markSize = MARK_SIZE;
  let markInk = measureInk(fonts.mark, "pzz", markSize, MARK_TRACKING);
  if (markInk.width > MAX_WIDTH) {
    markSize = Math.floor((markSize * MAX_WIDTH) / markInk.width);
    markInk = measureInk(fonts.mark, "pzz", markSize, MARK_TRACKING);
  }

  const lines = label ? fitLabel(fonts.label, label) : [];
  const labelGap = lines.length > 0 ? GAP : 0;
  const labelHeight =
    lines.reduce((total, line) => total + line.ink.height, 0) +
    Math.max(0, lines.length - 1) * LINE_GAP;
  const totalHeight = markInk.height + labelGap + labelHeight;
  const top = (SIZE - totalHeight) / 2;

  const mark = placeInk(
    fonts.mark,
    "pzz",
    markSize,
    MARK_TRACKING,
    markInk,
    top,
  );

  let lineTop = top + markInk.height + labelGap;
  const renderedLines = lines.map((line) => {
    const placed = placeInk(
      fonts.label,
      line.text,
      line.size,
      LABEL_TRACKING,
      line.ink,
      lineTop,
    );
    lineTop += line.ink.height + LINE_GAP;
    return { d: placed.d };
  });

  return {
    mark: { d: mark.d },
    lines: renderedLines,
    rectRadius: style === "soft" ? 96 : 0,
  };
}

export const BADGE_PLATE_PATH =
  "M144 48h224a96 96 0 0 1 96 96v224a96 96 0 0 1-96 96H144a96 96 0 0 1-96-96V144a96 96 0 0 1 96-96Z";

export const BADGE_MARK_PATH =
  "M128 112h256v40l-192 48h192v40H128v-40l192-48H128Zm0 160h256v40l-192 48h192v40H128v-40l192-48H128Z";

/** Authored bounds of the badge mark inside its 512 canvas. */
export const BADGE_MARK_ORIGIN = { x: 128, y: 112 } as const;
const BADGE_MARK_WIDTH = 256;
const BADGE_MARK_HEIGHT = 288;

/** Badge scale for the mark, from the reference placement. */
const BADGE_MARK_SCALE = 0.72;

const BADGE_TEXT_START_SIZE = 89;
const BADGE_TEXT_MAX_WIDTH = 312;
const BADGE_TEXT_MIN_SIZE = 10;
const BADGE_TEXT_TWO_LINE_MIN_SIZE = 1;

export type BadgeLayout = {
  mark: { scale: number; x: number; y: number };
  lines: Array<{ d: string }>;
};

type BadgeLine = {
  text: string;
  size: number;
  ink: Ink;
};

type BadgeSplit = {
  left: string;
  right: string;
  hyphen: boolean;
};

function fitBadgeLine(font: TextToSVG, text: string): BadgeLine | null {
  for (
    let size = BADGE_TEXT_START_SIZE;
    size >= BADGE_TEXT_MIN_SIZE;
    size -= 1
  ) {
    const ink = measureInk(font, text, size, LABEL_TRACKING);
    if (ink.width <= BADGE_TEXT_MAX_WIDTH) return { text, size, ink };
  }
  return null;
}

/**
 * Candidate breaks for a badge name. Hyphens are preferred so the name breaks
 * between words; an arbitrary break near the middle covers unbroken slugs.
 */
function badgeSplits(text: string): BadgeSplit[] {
  const splits: BadgeSplit[] = [];
  const seen = new Set<string>();
  const add = (left: string, right: string, hyphen: boolean) => {
    if (!left || !right) return;
    const key = `${left}\u0000${right}`;
    if (seen.has(key)) return;
    seen.add(key);
    splits.push({ left, right, hyphen });
  };

  for (let index = 1; index < text.length; index += 1) {
    if (text[index - 1] === "-") {
      add(text.slice(0, index - 1), text.slice(index), true);
    }
  }
  for (let index = 1; index < text.length; index += 1) {
    if (text[index - 1] === "-" || text[index] === "-") continue;
    add(text.slice(0, index), text.slice(index), false);
  }
  return splits;
}

function bestBadgeSplit(text: string): BadgeSplit {
  const splits = badgeSplits(text);
  let best = splits[0];
  if (!best) throw new Error(`Cannot split badge name "${text}"`);
  let bestScore = Number.POSITIVE_INFINITY;
  for (const split of splits) {
    // OpenMono is monospaced, so character count approximates line width.
    // Prefer a hyphen break when two splits are equally balanced.
    const score =
      Math.max(split.left.length, split.right.length) +
      (split.hyphen ? 0 : 0.5);
    if (score < bestScore) {
      best = split;
      bestScore = score;
    }
  }
  return best;
}

function fitBadgeLines(font: TextToSVG, text: string): BadgeLine[] {
  const single = fitBadgeLine(font, text);
  if (single) return [single];

  const split = bestBadgeSplit(text);
  for (
    let size = BADGE_TEXT_START_SIZE;
    size >= BADGE_TEXT_TWO_LINE_MIN_SIZE;
    size -= 1
  ) {
    const left = measureInk(font, split.left, size, LABEL_TRACKING);
    const right = measureInk(font, split.right, size, LABEL_TRACKING);
    if (
      left.width <= BADGE_TEXT_MAX_WIDTH &&
      right.width <= BADGE_TEXT_MAX_WIDTH
    ) {
      return [
        { text: split.left, size, ink: left },
        { text: split.right, size, ink: right },
      ];
    }
  }

  // A two-line name that still overflows at 1px is not a realistic slug; keep
  // the smallest size rather than throwing on a corner case.
  const size = BADGE_TEXT_TWO_LINE_MIN_SIZE;
  return [
    {
      text: split.left,
      size,
      ink: measureInk(font, split.left, size, LABEL_TRACKING),
    },
    {
      text: split.right,
      size,
      ink: measureInk(font, split.right, size, LABEL_TRACKING),
    },
  ];
}

/**
 * Badge layout for the default style (mark scale 0.72, full name under it).
 * Names that do not fit on one line wrap onto two lines instead of overflowing
 * the tile. The whole block is centred in the tile, like `layoutLogo` centres
 * mark and label on the plain canvas.
 */
export function layoutBadge(font: TextToSVG, text: string): BadgeLayout {
  const badgeLines = fitBadgeLines(font, text);
  const lineGap = badgeLines.length > 1 ? LINE_GAP : 0;
  const textHeight =
    badgeLines.reduce((total, line) => total + line.ink.height, 0) +
    Math.max(0, badgeLines.length - 1) * lineGap;
  const markWidth = BADGE_MARK_WIDTH * BADGE_MARK_SCALE;
  const markHeight = BADGE_MARK_HEIGHT * BADGE_MARK_SCALE;
  const totalHeight = markHeight + GAP + textHeight;
  const markTop = SIZE / 2 - totalHeight / 2;

  let lineTop = markTop + markHeight + GAP;
  const placedLines = badgeLines.map((line) => {
    const placed = placeInk(
      font,
      line.text,
      line.size,
      LABEL_TRACKING,
      line.ink,
      lineTop,
    );
    lineTop += line.ink.height + lineGap;
    return { d: placed.d };
  });

  return {
    mark: {
      scale: BADGE_MARK_SCALE,
      x: SIZE / 2 - markWidth / 2,
      y: markTop,
    },
    lines: placedLines,
  };
}
