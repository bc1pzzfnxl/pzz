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
bun run pzz:logo "pzz cms" --style gpt
bun run pzz:logo "pzz cms" --palette ember
bun run pzz:logo "pzz cms" --all-palettes
bun run pzz:logo "pzz cms" --mark-only
bun run pzz:logo "pzz cms" --out public --force
```

- `soft`: Allo Bold for `pzz`, Allo Medium for the project name.
- `pixel`: Geist Pixel Square.
- `gpt`: double-Z mark on the cobalt tile; the full name (`PZZ` or
  `PZZ-<project>`) in Allo Bold underneath. Colors are fixed to the tile.
- Palettes: `ink`, `paper`, `cobalt`, `forest`, `plum`, `ember`, `slate`, `mono`, `gpt`.
- Default output: `public/`.
- Without `--force`, existing files are skipped.
- `bun run pzz:init --logo` writes `favicon.svg` (gpt badge),
  `logo-pixel.svg`, `logo-soft.svg` and `logo-gpt.svg` when they do not exist.

## Rules

- `pzz` is centered; the project name is below, with the `pzz ` prefix stripped.
- Do not overwrite an existing brand asset without checking.
- Run `bun run pzz:logo --help` for the current flags.
