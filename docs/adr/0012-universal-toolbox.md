# 0012 - Universal harness-neutral toolbox and single AGENTS.md

- Status: accepted
- Date: 2026-12-23

## Context

The 0.18.0 workflow had become harness-specific and scattered its guidance:

- `pzz init` generated `.opencode/plugins/lat.ts` for OpenCode 2 and the lat
  skill documented OpenCode-only `lat_*` tools. Users of other harnesses got a
  dead file and guidance they could not apply.
- Tool-selection flags (`--no-portless`, `--no-lat`, `--no-opencode`,
  `--no-env-style`, `--no-write-config`, `--no-agents`) and workspace
  subdirectory rules made the installed toolbox and the managed notice
  conditional. The managed block listed only "active" tools and skills were
  skipped in subdirectories.
- The notice could be written to both `AGENTS.md` and `CLAUDE.md`, and Wish
  appended a separate section, splitting the agent guidance across files and
  mechanisms.
- TLA-ts had been reverted after an earlier Windows fork workaround. The
  project now runs on Linux and should use the official `aidenybai/tla-ts`
  source.

pzz is meant to be applied before starting a project, so it is expected to
modify everything once; the friction came from optional branches and
harness-specific coupling, not from the number of files touched.

## Decision

- Remove all OpenCode-specific integration: no `.opencode/plugins/lat.ts`
  generation, no lat plugin module, no `--no-opencode` flag, no OpenCode notes
  in skills or docs. The universal contract is `AGENTS.md` plus
  `.agents/skills/pzz-*/SKILL.md`; no harness-specific plugin or mirror
  directory is generated.
- Remove tool selection: `pzz init` accepts only `--dry-run` and `--help` (the
  old `--yes` no-op is gone). The whole toolbox is always applied: all five
  pinned dependencies (`portless`, `lat.md`, `env.style`, `@anomaly/tear`,
  `tla`), all eight skills, Wish kit, Deepsec scaffold, env.style patch, lat
  init and the notice. Legacy `pzz:init` scripts that only carried removed
  flags are migrated back to `pzz init`; other custom scripts stay intact.
- Remove workspace-subdirectory skipping and repo-level skill filtering. All
  skills, Wish and Deepsec are installed for the target directory; `pzz setup`
  remains only as a deprecated alias for `pzz init`.
- Manage exactly one agent file: `AGENTS.md`. It contains one managed router
  block (`<!-- pzz:begin v1 -->` ... `<!-- pzz:end v1 -->`) with a triggers
  table (Triggers | Skill | Command / rule) covering every tool and the
  detailed skill path, plus safety rules. `CLAUDE.md` is never modified. The
  `## Wish programming` section is appended to the same `AGENTS.md`. User text
  outside the markers is preserved; malformed markers warn and stay untouched;
  clean pzz 0.14 files are migrated.
- Reintroduce TLA-ts from the official `aidenybai/tla-ts` repository
  (ADR 0011), pinned as `tla@0.0.24`, with no fork references.
- Keep the non-negotiable safeguards: dry-run planning, idempotence, AST-based
  env.style detection, pinned versions, controlled notification for legacy
  scripts, never committing and the pzz-repository guard.

## Consequences

- One harness-neutral workflow: `AGENTS.md` defines triggers and points to the
  more detailed skill; skills explain the full procedure. No agent needs an
  OpenCode plugin.
- `pzz init` is simpler to understand: full toolbox, no flags to remember, one
  `AGENTS.md`, one place for triggers and rules.
- The project always has all eight skills and the full kit, including when run
  from a workspace subdirectory; the toolbox is meant to be used at project
  setup.
- Tests cover the eight-skill list, the TLA helpers/licence/dependency, the
  always-full plan, the single-AGENTS.md router, malformed-marker handling,
  legacy migration, idempotence and the removal of flags/OpenCode output.

## Update - 1.0.0

The universal toolbox now installs nine skills; Glyph kit is vendored as `pzz-glyph-kit` and listed in the single `AGENTS.md` router (ADR 0013).

## Update - 1.1.0

The universal toolbox now installs ten skills and adds `vite-plus@1.12.0`, a missing-only Vite+ config/scripts and `pzz-vite-plus` to target projects (ADR 0014).

## Update - 1.2.0

`pzz dev-test` adds the cross-project verification, portless dev server and HTTP smoke workflow (ADR 0015); `AGENTS.md` routes dev server and browser smoke tasks to `bun run dev:test`, and `pzz init` adds the `dev:test` script without touching custom scripts.

## Update - 1.3.0

The universal toolbox still installs ten skills: `pzz-deepsec` is removed (ADR 0017) and `pzz-audit`, a thin sequential Tear-then-TLA audit workflow, is added (ADR 0016). No deepsec scaffold runs during `pzz init`.
