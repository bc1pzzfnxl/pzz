# 0011 - Vendor the official TLA-ts skill as pzz-tla

- Status: accepted
- Date: 2026-12-23

## Context

pzz had no skill for [TLA-ts](https://www.tla-ts.com/), the TypeScript to
TLA+ model checker. TLA-ts publishes an official skill and an agent index
(`https://tla-ts.com/llms.txt`). Its `skills/tla/` directory contains the
instructions plus three local helpers used to draw statecharts:
`statechart.ts`, `draw.ts` and `layout.ts`.

An earlier attempt briefly vendored the skill and pointed Windows users at a
fork because `tla@0.0.22` crashed on Windows. That fork and its notes are not
part of pzz anymore: development runs on Linux and the tool must come from the
official repository.

Sources checked:

- Upstream: [aidenybai/tla-ts](https://github.com/aidenybai/tla-ts), commit
  `ab47137575b5b09e072f958f225ced60b7d86086`, npm `tla@0.0.24`, skill
  `skills/tla` and the repository `LICENSE`.
- Skill entry point: `https://tla-ts.com/llms.txt`; the official prompt asks
  the agent to read `llms.txt`, model-check the code, and report each violation
  with its steps before changing any code.
- License: MIT text plus additional terms restricting AI training/evaluation
  and paid hosted/SaaS use. The file is kept verbatim in `assets/tla/LICENSE`.

## Decision

- Vendor the official skill directory as `skills/pzz-tla/`: `SKILL.md`,
  `draw.ts`, `layout.ts` and `statechart.ts`, with the upstream license in
  `assets/tla/LICENSE`. The three helper files stay byte-identical to
  upstream; `skills/pzz-tla` is excluded from Biome and Knip so formatting and
  unused-export checks never rewrite them.
- Rename the frontmatter to `name: pzz-tla`, keep the upstream description and
  extend it with common triggers ("formally verify", "TLA", "TLA+", "tla-ts",
  "model check", "race condition", "deadlock", "liveness"). Add a provenance
  notice and an "In pzz projects" section covering:
  - `pzz init` adds `tla@0.0.24` as an exact devDependency and installs the
    skill at `.agents/skills/pzz-tla/SKILL.md` together with its helpers;
  - use the local dependency on Linux (`npx tla <file> -noTE`); the CLI
    requires Node.js and does not run under Bun;
  - report violations with numbered steps and ask before changing code;
  - official docs and agent index: `https://tla-ts.com/llms.txt`.
- `scripts/lib/versions.ts` pins `TLA_VERSION = "0.0.24"` and `TLA_COMMIT`.
- The managed `AGENTS.md` notice gets a TLA-ts trigger row pointing to
  `pzz-tla`.
- No fork branch, Windows workaround or fork URL appears in the skill, docs,
  or code. TLA-ts is always installed like the other toolbox tools (ADR 0012).
- Update procedure: bump `TLA_VERSION` / `TLA_COMMIT` and this ADR, replace the
  four files and `assets/tla/LICENSE` from that upstream commit, re-apply the
  pzz frontmatter/provenance/integration delta, sync
  `.agents/skills/pzz-tla/`, and run the checks.

## Consequences

- Every pzz project gets the official TLA-ts workflow and can model-check
  TypeScript without installing anything manually; `pzz-tla` triggers on
  formal-verification and race/deadlock requests.
- The skill is usable on Node.js projects and CI; pzz itself remains a Bun CLI
  and adds `tla` to target `package.json` files as an exact devDependency.
- No Windows fork is referenced; Linux uses the official package.
- Tests assert the eight-skill list, recursive installation of the three TLA
  helpers, dogfood copy equality, the license file, the `tla@0.0.24`
  dependency, and the TLA row in the managed notice. The vendored helpers are
  excluded from Biome and Knip.
