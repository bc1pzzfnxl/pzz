# pzz

<p>
  <img src="./assets/logos/pzz-pixel.svg" width="96" height="96" alt="pzz logo">
</p>

`pzz` is a small Bun CLI that initializes the per-repo tooling I use:
**portless** for stable local URLs, **lat.md** for a codebase knowledge graph,
**env.style** for environment-tinted favicons, and square typographic **logos**.

It lives inside each project as a nested clone in `tools/pzz`, with its own
`.git`. No global binary, no `bunx`, no PATH entry.

## Add pzz to a project

Clone pzz once, then run its setup command against the target project:

```bash
git clone https://github.com/bc1pzzfnxl/pzz.git
cd pzz
bun install
bun run setup ../my-project
```

`pzz setup`:

- runs `git init` if the target has no `.git`;
- clones pzz into `tools/pzz` (a nested git clone);
- adds `tools/pzz/` to the target's `.gitignore`;
- adds the `pzz:init`, `pzz:logo` and `pzz:update` scripts;
- adds `magicast` and `text-to-svg` to the target's devDependencies;
- installs `.agents/skills/pzz-logo/SKILL.md` so agents know how to use
  `pzz:logo`.

Use `bun run setup ../my-project --dry-run` to preview. To clone from a local
pzz checkout instead of GitHub, pass `--source <path>`.

`tools/pzz/` is ignored by the target repo. A fresh clone does not include pzz;
run `pzz setup` again, or clone it manually:

```bash
git clone https://github.com/bc1pzzfnxl/pzz.git tools/pzz
```

## Use it

From the target project:

```bash
bun run pzz:init --logo
```

`pzz:init`:

- requires a `package.json`;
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
bun run pzz:init --dry-run          # show the plan and config diff, write nothing
bun run pzz:init --yes              # non-interactive; skip the interactive lat init
bun run pzz:init --no-portless      # skip portless
bun run pzz:init --no-lat           # skip lat.md
bun run pzz:init --no-env-style     # skip env.style
bun run pzz:init --no-write-config  # add env.style but do not edit the config
bun run pzz:init --logo             # generate logos in public/ when none exist
```

If `package.json` is missing, `pzz:init` stops and asks you to scaffold the app
first. env.style is patched automatically on Next/Vite; Astro is skipped until
the Vite plugin is verified there.

## Update pzz

```bash
bun run pzz:update
```

This runs `git -C tools/pzz pull --ff-only`, then `bun install`. `tools/pzz` is
ignored, so the update is local to the project working copy.

## Logos

`pzz:logo` generates a square typographic logo: `pzz` centered, the project
name below.

```bash
bun run pzz:logo "pzz cms"                  # two styles in public/
bun run pzz:logo "pzz cms" --style pixel    # one style
bun run pzz:logo "pzz cms" --palette ember  # one palette
bun run pzz:logo "pzz cms" --all-palettes   # every palette
bun run pzz:logo "pzz cms" --mark-only      # pzz only, without the project name
bun run pzz:logo "pzz cms" --out public     # output directory
```

Two styles:

- `soft` uses **Allo Bold** for `pzz` and Allo Medium for the project name;
- `pixel` uses **Geist Pixel Square**.

Palettes: `ink`, `paper`, `cobalt`, `forest`, `plum`, `ember`, `slate`, `mono`.
The generator checks WCAG contrast: 3:1 for the mark and 4.5:1 for the project
name.

`pzz:init --logo` writes the default `ink` set into `public/`:
`favicon.svg` (pixel, with the project name), `logo-pixel.svg` and
`logo-soft.svg`. Existing files are never overwritten.

## Agent skills

The per-repo config for the Matt Pocock engineering skills lives in
`docs/agents/`: issue tracker, triage labels and domain docs. `pzz:init` does not
create it; run the `setup-matt-pocock-skills` skill in the target repo.

`pzz setup` also installs the project-local `pzz-logo` skill in
`.agents/skills/`, so agents can generate logos without external instructions.

## Development

```bash
bun install
bun run lint        # Biome
bun run typecheck   # tsc --noEmit
bun test            # unit tests
bun scripts/cli.ts setup /path/to/project --dry-run
bun scripts/cli.ts init /path/to/project --dry-run
bun scripts/cli.ts logo --out assets/logos
```

`tools/pzz` is a nested clone and is ignored by the target repo. Exclude it from
the target project's lint and typecheck if your config includes it; the pzz repo
runs its own checks.

## Layout

| Path | Purpose |
| --- | --- |
| `scripts/cli.ts` | CLI entrypoint; routes `setup`, `init` and `logo`. |
| `scripts/setup.ts` | Clones `tools/pzz` and wires the `pzz:*` scripts in a project. |
| `scripts/init.ts` | Init executor: git, dependencies, scripts, config patch. |
| `scripts/logo.ts` | The `pzz logo` command. |
| `scripts/lib/init-plan.ts` | Framework detection and init plan. |
| `scripts/lib/setup-plan.ts` | Clone, gitignore, scripts and dependency plan. |
| `scripts/lib/env-style.ts` | magicast patches for Next/Vite configs. |
| `scripts/lib/logo/` | Palette, font, label, layout and SVG rendering. |
| `skills/pzz-logo/SKILL.md` | Project-local skill installed by `pzz setup`. |
| `assets/fonts/` | Allo and Geist Pixel static OTFs, with their OFL licences. |
| `assets/logos/` | Generated reference logos (`pzz`, `pzz-cms`). |
| `tests/` | Unit tests for setup, init, env.style and logos. |
| `docs/agents/` | Per-repo config for the Matt Pocock engineering skills. |
| `AGENTS.md` | Global guidance. Identical to `~/.config/opencode/AGENTS.md`. |
| `CONTRIBUTING.md` | Commands, layout and conventions for this repo. |
