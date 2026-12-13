---
name: pzz-logo
description: Use to generate or update a project's square pzz logo, when the task mentions pzz logo, project logo, favicon, palette, logo style, or brand mark.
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

- Default (no `--style`): double-Z badge on the cobalt tile; the full name
  (`PZZ` or `PZZ-<project>`) in OpenMono Bold underneath.
- `soft`: Allo Bold for `pzz`, Allo Medium for the project name.
- `pixel`: Geist Pixel Square.
- Palettes: `ink`, `paper`, `cobalt`, `forest`, `plum`, `ember`, `slate`, `mono`, `tile`.
- Default output: `public/`.
- Without `--force`, existing files are skipped.
- `bun run pzz:init --logo` writes `favicon.svg` (badge mark only),
  `logo.svg`, `logo-pixel.svg` and `logo-soft.svg` when they do not exist.

## Site assets

Generated names: `<slug>.svg` (badge), `<slug>-mark.svg` (badge mark only),
`<slug>-soft.svg` / `<slug>-pixel.svg` (typographic badges).

- Favicon (`favicon.svg`): the badge mark only.
  `bun run pzz:logo "<name>" --mark-only --out public --force`, then rename
  the output to `favicon.svg`.
- Header logo (`logo-mark.svg`): a typographic mark, not the badge tile.
  `bun run pzz:logo "<name>" --style soft --mark-only --palette mono --force`
  (or `--style pixel`), then rename the output to `logo-mark.svg`. Pick the
  palette whose letters read on the header background in both themes.
- Before renaming onto an existing asset (`logo-mark.svg`,
  `logo-mark-dark.svg`, ...), grep the codebase for its references and keep
  theme variants intact.

## Rules

- Soft/pixel: `pzz` centered, project name below, `pzz ` prefix stripped.
  Badge: full `PZZ` / `PZZ-<project>` name below the mark.
- Do not overwrite an existing brand asset without checking.
- Run `bun run pzz:logo --help` for the current flags.
