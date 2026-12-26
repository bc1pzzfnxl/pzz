# 0016 - Add the pzz-audit end-to-end verification workflow skill

- Status: accepted
- Date: 2026-12-26

## Context

The toolbox already vendors two verification skills: `pzz-tear` (property,
model-based and concurrency testing with shrinking and replay tokens) and
`pzz-tla` (bounded TLA-ts model checking for invariants, race conditions,
deadlocks and liveness). They have different triggers, pass rules and report
formats, so users had to remember which skill to invoke and how to run both
without conflicting edits.

Running both tools in parallel is unsafe: Tear writes test files and can
temporarily plant a bug to prove a test fails, while TLA reads the code as a
model source; concurrent runs can model a transient tree, conflict on files and
mix their output. The two skills also end at different gates (Tear stops after
pass 1 and reports; TLA reports violations with numbered steps before changes).

A single monolithic skill that merges both tool procedures would break their
upstream provenance and byte-identical helper rules (ADR 0006, ADR 0011) and
blur the per-tool triggers. The issue tracker bookmark also listed other
verification tools (PDD Kit, AEL, gdp-ts, anti-slop); none replaces Tear and
TLA for this workflow, and adding them would expand scope and dependencies.

## Decision

- Add a new pzz-owned skill `skills/pzz-audit/SKILL.md`, dogfooded at
  `.agents/skills/pzz-audit/SKILL.md`, as a thin orchestrator. It contains no
  Tear or TLA commands or syntax of its own; it instructs the agent to load
  `.agents/skills/pzz-tear/SKILL.md` and `.agents/skills/pzz-tla/SKILL.md`
  (siblings of `pzz-audit`), which remain separate top-level vendored skills
  and the single sources of truth (option A).
- Define one strictly sequential workflow:
  1. **Observe** the project context, confirm scope, verify dependencies and
     run the baseline checks; stop on a red baseline or a dirty tree.
  2. **Call Tear** (`pzz-tear`) for implementation-level property/model tests,
     including its planted-bug proof, replay and stop-and-report gate.
  3. **Review gate**: planted bug reverted, only intended tests remain,
     baseline green, tree clean/diff reviewed.
  4. **Call TLA** (`pzz-tla`) for design-level bounded model checking and
     numbered counterexample reports before any code edit.
  5. **Review** the evidence, limits, weakened-check risk and final tree.
  6. **Loop** optionally, one bounded cross-check cycle per finding, one tool
     at a time with a clean tree between steps.
  7. **Report** one consolidated report with commands, actual outcomes,
     findings, changes and limits (security review explicitly out of scope).
- Add trigger rows in the managed `AGENTS.md` notice and the pzz repo router
  pointing end-to-end Tear/TLA audits to `pzz-audit`, and short cross-references
  in the "In pzz projects" sections of `pzz-tear` and `pzz-tla` pointing to
  `pzz-audit` for an end-to-end audit.
- No new dependency is added; `pzz-audit` reuses `@anomaly/tear@0.4.0` and
  `tla@0.0.24` installed by `pzz init`. All ten skills are still installed
  always (ADR 0012): `pzz-audit` replaces the removed `pzz-deepsec` (ADR 0017).

## Consequences

- A user can ask for `pzz-audit` (or "end-to-end verification with Tear and
  TLA") and get the same order, gates and report every time, while single-tool
  triggers still load `pzz-tear` or `pzz-tla` directly.
- Tear and TLA stay isolated, vendored and easy to update upstream; the
  orchestrator remains small and does not duplicate their content.
- The sequential rule prevents TLA from seeing Tear's temporary edits and
  prevents concurrent test/model runs.
- Tests cover the ten-skill package list after the deepsec removal (ADR 0017),
  the `pzz-audit` triggers/frontmatter and the router row; no new scaffold or
  dependency is planned.
