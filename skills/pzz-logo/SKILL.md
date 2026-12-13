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

`pzz logo` is generic: pass the project name, it derives the slug and the
full badge name. The canonical project logo is the badge (`<slug>.svg`):
the double-Z mark plus `PZZ` / `PZZ-<project>` underneath (e.g. `pzz-cms.svg`
for "pzz cms"). `<slug>-mark.svg` is the same badge without the name;
`<slug>-soft.svg` / `<slug>-pixel.svg` are the typographic variants.

- Favicon (`favicon.svg`): the badge mark only.
  `bun run pzz:logo "<name>" --mark-only --out public --force`, then rename
  the output to `favicon.svg`.
- Header logo (`logo-mark.svg`): the same badge identity as the favicon. In
  a small slot next to a product name, use `<slug>-mark.svg` renamed to
  `logo-mark.svg`. Use the full `<slug>.svg` only when the slot is large
  enough for the name to stay readable (roughly 64 px and up) and no product
  name sits beside it. Reserve a typographic mark (`--style soft|pixel
  --mark-only`) for a site whose existing identity is already typographic.
- Before renaming onto an existing asset (`logo-mark.svg`,
  `logo-mark-dark.svg`, ...), grep the codebase for its references. Keep
  referenced theme variants intact; delete only unreferenced duplicates.

## Rules

- The badge is the project logo: full `PZZ` / `PZZ-<project>` name below the
  mark. Soft/pixel: `pzz` centered, project name below, `pzz ` prefix stripped.
- Do not overwrite an existing brand asset without checking.
- Run `bun run pzz:logo --help` for the current flags.
