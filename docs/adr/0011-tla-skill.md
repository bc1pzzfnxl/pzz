# 0011 - Vendor the official TLA-ts skill as pzz-tla

- Status: accepted
- Date: 2026-12-19

## Context

pzz had no skill for [TLA-ts](https://www.tla-ts.com/), the TypeScript to
TLA+ model checker. TLA-ts publishes an official skill and an agent index
(`https://tla-ts.com/llms.txt`). Its `skills/tla/` directory contains the
instructions plus three local helpers used to draw statecharts:
`statechart.ts`, `draw.ts` and `layout.ts`.

Sources checked:

- Upstream: [aidenybai/tla-ts](https://github.com/aidenybai/tla-ts), commit
  `ac89c50789c96eb3b7f2fb815b4ec56ef3789bf4`, skill `skills/tla` and the
  repository `LICENSE`.
- npm package `tla@0.0.22` / command `tla`; the skill tells agents to use an
  existing project dependency or `npx tla`.
- Skill entry point: `https://tla-ts.com/llms.txt`; the official prompt asks
  the agent to read `llms.txt`, model-check the code, and report each violation
  with its steps before changing any code.
- License: MIT text plus additional terms restricting AI training/evaluation
  and paid hosted/SaaS use. The file is kept verbatim and identifies the
  copyright holder; this is not an OSI-only MIT license.

## Decision

- Vendor the official skill directory as `skills/pzz-tla/`:
  `SKILL.md`, `draw.ts`, `layout.ts` and `statechart.ts`, with the upstream
  license in `assets/tla/LICENSE`. The three helper files stay byte-identical
  to upstream; `skills/pzz-tla` is excluded from Biome and Knip so formatting
  and unused-export checks never rewrite them.
- Rename the frontmatter to `name: pzz-tla`, keep the upstream description and
  extend it with common triggers ("formally verify", "TLA", "TLA+", "tla-ts",
  "model check", "race condition", "deadlock", "liveness"). Add a provenance
  notice and an "In pzz projects" section covering:
  - installed by `pzz init` at the root and in workspace subdirectories (it is
    not repo-level);
  - no `tla` dependency is added by default; use an existing project `tla`
    dependency or `npx --yes tla <file> -noGenerateSpecTE` (Node.js is
    required; the CLI does not run under Bun);
  - report violations with numbered steps and ask before changing code;
  - `tla@0.0.22` crashes on Windows before checking a file due to driveroot
    resolution loops and a POSIX-only resolver file URL. The fix is on branch
    `fix-windows-paths` of the `bc1pzzfnxl/tla-ts` fork (commit `a81565381`,
    mirror PR https://github.com/bc1pzzfnxl/tla-ts/pull/1). The upstream PR is
    blocked because `aidenybai/tla-ts` sets
    `pullRequestCreationPolicy: COLLABORATORS_ONLY`. Until an npm release
    includes the fix, the skill says to use WSL/Linux or the patched fork
    branch, and not to report the tool crash as a project violation.
- `scripts/lib/skills.ts` ships the eight skills recursively, so the three TLA
  helper files are installed under `.agents/skills/pzz-tla/`.
- The managed AGENTS.md notice gets a TLA row:
  "Formal verification / invariants / race checks" → `pzz-tla` →
  `npx --yes tla <model> -noGenerateSpecTE`, active at the root and in
  workspace subdirectories. `pzz-tla` is always installed (like Tear, it has no
  opt-out flag); no new dependency or flag is introduced.
- Update procedure: bump the commit constant in this ADR, replace the four
  files and `assets/tla/LICENSE` from that commit, re-apply the pzz-tla
  frontmatter/provenance/notes delta, sync `.agents/skills/pzz-tla/`, and run
  the checks.

## Consequences

- Every pzz project gets the official TLA-ts workflow and can model-check
  TypeScript without installing anything manually; `pzz-tla` triggers on
  formal-verification and race/deadlock requests.
- The skill is usable on Node.js projects and CI; pzz itself remains a Bun CLI
  and does not add `tla` to target package.json files.
- The Windows limitation is explicit in the skill notes, with the working fix
  on the `bc1pzzfnxl/tla-ts` fork branch `fix-windows-paths` until upstream
  accepts an external PR and ships an npm release.
- Tests assert the eight-skill list, recursive installation of the three TLA
  helper files, dogfood copy equality for every file, the license file, and
  the TLA row in the managed notice. The vendored helpers are excluded from
  Biome and Knip.
