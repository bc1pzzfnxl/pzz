# 0010 - Skill routing, references and robustness fixes

- Status: accepted
- Date: 2026-12-19

## Context

The independent 0.14.0 audits (SubQ Savant and Iceman) confirmed the happy path
but found concrete robustness and agent-experience issues:

- `skills/pzz-portless/SKILL.md` carried the full ~68 KB upstream doc, loading
  roughly 17k tokens whenever the skill triggered, and still recommended a
  global `npm install -g portless` that contradicted pzz's local Bun
  devDependency.
- Some skill descriptions overlapped or missed natural phrasings ("add pzz to
  this project", favicon vs env-tinted favicon, generic architecture vs
  lat.md).
- In a workspace subdirectory, `pzz-wish` was installed locally without its
  kit; skills were copied as a single SKILL.md only (no references support).
- The lat OpenCode plugin resolved `lat.md` only at the local root (failing in
  Bun workspaces where it is hoisted) and called `lat check` / `git diff`
  synchronously in the idle handler, blocking the server.
- Wish hook detection assumed `.git` is a directory (breaking linked
  worktrees), and a foreign `commit-msg` hook was retried on every run.
- env.style config detection used a substring search, so comments counted as
  configured.
- Logo generation (and its `pzz-logo` skill) was removed in 0.16.0; the
  associated CLI/asset hygiene issue disappeared with it. `--version`/`-v`/
  `version` and the pzz repository root guard on mutating commands remain.

## Decision

- **Skill references and recursive installation.** `pzz-portless/SKILL.md` is a
  short pzz guide (pzz integration, quick start, troubleshooting, pointer to
  references), without the global-install recommendation; the full upstream
  reference is vendored in `references/portless.md`. `scripts/lib/skills.ts`
  walks the whole skill directory for freshness and copy.
- **Workspace-scoped skills.** Root installs all seven. A workspace
  subdirectory omits repo-level skills (`pzz-wish`, `pzz-deepsec`). Unmodified
  copies left by 0.14 are removed; modified copies stay with a warning.
- **Trigger boundaries.** `pzz-init` owns add/install/bootstrap/update pzz and
  whole-toolbox setup; `pzz-portless` owns portless specifics; `pzz-env-style`
  owns tinted favicons/env.style and excludes generic brand assets; `pzz-lat`
  only triggers with `lat.md/` or when authoring it; `pzz-deepsec` owns
  deepsec/security scans; `pzz-wish` owns locked-goal workflows; `pzz-tear` owns
  property/model tests. Descriptions and deltas are recorded in ADRs 0002,
  0004, 0005 and 0006. `pzz-logo` was removed in 0.16.0.
- **Cross-platform scratch.** Wish probes use `<tmp>/wish-<slug>/` based on
  `$TMPDIR`/`%TEMP%`/`os.tmpdir()` instead of `/tmp`, outside the repo.
- **lat plugin.** Resolve `lat.md` with `Bun.resolveSync` plus an ancestor
  `node_modules` walk to support workspace hoisting; remove all synchronous
  child processes from the plugin, use async `spawn` for tools/check and async
  `execFile` for `git diff --numstat` on `session.idle`.
- **Wish hooks.** Detect hooks through `git rev-parse --git-path hooks` and the
  common git dir (linking worktrees), keep the `.git` fallback for fixtures,
  and treat a foreign `commit-msg` hook as a stable warning instead of a
  repeated install action.
- **env.style detection.** Parse the config AST (`magicast`) to find actual
  `withEnvStyles`/`envStyle` calls; comments do not count. The "env.style
  added" wording is only used when the dependency was actually missing.
- **CLI hygiene.** Validate missing flag values, prefix errors with the command
  name, support `--version`/`-v`/`version`, and guard the pzz repository root in
  mutating commands. (The logo command and its flags were removed in 0.16.0.)

## Consequences

- `pzz-portless` stays detailed without loading the full reference up front;
  tests assert the SKILL.md size budget and the presence of references, and
  that the installed tree is byte-identical to the package.
- Monorepo users get usable skills matching the tools actually available in
  the local workspace; `pzz-lat` works with hoisted workspace dependencies and
  no longer blocks OpenCode idle events.
- Worktree hook installs are idempotent; foreign hooks cause one stable warning
  instead of noise on every update; AST detection avoids false "configured"
  states.
- Tests: `tests/skills.test.ts`, `tests/agents-notice.test.ts`,
  `tests/lat-plugin.test.ts`, `tests/wish.test.ts` and
  `tests/init-plan.test.ts` cover these changes; the logo test was removed in
  0.16.0 with the feature.

## Update - 0.19.0

The OpenCode plugin was removed entirely and workspace-scoped skill filtering was dropped; all eight skills are always installed. The `AGENTS.md` router defines triggers for every skill (ADR 0012).
