# 0008 - One-command pzz init and update

- Status: accepted
- Date: 2026-12-19

## Context

The 0.14.0 audit found the onboarding split across `pzz setup` and
`pzz:init`, with a separate `pzz:init` step after `pzz:update`. That caused
recurrent friction:

- `pzz setup` wrote an over-broad `AGENTS.md` before `pzz init` ran, and
  `pzz init` only wrote AGENTS.md when it was missing, so the guidance could
  never be corrected afterwards.
- `pzz setup` overwrote customized `pzz:init` / `pzz:logo` scripts on every
  update; skills were installed only by setup, while `pzz init` wrote guidance
  that referred to skills that might not exist. (Logo generation and `pzz:logo`
  were removed in 0.16.0; the remaining script reconciliation stays.)
- `pzz:update` refreshed the package, skills and Wish kit but did not apply new
  dependencies or scaffolds; users had to remember a second `pzz:init` step.
- portless, lat.md and env.style were added at latest while their skills were
  documented for specific versions (portless v0.19.0, lat.md v0.13.14,
  env.style v1.0.1).

## Decision

- `pzz init [dir]` is the single setup command. It absorbs the former setup
  responsibilities: bootstrap `@bc1pzzfnxl/pzz@^<version>` in devDependencies
  when missing; reconcile `pzz:init` and `pzz:update` scripts; install
  workspace-appropriate skills; add pinned tool dependencies; wire
  lat/env.style/portless/Tear; install the Wish kit and Deepsec scaffold at the
  root; write the managed AGENTS notice last. Logo generation was removed in
  0.16.0; `pzz:logo` scripts matching the old pzz command and former
  `pzz-logo` skill copies are cleaned up without touching files under
  `public/`.
- `pzz setup [dir]` is a deprecated alias that runs the same init with a
  deprecation note. Project scripts that still call `pzz setup` keep working;
  old `pzz:update` defaults are migrated to the new one.
- The generated `pzz:update` script is
  `bun add -d @bc1pzzfnxl/pzz@latest && bun run pzz:init`. `pzz update [dir]`
  exposes the same flow from the CLI (`--dry-run` previews it). A custom
  `pzz:init` script is never overwritten and is executed by update, so its
  flags are the persistent source of truth for opt-outs.
- Script reconciliation in `scripts/lib/scripts.ts` only adds missing defaults
  or refreshes known pzz/legacy defaults; any other command is kept and
  reported.
- `pzz init` is always non-interactive (`lat init` uses defaults; interactive
  agent-hook setup remains `bun run lat:init`). `--yes`/`-y` remains accepted as
  a no-op for compatibility; `--logo`/`--no-logo` were removed with logo
  generation in 0.16.0.
- All tested versions are pinned centrally in `scripts/lib/versions.ts`:
  `portless@0.19.0`, `lat.md@0.13.14`, `env.style@1.0.1`,
  `@anomaly/tear@0.4.0`, `deepsec@2.3.16`, Wish `0.2.0`. Missing dependencies
  are installed exact; existing versions are not changed and a mismatch with
  the tested pin is noted.
- `pzz init`, `pzz setup` and `pzz update` refuse to target the pzz package
  repository itself. `pzz --version`/`-v` prints the package version.
- Apply ordering puts network/dependency work before `git init` (no orphan
  `.git` if `bun add` fails) and the managed AGENTS notice after `lat init`
  and the Deepsec scaffold so files created during the run still receive it and
  failed scaffolds are not advertised.

## Consequences

- Fresh project: one command (`bunx @bc1pzzfnxl/pzz init`) installs and
  configures the whole toolbox; later refresh is `bun run pzz:init`, update is
  `bun run pzz:update`. No image/logo generation is part of the toolbox.
- Existing 0.14 projects migrate with `bun run pzz:update`: the old update
  script runs the new `pzz setup` alias (full init), and the new init rewrites
  the default update script and installs missing skills/dependencies.
- Custom `pzz:*` scripts survive init/update; legacy defaults migrate once.
- Tests cover script planning/migration (`tests/scripts.test.ts`), the unified
  plan (`tests/init-plan.test.ts`), CLI routing/root guard/dry-run
  (`tests/cli.test.ts`), and the optional published network flow
  (`tests/e2e.test.ts`).

## Update - 0.19.0

The only tool-specific options left are `--dry-run` and `--help`; `--yes` and every `--no-*` flag were removed. The full toolbox is always applied, and workspace-subdir skipping is gone. See ADR 0012 and ADR 0011 (TLA-ts).
