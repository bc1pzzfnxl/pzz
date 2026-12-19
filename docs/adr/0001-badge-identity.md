# 0001 — Badge identity for project logos

- Status: accepted
- Date: 2026-12-13

## Context

The first pzz logos were square typographic tiles: `pzz` centered with the
project name below. Project sites then used the same typographic mark as their
identity, so every project looked alike and none of them carried the pzz brand.

A project logo must do two jobs: stay recognisable as pzz and distinguish one
project from another. A fixed double-Z mark gives the recognition; a per-project
tile color gives the distinction without redrawing the mark.

## Decision

- The default logo is the **badge**: the double-Z mark with `PZZ` or
  `PZZ-<project>` in OpenMono Bold underneath, on a palette tile.
- A name that does not fit on one line wraps onto two lines under the mark;
  short names stay on one line.
- The tile color is per project via `--palette` (`tile` cobalt by default), and
  the mark and name take the palette tints.
- `soft` (Allo) and `pixel` (Geist Pixel Square) remain **export variants**,
  generated with `--style`; they are never the site identity.
- A normal `bun run pzz:init` (or `pzz init`) writes only `public/favicon.svg`
  (badge mark) and `public/logo.svg` (full badge) when they are missing
  (`--no-logo` opts out). Typographic exports are generated on demand.
- Badge palettes are the dark tiles: `tile`, `cobalt`, `ink`, `forest`, `plum`,
  `ember`, `slate`. `paper` and `mono` are rejected because they cannot color
  the tile with enough contrast.
- Badge filenames are `<slug>.svg` / `<slug>-mark.svg` for the default `tile`
  palette, and `<slug>-<palette>.svg` / `<slug>-mark-<palette>.svg` otherwise.

## Consequences

- `hasLogo` treats a site as initialised when `favicon.*` and `logo.svg` exist;
  missing soft/pixel exports do not trigger a new generation.
- A project that still uses a typographic mark as its identity must regenerate
  the badge and its favicon with the same palette.
- The badge geometry in `scripts/lib/logo/layout.ts` is fixed; only the palette
  changes per project, plus the one-or-two-line name fallback.
- `pzz:update` runs the project's `pzz:init` after updating the dependency
  (since 0.15.0, ADR 0008), so new dependencies, scaffolds, the package-owned
  skills and the managed AGENTS notice are refreshed without a separate
  command.
