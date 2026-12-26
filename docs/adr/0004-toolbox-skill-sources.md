# 0004 - Toolbox skill sources audit

- Status: accepted
- Date: 2026-12-19

## Context

pzz initializes a per-project toolbox: portless, lat.md, env.style, Tear,
Wish and deepsec. `pzz init` installs one `pzz-*` skill per toolbox concern in
`.agents/skills/`. A skill must come from an authoritative source: the official
upstream skill (vendored), an official `llms.txt`/docs reference, or, only when
neither exists, a skill written manually from the official documentation.

The 0.10.0 audit checked each upstream repository tree, website `llms.txt` and
the pzz integration code:

| Tool | Upstream version / commit | Official skill? | `llms.txt`? | Decision |
| --- | --- | --- | --- | --- |
| portless | v0.19.0 `c67c4220f8e0442144f8f52470b79ed675e16d31` | `skills/portless/SKILL.md` (Apache-2.0) | `https://portless.sh/llms.txt` (200) | Vendor official skill as `pzz-portless`, add pzz section, keep `assets/portless/LICENSE`. |
| lat.md | v0.13.14 `af04d0afaf6c5573df460044ce12eb8936c0b2af` | `templates/skill/SKILL.md` (MIT, generated as `lat-md` by `lat init`) | none (404) | Replace the hand-written `pzz-lat` with the official template, add pzz section, keep `assets/lat/LICENSE`; `lat-md` stays lat.md-owned. |
| env.style | v1.0.1 `6eec0bdc8fa293cac50fcfd1e4e46c64dbda5235` | none in repo | none (404) | Write `pzz-env-style` manually from the official README and cite it; no upstream code vendored. |
| Wish | v0.2.0 `36554dda86ea5e5c6ee8ea32b17491dfec805b32` | `skills/wish/SKILL.md` (MIT) | `https://wish.primitive8.cc/llms.txt` (200) | Already vendored as `pzz-wish` (ADR 0002); keep it. |
| pzz init | this repository | pzz's own command | n/a | Keep `pzz-init`; verify against CLI help and README. |

## Decision

- `pzz-portless` is the official portless skill v0.19.0 renamed `pzz-portless`,
  with a vendoring notice and an "In pzz projects" section (`portless` exact
  devDependency, `bun run dev:portless`, no global install needed). In 0.15.0
  the skill was split: `SKILL.md` is a short pzz-oriented guide (quick start,
  troubleshooting, no global npm install recommendation) and the full upstream
  reference lives in `references/portless.md`; skill installation is recursive
  (ADR 0010).
- `pzz-lat` is the official lat.md template v0.13.14 renamed `pzz-lat`, with a
  vendoring notice, an "In pzz projects" section (pzz commands, OpenCode 2
  plugin, offline `lat search` default, interactive `lat init` caveat), and a
  description narrowed in 0.15.0 to projects with `lat.md/` (ADR 0010).
- `pzz-env-style` is manual, based on the official env.style v1.0.1 README. It
  documents the options, detection order, `public/__envstyle/` self-ignored
  output and known limits, plus pzz's Next/Vite/Astro patches. Upstream only
  names Next.js and Vite; pzz's Astro support is the Vite plugin in
  `astro.config.*` because Astro runs on Vite. Its description excludes generic
  brand asset generation (logo generation and `pzz-logo` were removed in
  0.16.0), and 0.15.0 changed config detection to the
  config AST (comments no longer count) (ADR 0010).
- `pzz-wish` remains the vendored official Wish skill (ADR 0002); the official
  site also publishes `llms.txt`, but the skill is the stronger source.
- `pzz-init` remains pzz's own documentation-derived skill; `pzz-logo` was
  removed with logo generation in 0.16.0.
- Any future skill addition follows the same order: official skill, then
  `llms.txt`/docs, then manual from official docs, recording the source,
  version/commit and delta here. Include the upstream licence under
  `assets/<tool>/` whenever upstream content is vendored.

## Consequences

- `pzz init` installs the audited skills (`pzz-env-style`, `pzz-init`,
  `pzz-lat`, `pzz-portless`, `pzz-wish`); ADR 0005 adds `pzz-deepsec` and
  ADR 0006 adds `pzz-tear` (seven total at the repo root after `pzz-logo` was
  removed in 0.16.0; repo-level skills are omitted in workspace
  subdirectories).
- Upstream ambiguity is explicit: env.style has no official skill or `llms.txt`
  so its skill is pzz-authored; lat.md has an official template but no
  `llms.txt`; portless and Wish have both and use their official skills.
- `pzz-lat` now carries the authoritative lat.md authoring rules and corrects
  the earlier note about semantic search requiring a key (`lat search` works
  offline by default in v0.13.14).
- Since 0.15.0 `pzz-portless/SKILL.md` is short and the full upstream reference
  is in `references/portless.md`; the package still ships the vendored content
  plus two licence files.
- Tests in `tests/wish.test.ts` assert every `skills/pzz-*` directory matches
  its dogfood copy under `.agents/skills/`; `tests/skills.test.ts` asserts the
  seven-skill install list, recursive copies and the portless size budget.

## Update - 0.19.0

`pzz-lat` no longer documents OpenCode tools or plugins; it documents the lat.md CLI commands. `pzz-tla` is the official TLA-ts skill from `aidenybai/tla-ts` v0.0.24 (ADR 0011); eight skills are always installed (ADR 0012).

## Update - 1.0.0

The toolbox gains Glyph kit, the official `alextraykov/glyph-kit` v0.3.0 skill, vendored as `pzz-glyph-kit` with its bundled scripts and licence; it is skill-only and adds no npm dependency (ADR 0013).

## Update - 1.1.0

The toolbox gains Vite+ (`pzz-vite-plus`, manual from official Vite+/Oxc docs) and pzz target projects get `vite-plus@1.12.0`; pzz itself uses standalone oxlint/oxfmt/tsrs (ADR 0014).

## Update - 1.2.0

`pzz-portless` and `pzz-init` document `pzz dev-test` and its non-interactive proxy workflow; no upstream skill content changes beyond the pzz integration notes documented in ADR 0015.

## Update - 1.3.0

Deepsec is removed from the toolbox (ADR 0017). `pzz-audit` is pzz-authored and orchestrates the existing Tear and TLA-ts skills without adding a new source or dependency (ADR 0016).
