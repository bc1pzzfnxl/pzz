# 0002 - Vendor the Wish kit as the pzz-wish skill

- Status: accepted
- Date: 2026-12-19

## Context

Wish ([max-pantom/wish-kit](https://github.com/max-pantom/wish-kit)) is a method
kit for coding agents: `/wish <goal>` measures a baseline, writes a wish card
the user accepts, locks a benchmark or test the agent cannot edit, and loops
until the target or the budget is reached. It is a repo-level workflow (skill,
git hook, GitHub Actions workflow, agent guidance), not a runtime library.

Installing it with `npx github:max-pantom/wish-kit` during `pzz init` would
fetch a moving repository at setup time, write files in the upstream installer's
own layout, and take the install away from pzz. Vendoring the kit in the pzz
package keeps installs offline and reproducible.

## Decision

- pzz vendors Wish v0.2.0, upstream commit
  `36554dda86ea5e5c6ee8ea32b17491dfec805b32`, under `assets/wish/` and
  `skills/pzz-wish/SKILL.md`, with the upstream MIT licence in
  `assets/wish/LICENSE`.
- `pzz init` installs `pzz-wish` alongside the other pzz skills in
  `.agents/skills/` only. No `.claude`, `.cursor`, `.windsurf` or Copilot
  copies. ADR 0003 records the `pzz-*` naming rule; ADR 0004 records the skill
  sources audit; ADR 0008 records the single-command flow.
- `pzz init` installs or refreshes the rest of the kit with no Wish-specific
  flag: `scripts/wish-lock-check.sh`, `scripts/install-wish-lock-hooks.sh`,
  `scripts/wish-viz.mjs`, `scripts/wish-viz-fonts.mjs`,
  `.github/workflows/wish-lock.yml`, the `## Wish programming` section in
  `AGENTS.md` and/or `CLAUDE.md`, `.wish/` in `.gitignore`, `.wish.json` with
  `"viz": true` when it is missing or has no `viz` key, and the local
  `commit-msg` hook through `sh scripts/install-wish-lock-hooks.sh`. The
  managed AGENTS notice is separate (ADR 0009).
- Those files are pzz-owned: they are rewritten when their content differs from
  the package. `AGENTS.md`, `.gitignore` and `.wish.json` only receive additive
  edits; an existing `viz` value and invalid `.wish.json` are left alone.
- `pzz init` skips Wish when the target directory is inside a parent Git
  repository: Wish is repo-level and installs at the root.
- In 0.15.0, hook detection follows worktrees and `core.hooksPath` via Git; a
  foreign `commit-msg` hook is reported as a stable warning instead of being
  retried as an action on every run.
- The vendored files stay byte-identical to upstream, except these pzz deltas
  recorded here:
  - `skills/pzz-wish/SKILL.md` (moved from upstream `skills/wish/SKILL.md`):
    the frontmatter name `wish` becomes `pzz-wish`; the description also
    triggers on measurable performance, reliability, deletion or quality goals
    (not only `/wish`, `$wish`, `wish:`); skill paths
    `.agents/skills/wish/SKILL.md` become `.agents/skills/pzz-wish/SKILL.md`;
    `node scripts/wish-viz.mjs` becomes `bun scripts/wish-viz.mjs` (two
    occurrences); the missing-viz hint
    `npx github:max-pantom/wish-kit --viz` becomes `bun run pzz:init`; and
    `/tmp/wish-<slug>/` becomes a temporary directory outside the repo using
    the OS temp location (`<tmp>/wish-<slug>/`, cross-platform).
  - `assets/wish/agents-snippet.md`: the skill path is
    `.agents/skills/pzz-wish/SKILL.md` and the `.claude/skills/wish/SKILL.md`
    alternative is dropped.
- `assets/wish` is excluded from Biome in `biome.json` (and from Knip in
  `knip.json`) so the vendored scripts are not reformatted or reported as
  unused entry files.

## Updating the vendored kit

1. Pick the upstream tag or commit, bump `WISH_VERSION` and `WISH_COMMIT` in
   `scripts/lib/versions.ts` (re-exported by `scripts/lib/wish.ts`), and update
   ADR 0002.
2. Download these eight files from that commit: `LICENSE`,
   `agents-snippet.md`, `skills/wish/SKILL.md` (saved as
   `skills/pzz-wish/SKILL.md`), `scripts/wish-lock-check.sh`,
   `scripts/install-wish-lock-hooks.sh`, `scripts/wish-viz.mjs`,
   `scripts/wish-viz-fonts.mjs`, `.github/workflows/wish-lock.yml`.
3. Re-apply the pzz deltas above and record any new one here.
4. Copy `skills/pzz-wish/SKILL.md` to `.agents/skills/pzz-wish/SKILL.md` (the
   dogfooded copy), run `bun run lint`, `bun run typecheck` and `bun test`, and
   check that the vendored files are still excluded from Biome and Knip.

## Consequences

- Every project initialized by pzz gets the Wish skill, kit and viz report
  without network access at install time. `.wish.json` enables viz by default;
  an explicit `"viz": false` is respected.
- `bench/` and `tests/locked/` become locked proof paths for agents. Existing
  folders named `bench/` or `tests/locked/` are protected too;
  `WISH_LOCKED_PATHS` changes the paths and `wish-lock: approved` in a commit or
  PR allows an approved edit. `pzz init` prints a note when those folders
  already exist.
- The local hook installs through `sh`. When `sh` is unavailable, a foreign
  hook blocks it, or the hook install fails, `pzz init` warns and continues; the
  GitHub workflow still enforces the lock on GitHub.
- pzz carries about 95 KB of vendored kit assets and accepts the upstream
  conventions (`wish/<slug>` branches, `wish(<slug>):` and `try <n> WIP`
  commits) for the target projects that use `/wish`.
- `wish-viz.mjs` runs under Bun; the upstream skill's `node` invocation is
  patched accordingly.

## Update - 0.19.0

Wish is always installed with `pzz init` (no workspace subdirectory skip) and its `AGENTS.md` section is appended to the single managed `AGENTS.md` only; `CLAUDE.md` is not modified. See ADR 0012.
