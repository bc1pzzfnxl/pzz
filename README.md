# pzz

`pzz` is a small Bun CLI that initializes the per-repo tooling I use:
**portless** for stable local URLs, **lat.md** for a codebase knowledge graph,
and **env.style** for environment-tinted favicons.

It does not scaffold an app. It adds the tooling to an existing project.

## Install

```bash
bun install
bun link
```

## Usage

```bash
cd my-project
pzz init
```

`pzz init`:

- requires a `package.json`;
- runs `git init` if the repo has no `.git`;
- adds `portless` and `lat.md`, plus `env.style` on Next/Vite, as exact
  devDependencies;
- adds `dev:portless`, `lat:init` and `lat:check` scripts;
- wraps `next.config.*` or `vite.config.*` for env.style with an AST patch
  (`magicast`) and prints the diff;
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
```

If `package.json` is missing, `pzz init` stops and asks you to scaffold the app
first. env.style is patched automatically on Next/Vite; Astro is skipped until
the Vite plugin is verified there.

## Agent skills

The per-repo config for the Matt Pocock engineering skills lives in
`docs/agents/`: issue tracker, triage labels and domain docs. `pzz init` does not
create it; run the `setup-matt-pocock-skills` skill in the target repo.

## Development

```bash
bun install
bun link
bun run lint        # Biome
bun run typecheck   # tsc --noEmit
bun test            # unit tests
bun run init -- /path/to/project --dry-run
```

## Layout

| Path | Purpose |
| --- | --- |
| `scripts/cli.ts` | The `pzz` binary; routes `pzz init`. |
| `scripts/init.ts` | Init executor: git, dependencies, scripts, config patch. |
| `scripts/lib/init-plan.ts` | Framework detection and init plan. |
| `scripts/lib/env-style.ts` | magicast patches for Next/Vite configs. |
| `tests/` | Unit tests for the init plan and the env.style patches. |
| `docs/agents/` | Per-repo config for the Matt Pocock engineering skills. |
| `AGENTS.md` | Global guidance. Identical to `~/.config/opencode/AGENTS.md`. |
| `CONTRIBUTING.md` | Commands, layout and conventions for this repo. |
