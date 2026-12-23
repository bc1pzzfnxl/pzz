# 0006 - Integrate Tear as a toolbox skill and devDependency

- Status: accepted
- Date: 2026-12-19

## Context

The Faved audit selected Tear as the testing tool for pzz's universal toolbox.
Tear ([anomalyco/tear](https://github.com/anomalyco/tear)) is a deterministic
simulation, model-based and property-based testing toolkit: property tests work
inside the project's existing runner; model tests drive a real app or system of
processes with concurrency, shrinking, exact replay tokens and `tear view`.

Sources checked:

- Upstream tag `v0.4.0`, commit
  `5826b5cf4a0fd8bbbca91c3977c6ddde7ec1e434`, npm `@anomaly/tear@0.4.0`, MIT,
  license copied to `assets/tear/LICENSE`.
- Official skill: `skills/tear/SKILL.md` at `v0.4.0`. No `llms.txt` exists; user
  docs are the in-repo book (`web/book/src/content/docs/`).
- TypeScript property-test adapters cover Bun, Vitest, Jest and `node:test`;
  `tear test` requires Bun on PATH. The npm `tear` launcher is a Node.js script
  and needs Node 18+; on a Bun-only machine use `bunx --bun tear` or the
  standalone CLI.
- Tear is intentionally narrow: normal unit tests stay for examples and
  sequential CRUD; property tests cover parsers, data structures and pure laws;
  model tests cover stateful/concurrent systems. It is `0.x` and evolving.

## Decision

- Vendor the official `skills/tear/SKILL.md` as `skills/pzz-tear/SKILL.md`
  (dogfooded at `.agents/skills/pzz-tear/SKILL.md`), with MIT notice in
  `assets/tear/LICENSE`. Deltas: frontmatter name `pzz-tear`, provenance note,
  and the "In pzz projects" section (Bun dependency/launcher notes, pass rules,
  `.tear-failures/` ignore guidance). The rest of the skill stays upstream.
- `pzz init` installs `pzz-tear` like the other pzz skills (seven total).
- `pzz init` adds `@anomaly/tear@0.4.0` as an exact devDependency when missing
  (`add-dependencies` via `bun add -d -E`); no Tear test files, scripts or
  `.gitignore` entries are generated automatically. The pzz section says how to
  install the pinned dependency via `bun run pzz:init` (which `pzz:update` now
  runs automatically) or `bun add -d -E @anomaly/tear@0.4.0`.
- The skill only writes a test when asked or when the risk clearly calls for
  it, follows pass 1 with a planted-bug proof and replay, then stops and
  reports before growing the test. No long `--runs`/`--schedule` campaigns or
  extra test frameworks without asking. Add `.tear-failures/` to `.gitignore`
  only when a Tear test is added.
- `@anomaly/tear` is added regardless of the portless/lat/env.style/agents
  options, alongside the other universal dependencies.

## Consequences

- Every initialized pzz project can write Tear property tests in `bun test`
  and model tests with `tear test` without a manual install.
- The dependency adds native optional CLI packages to target projects; the
  skill keeps test-writing effort scoped so it is not applied blindly.
- `pzz init` never creates test files or modifies test scripts; models remain
  app-specific and user/agent initiated.
- Tests cover the vendored skill/licence, the seven-skill install list, and the
  Tear dependency plan (added when missing, skipped when present); the optional
  network e2e verifies a fresh project flow and `bunx --bun tear` availability
  in a temp project.

## Update - 0.19.0

There are eight skills including `pzz-tla` (ADR 0011), all always installed (ADR 0012).
