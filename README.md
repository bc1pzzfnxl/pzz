# pzz

<p>
  <img src="./assets/logos/pzz-pixel.svg" width="96" height="96" alt="pzz logo">
</p>

`pzz` is a small Bun CLI that initializes the per-repo tooling I use:
**portless** for stable local URLs, **lat.md** for a codebase knowledge graph,
**env.style** for environment-tinted favicons, and square typographic **logos**.

It does not scaffold an app. It adds the tooling to an existing project.

## Install

No global install. Run the CLI from GitHub with `bunx`:

```bash
bunx github:bc1pzzfnxl/pzz init
```

`bunx` caches the package. Pin a commit with
`github:bc1pzzfnxl/pzz#<sha>`.

## Usage

```bash
cd my-project
bunx github:bc1pzzfnxl/pzz init
```

In the examples below, `pzz` is shorthand for
`bunx github:bc1pzzfnxl/pzz`.

`pzz init`:

- requires a `package.json`;
- runs `git init` if the repo has no `.git`;
- adds `portless` and `lat.md`, plus `env.style` on Next/Vite, as exact
  devDependencies;
- adds `dev:portless`, `lat:init` and `lat:check` scripts;
- wraps `next.config.*` or `vite.config.*` for env.style with an AST patch
  (`magicast`) and prints the diff;
- with `--logo`, writes `public/favicon.svg`, `public/logo-pixel.svg` and
  `public/logo-soft.svg` when they do not exist;
- writes a minimal `AGENTS.md` if none exists;
- leaves `docs/agents/` to the `setup-matt-pocock-skills` skill;
- never commits.

Options:

```bash
pzz init --dry-run          # show the plan and config diff, write nothing
pzz init --yes              # non-interactive; skip the interactive lat init
pzz init --no-portless      # skip portless
pzz init --no-lat           # skip lat.md
pzz init --no-env-style     # skip env.style
pzz init --no-write-config  # add env.style but do not edit the config
pzz init --logo             # generate logos in public/ when none exist
```

If `package.json` is missing, `pzz init` stops and asks you to scaffold the app
first. env.style is patched automatically on Next/Vite; Astro is skipped until
the Vite plugin is verified there.

## Logos

`pzz logo` generates a square typographic logo: `pzz` centered, the project
name below.

```bash
bunx github:bc1pzzfnxl/pzz logo "pzz cms"   # two styles in public/
pzz logo "pzz cms" --style pixel            # one style
pzz logo "pzz cms" --palette ember          # one palette
pzz logo "pzz cms" --all-palettes           # every palette
pzz logo "pzz cms" --mark-only              # pzz only, without the project name
pzz logo "pzz cms" --out public             # output directory
```

Two styles:

- `soft` uses **Allo Bold** for `pzz` and Allo Medium for the project name;
- `pixel` uses **Geist Pixel Square**.

Palettes: `ink`, `paper`, `cobalt`, `forest`, `plum`, `ember`, `slate`, `mono`.
The generator checks WCAG contrast: 3:1 for the mark and 4.5:1 for the project
name.

`pzz init --logo` writes the default `ink` set into `public/`:
`favicon.svg` (pixel, with the project name), `logo-pixel.svg` and
`logo-soft.svg`. Existing files are never overwritten.

## Agent skills

The per-repo config for the Matt Pocock engineering skills lives in
`docs/agents/`: issue tracker, triage labels and domain docs. `pzz init` does not
create it; run the `setup-matt-pocock-skills` skill in the target repo.

## Development

```bash
bun install
bun run lint        # Biome
bun run typecheck   # tsc --noEmit
bun test            # unit tests
bun scripts/cli.ts init /path/to/project --dry-run
bun scripts/cli.ts logo --out assets/logos
```

## Layout

| Path | Purpose |
| --- | --- |
| `scripts/cli.ts` | The `pzz` binary; routes `pzz init`. |
| `scripts/init.ts` | Init executor: git, dependencies, scripts, config patch. |
| `scripts/logo.ts` | The `pzz logo` command. |
| `scripts/lib/init-plan.ts` | Framework detection and init plan. |
| `scripts/lib/env-style.ts` | magicast patches for Next/Vite configs. |
| `scripts/lib/logo/` | Palette, font, label, layout and SVG rendering. |
| `assets/fonts/` | Allo and Geist Pixel static OTFs, with their OFL licences. |
| `assets/logos/` | Generated reference logos (`pzz`, `pzz-cms`). |
| `tests/` | Unit tests for init, env.style and logos. |
| `docs/agents/` | Per-repo config for the Matt Pocock engineering skills. |
| `AGENTS.md` | Global guidance. Identical to `~/.config/opencode/AGENTS.md`. |
| `CONTRIBUTING.md` | Commands, layout and conventions for this repo. |
