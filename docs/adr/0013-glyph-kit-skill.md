# 0013 - Vendor the official Glyph kit skill as pzz-glyph-kit

- Status: accepted
- Date: 2026-12-24

## Context

Glyph kit ([glyph-kit.traykov.cc](https://glyph-kit.traykov.cc/)) is a skill
for coding agents that draws product-design figures, wireframes, charts,
flows, roadmaps, decks and reports as plain text from small JSON specs. It is
published from [alextraykov/glyph-kit](https://github.com/alextraykov/glyph-kit)
under MIT and installed upstream with `npx skills add alextraykov/glyph-kit`.

Unlike the other toolbox tools, Glyph kit has no runtime package to add to a
project. The npm package named `glyph-kit` is an unrelated project. The skill
ships its own dependency-free Node.js scripts (`scripts/glyph-kit.mjs`) plus
reference guides, examples and templates; Node.js 18+ is required, and PDF/PNG
exports use an existing Chromium browser.

## Decision

- Vendor the upstream `skills/glyph-kit/` directory at tag `v0.3.0`, commit
  `8385085d61036f5175c7b9379a7410f8f670406a`, as `skills/pzz-glyph-kit/` and
  dogfood it at `.agents/skills/pzz-glyph-kit/`. `pzz init` installs it
  recursively like every other pzz skill (nine skills total).
- Add `assets/glyph-kit/LICENSE` alongside the skill's own `LICENSE`; all
  upstream scripts, reference files, examples, templates, assets and README
  stay byte-identical and are excluded from Biome and Knip.
- The only `SKILL.md` delta is: frontmatter `name: pzz-glyph-kit`, extra
  natural-language triggers in the description, a provenance notice, and an
  "In pzz projects" section explaining:
  - installation path `.agents/skills/pzz-glyph-kit/`;
  - no npm dependency is added (the npm `glyph-kit` package is unrelated);
  - commands run with Node.js 18+ as
    `node .agents/skills/pzz-glyph-kit/scripts/glyph-kit.mjs <command>`;
  - specs and outputs stay in the user's project folder; numbers must be
    sourced or marked `Illustrative` (SAMPLE DATA stamp);
  - PDF/PNG exports need Chromium; other outputs need only Node.js.
- Add a `pzz-glyph-kit` row to the managed `AGENTS.md` router with triggers
  for text diagrams, charts, wireframes, flows, roadmaps, decks and reports,
  and a safety rule against inventing numbers.
- Update procedure: bump the version/commit here, replace the skill directory
  and `assets/glyph-kit/LICENSE` from that upstream commit, re-apply the
  `SKILL.md` delta, sync `.agents/skills/pzz-glyph-kit/`, and run the checks.

## Consequences

- Every pzz project can ask for text-first product-design figures with no
  install step beyond `pzz init`; the project `package.json` gains no Glyph kit
  dependency.
- The package grows by the vendored skill (~820 KB across 90 files); the
  scripts stay self-contained and Node-only, while pzz itself remains a Bun CLI.
- `pzz-glyph-kit` triggers on diagram/wireframe/chart/deck/report requests and
  is referenced by the single managed `AGENTS.md` router.
- Tests assert nine skills, recursive installation of the bundled scripts and
  reference files, synced dogfood copies, the licence, upstream provenance,
  the absence of the unrelated npm dependency, and the Glyph kit row/rule in
  the managed notice.
