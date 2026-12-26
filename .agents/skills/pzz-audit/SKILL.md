---
name: pzz-audit
description: End-to-end verification audit that runs Tear (property/model tests) and TLA-ts (bounded model checking) sequentially — observe the code, call pzz-tear, review the tree, call pzz-tla, review evidence, loop on findings, and report one consolidated verdict. Use for "audit this module with Tear and TLA", "end-to-end verification", "test and model-check", "verify invariants and concurrency". Not a security scan.
---

# pzz-audit

A thin orchestrator that runs the existing `pzz-tear` and `pzz-tla` skills
one after the other and reports one consolidated audit. It does not replace
those skills or restate their procedures.

Before acting, load both skill files (siblings of this file under
`.agents/skills/`):

- `.agents/skills/pzz-tear/SKILL.md` (`../pzz-tear/SKILL.md`)
- `.agents/skills/pzz-tla/SKILL.md` (`../pzz-tla/SKILL.md`)

They are the source of truth for commands, syntax, bounds, pass rules and
report format. This skill only decides the order, the gates and the combined
report.

## Hard rules

- **Sequential only.** Never run Tear and TLA-ts at the same time or in
  parallel jobs. One tool at a time, with a clean tree between phases.
- **Baseline first.** Run the project's existing checks before writing
  anything. A red baseline stops the audit before any Tear or TLA work.
- **Respect each skill's stop rule.** Tear pass 1 proves it can fail with a
  planted bug, replays the token, reverts the bug and reports. TLA reports
  each violation with numbered steps and asks before changing code. Do not
  weaken checks, widen bounds to hide a failure, or auto-fix bugs.
- **No new dependencies.** `pzz init` provides `@anomaly/tear@0.4.0` and
  `tla@0.0.24`. If either is missing, run `bun run pzz:init` (or report the
  missing tool) instead of installing something else.
- **No security scans.** Security review or vulnerability scanning is out of
  scope for this skill; say it is not covered (do not run a paid AI scan).
- **Evidence only.** Report the commands actually run and what they printed.
  Keep behavior modeled by TLA separate from code executed by Tear or tests.

## Workflow

### 1. Observe

- Read `AGENTS.md`, `CONTRIBUTING.md`, `lat.md/` (when present), the package
  scripts and the target's code and tests.
- Confirm the scope with the user when it is not explicit: target module or
  system, behaviors and risks to check, and whether adding tests/models is
  wanted. Keep the scope small enough for one audit.
- Record the commit/branch and `git status --short`. Note whether the tree is
  clean.
- Confirm the pinned tools are present and run the baseline checks that exist
  in the project (for example `bun run check`, `bun run test`). If a script
  is missing, skip it and say so.
- **Stop condition:** baseline red or the tree already has unrelated changes
  that cannot be separated. Report and stop before any Tear or TLA work.

### 2. Call Tear (implementation-level)

- Load `pzz-tear` and follow its layer table and pass rules.
- Choose the lightest target: property test for an input law/parser/data
  structure, model test for stateful or concurrent behavior. Pass 1 is small.
- Follow the full Tear loop: run the baseline, plant a bug to prove the test
  fails, replay the token, revert the planted bug, then stop and report at
  the skill's gate. Do not start long `--runs` or `--schedule` campaigns.
- Keep only the intended test files and record commands, replay tokens and
  outcomes.

### 3. Review gate (before TLA)

- Verify the planted bug is reverted and no temporary edits remain.
- Re-run the relevant baseline checks so the tree is green again.
- Review the diff (`git status --short`, `git diff`) and list the files
  added/changed. If a real bug was found, report it and ask before changing
  code; do not start TLA on a dirty or failing tree.

### 4. Call TLA (design-level)

- Load `pzz-tla` and follow its modeling and reporting rules.
- Pick the behavior where interleavings, invariants, deadlocks or liveness
  matter; use finite bounds and state the assumptions.
- Run the checker locally (`npx tla <model> -noTE`, resolving the pinned
  dependency), read the complete counterexample, map actions back to code,
  and report numbered steps before changing anything.
- Keep models and traces out of the repository unless the user asks to keep
  them. Do not add model files to Tear's test discovery.

### 5. Review evidence

- For every finding, check the evidence: command, output, file/line, replay
  token or numbered counterexample steps.
- Confirm no invariant, bound or check was weakened to make a run pass.
- Distinguish code executed by Tear from behavior explored by the model, and
  state which project checks were or were not run.
- Check the final working tree and summarize every file added or changed.

### 6. Loop (bounded, optional)

- Turn a TLA counterexample into a Tear model test only after the bug is
  fixed or the user approves a regression test; pin it in the real code.
- Use a Tear failure to ask a TLA question only when the general class of
  interleavings is still unclear.
- One cross-check cycle per finding, one tool at a time, clean tree between
  steps. Stop when a cycle produces no new evidence, the scope is covered,
  or the user's budget is reached. Never loop automatically without asking.

### 7. Report

Return one consolidated report:

```md
## Audit: <scope>
- Commit/branch: <sha> (<branch>); tree: <clean or files>
- Baseline: <commands and actual outcomes>

### Tear
- Target and layer: <property or model test, file path>
- Runs and result: <N runs, pass/fail>
- Planted-bug proof and replay token: <token or none>
- Replay command: <command> (or none)

### TLA
- Model files: <paths or scratch>; properties: <list>
- Bounds and assumptions: <list>
- Checker: `npx tla ... -noTE` → <actual outcome/stats>
- Violations: <numbered step traces or none>

### Findings
| Finding | Tool | Evidence | Status |
| --- | --- | --- | --- |

### Changes
- Tests/models added: <files>
- Code changed: <files, only if authorized>

### Verification
- <commands and exact outcomes>

### Limits and next steps
- Not covered / out of scope (including security review)
- Open questions
```

## Stop conditions

Stop and report instead of working around a problem when:

- the baseline fails or the tree cannot be made clean between phases;
- `@anomaly/tear` or `tla` is missing and `pzz:init` cannot provide it;
- a Tear or TLA command fails for environment reasons (missing Bun or Node,
  unsupported model, parse error);
- a violation or real bug is found and the user has not approved a code fix;
- the requested scope is too large for one bounded pass — ask to narrow it.
