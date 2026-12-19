---
name: pzz-logo
description: Use to generate or update a project's square pzz logo (double-Z badge / brand mark) with pzz:logo, when the task mentions pzz logo, project logo, badge, favicon generation, palette, logo style, or brand mark. Not for environment-tinted favicons (use pzz-env-style) or generic UI icons.
---

# pzz logo

The project installs pzz as a devDependency and exposes `bun run pzz:logo`.

## Generate

```bash
bun run pzz:logo "pzz cms"
bun run pzz:logo "pzz cms" --style pixel
bun run pzz:logo "pzz cms" --palette ember
bun run pzz:logo "pzz cms" --all-palettes
bun run pzz:logo "pzz cms" --mark-only
bun run pzz:logo "pzz cms" --out public --force
```

- Default (no `--style`): double-Z badge on the `tile` (cobalt) palette; the
  full name (`PZZ` or `PZZ-<project>`) in OpenMono Bold underneath.
- `soft`: Allo Bold for `pzz`, Allo Medium for the project name.
- `pixel`: Geist Pixel Square.
- Palettes: `ink`, `paper`, `cobalt`, `forest`, `plum`, `ember`, `slate`, `mono`, `tile`.
- Badge palettes (tile colors): `tile`, `cobalt`, `ink`, `forest`, `plum`,
  `ember`, `slate`. `paper`/`mono` are rejected for the badge.
- Default output: `public/`.
- Without `--force`, existing files are skipped.
- A normal `bun run pzz:init` writes `favicon.svg` (badge mark only) and
  `logo.svg` when they do not exist (disable with `--no-logo`). Generate the
  typographic exports with `--style soft` / `--style pixel` when a project
  needs them.

## Site assets

`pzz logo` is generic: pass the project name, it derives the slug and the
full badge name. The canonical project logo is the badge (`<slug>.svg` for
the default `tile` palette, `<slug>-<palette>.svg` otherwise): the double-Z
mark plus `PZZ` / `PZZ-<project>` underneath (e.g. `pzz-cms.svg` for
"pzz cms"). `<slug>-mark.svg` / `<slug>-mark-<palette>.svg` is the same
badge without the name; `<slug>-soft.svg` / `<slug>-pixel.svg` are
typographic export variants.

Every project site uses the badge identity: the mark only in small slots,
the full badge when it is displayed large. Never a typographic mark as the
site identity. Long names wrap onto two lines under the mark.

- Tile color is per project: pick `--palette` when the project is branded
  (default: `tile` cobalt) so tabs and icons distinguish projects. The mark
  and name take the palette tints on the tile color.
- Favicon (`favicon.svg`): the badge mark only, in the project's palette.
  `bun run pzz:logo "<name>" --palette <palette> --mark-only --out public --force`,
  then rename the output to `favicon.svg`.
- Header logo (`logo-mark.svg`): the same badge identity and palette as the
  favicon. In a small slot next to a product name, use the mark-only output
  renamed to `logo-mark.svg`. Use the full badge only when the slot is large
  enough for the name to stay readable (roughly 64 px and up) and no product
  name sits beside it. Regenerate favicon, logo and header together with
  the same palette whenever the tile color changes.
- Before renaming onto an existing asset (`logo-mark.svg`,
  `logo-mark-dark.svg`, ...), grep the codebase for its references. Keep
  referenced theme variants intact; delete only unreferenced duplicates.

## Rules

- The badge is the project logo: full `PZZ` / `PZZ-<project>` name below the
  mark. Its tile color is per project via `--palette` (default `tile`).
  Soft/pixel: `pzz` centered, project name below, `pzz ` prefix stripped.
- Do not overwrite an existing brand asset without checking.
- Run `bun run pzz:logo --help` for the current flags.
