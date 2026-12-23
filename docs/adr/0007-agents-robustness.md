# 0007 - Harden dependency detection, AGENTS.md and toolbox update flow

- Status: accepted
- Date: 2026-12-19

## Context

A fresh-project audit of the universal toolbox found several frictions and one
skill trigger regression:

- `pzz init` treated `portless.json`, a `dev:portless` script or a `lat.md/`
  directory as proof that `portless` / `lat.md` was installed, so it skipped
  adding missing dependencies.
- Generated `AGENTS.md` always advertised every tool, including inside a
  workspace subdirectory where Wish and Deepsec are skipped, or when `--no-*`
  options disabled a tool.
- The vendored `pzz-lat` description only mentioned editing files in
  `lat.md/`, although `pzz init --yes` does not install lat's AGENTS block;
  implicit knowledge-graph tasks did not trigger the skill. `pzz-wish` only
  triggered on explicit commands and `pzz-init`/`pzz-deepsec` missed common
  phrasings.
- The Deepsec scaffold ran unpinned (`npx -y deepsec init`), while the skill
  and docs were pinned to `deepsec@2.3.16`; Tear likewise used an unpinned
  dependency string despite the v0.4.0 skill.
- `pzz:update` only runs `pzz setup`, so new dependencies (`@anomaly/tear`) and
  the Deepsec scaffold were not applied until `pzz:init` was run; docs did not
  state it and `pzz-init` did not trigger on update requests.

## Decision

- Dependency detection uses `package.json` only for `portless`, `lat.md`,
  `env.style` and `@anomaly/tear`. Config files, scripts and data directories
  still drive their own actions but never suppress dependency installation.
- `renderAgentsFile(tools)` generates guidance only for enabled tools and the
  current workspace: `pzz init` passes the effective options plus
  `canInstallWish` / `canInstallDeepsec` (Wish and Deepsec are omitted inside a
  parent Git repo). Bullets are conditional ("when X is installed/exists") and
  include the update-then-init flow, skill usage, monorepo rule, and the
  `.tear-failures/` / `.deepsec/` boundaries.
- Deepsec scaffold runs `npx -y deepsec@2.3.16 init --scaffold-only`; Tear is
  added as `@anomaly/tear@0.4.0`. Both versions match their vendored skills.
- `README.md`, `CONTRIBUTING.md`, `GLOSSARY.md`, the setup plan notes, and the
  `pzz-init` skill explicitly say: `pzz:update` refreshes pzz, skills and the
  Wish kit, then run `pzz:init` to apply new dependencies/scaffolds.
- Skill trigger descriptions are extended (deltas recorded in their ADRs):
  - `pzz-lat` covers grounding coding tasks, architecture, search/locate and
    `lat check` in pzz projects with `lat.md/` (ADR 0004).
  - `pzz-wish` also triggers on measurable performance, reliability, deletion
    or quality goals (ADR 0002).
  - `pzz-deepsec` also triggers on security audit/review and vulnerability scan
    requests (ADR 0005).
  - `pzz-init` adds `pzz setup`, bootstrap, update and deepsec trigger phrases.
  - `pzz-tear` says how to install `@anomaly/tear@0.4.0` if setup/update ran
    without init.
- `README` corrects the env.style dependency wording: `env.style` is added even
  when the framework is unknown (with a warning), while config patching targets
  Next/Vite/Astro.

## Consequences

- `pzz init` repairs missing `portless`/`lat.md` dependencies even when config,
  scripts or data directories already exist.
- `AGENTS.md` no longer claims skipped or disabled tools are installed; existing
  custom AGENTS.md/CLAUDE.md files are still only appended to, never rewritten.
- Reproducible pins: Deepsec `2.3.16`, Tear `0.4.0`; future bumps touch one
  constant plus the matching skill/ADR.
- Developers updating a project know to run `pzz:init` after `pzz:update`, and
  agents see the update flow in the generated AGENTS.md and `pzz-init` skill.
- Tests cover config-only/script-only dependency cases, scoped `AGENTS.md`
  content, pinned Tear dependency and the existing 112-test suite; the e2e
  check re-runs pinned Deepsec scaffolding and Tear installation.

## Update - 0.15.0

- The separate setup/init flow and the old `AGENTS.md` renderer described here
  are superseded by the single-command flow (ADR 0008) and the managed AGENTS
  notice (ADR 0009). All tool versions are pinned in `scripts/lib/versions.ts`.
- `pzz:update` now runs `bun add -d @bc1pzzfnxl/pzz@latest && bun run pzz:init`
  in a single command; `pzz setup` remains only as a deprecated alias.
- Skill triggers and context budgets were refined in ADR 0010, and
  `pzz-portless` was split into a short skill plus `references/portless.md`.

## Update - 0.19.0

The tool-selection flags and conditional notice described here were removed: `pzz init` always installs the whole toolbox and the single `AGENTS.md` always lists every tool. TLA-ts is pinned to `tla@0.0.24` from the official repository; version pins stay centralized in `scripts/lib/versions.ts`. See ADR 0012.
