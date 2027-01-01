# Contributing

How to work on `pzz`. The agent guidance in `AGENTS.md` applies too.

## Commands

- Install: `bun install`
- Init a project locally: `bun scripts/cli.ts init <dir> --dry-run`
- Update a project locally: `bun scripts/cli.ts update <dir> --dry-run`
- Lint + format check: `bun run lint` (auto-fix: `bun run lint:fix`) ; format only: `bun run format`
- Typecheck: `bun run typecheck` (tsrs)
- Tests: `bun test`
- Network e2e (after publishing): `PZZ_E2E=1 bun test tests/e2e.test.ts`
- Publish: `bun publish` (runs `prepublishOnly`)

A target project uses `bun run pzz:init` and `bun run pzz:update`.
`@bc1pzzfnxl/pzz` is a normal npm devDependency; no global binary is installed.
`pzz setup` is kept only as a deprecated alias for `pzz init`.

## Layout

- `bin/pzz.cjs`: npm bin entrypoint; re-executes Bun with `scripts/cli.ts`.
- `scripts/cli.ts`: CLI entrypoint; routes `init`, `dev-test`, `setup` (deprecated alias), `update`, `help` and `--version`.
- `scripts/init.ts`: single-command executor (bootstrap pzz, scripts, skills, dependencies, Vite+ config, config patch, lat, Wish kit, AGENTS notice).
- `scripts/dev-test.ts`: `pzz dev-test`: existing verification scripts, portless dev server, HTTP smoke check and cleanup.
- `scripts/update.ts`: `pzz update`: `bun add -d @bc1pzzfnxl/pzz@latest`, reconcile scripts, then run the project's `pzz:init`.
- `scripts/lib/init-plan.ts`: unified framework/target detection and init plan.
- `scripts/lib/dev-workflow.ts`: pure helpers for `pzz dev-test` (script plan, portless proxy/URL parsing and cleanup ownership state).
- `scripts/lib/scripts.ts`: `pzz:*` and Vite+ script defaults, legacy update migration and custom-script preservation.
- `scripts/lib/skills.ts`: recursive skill installation and freshness checks.
- `scripts/lib/agents-notice.ts`: managed single-AGENTS.md router, upsert, conflict handling and legacy migration.
- `scripts/lib/versions.ts`: pinned tool versions (`portless@0.19.0`, `lat.md@0.13.14`, `env.style@1.0.1`, `@anomaly/tear@0.4.0`, `tla@0.0.24`, `vite-plus@1.12.0`, `Wish 0.2.0`) and the pzz package version reader.
- `scripts/lib/wish.ts`: vendored Wish kit detection, writes, legacy skill cleanup, hook detection (worktrees included) and install.
- `scripts/lib/env-style.ts`: magicast patches and AST detection for Next/Vite/Astro configs.
- `scripts/lib/vite-plus.ts`: Vite+ config template, generated-config marker and detection.
- `skills/pzz-audit/SKILL.md`: pzz-owned end-to-end audit workflow that runs `pzz-tear` then `pzz-tla` sequentially (ADR 0016).
- `skills/pzz-env-style/SKILL.md`: manual env.style skill from the official README (no upstream skill or `llms.txt`).
- `skills/pzz-init/SKILL.md`: agent workflow for the one-command init/update flow.
- `skills/pzz-lat/SKILL.md`: official lat.md skill template (v0.13.14), extended with pzz integration notes.
- `skills/pzz-portless/SKILL.md`, `skills/pzz-portless/references/portless.md`: short pzz portless guide plus full upstream reference.
- `skills/pzz-glyph-kit/`: official Glyph kit skill (v0.3.0, upstream commit `8385085d61036f5175c7b9379a7410f8f670406a`) with upstream-identical scripts, reference, examples, templates, assets and MIT licence.
- `skills/pzz-tear/SKILL.md`: official Tear skill (v0.4.0), extended with pzz Bun/dependency notes.
- `skills/pzz-tla/`: official TLA-ts skill (v0.0.24, upstream commit `ab47137575b5b09e072f958f225ced60b7d86086`) plus upstream-identical `draw.ts`, `layout.ts` and `statechart.ts` helpers.
- `skills/pzz-vite-plus/SKILL.md`: manual Vite+ workflow skill (create, dev/build/test/check/pack/run/env/hooks/migrate, Oxc/tsrs) from the official Vite+ and Oxc docs, with portless dev-server handoff.
- `skills/pzz-wish/SKILL.md`: vendored Wish skill, pinned to upstream v0.2.0 with deltas recorded in ADR 0002.
- `assets/wish/`: vendored Wish scripts, viz report, workflow, AGENTS snippet and MIT licence.
- `assets/tear/LICENSE`: MIT licence for the vendored Tear skill.
- `assets/tla/LICENSE`: upstream licence for the vendored TLA-ts skill and helpers (MIT plus additional terms).
- `assets/glyph-kit/LICENSE`: MIT licence for the vendored Glyph kit skill.
- `assets/portless/LICENSE`: Apache-2.0 licence for the vendored portless skill.
- `assets/lat/LICENSE`: MIT licence for the vendored lat.md skill template.
- `tests/`: unit tests (`init-plan`, `cli`, `scripts`, `skills`, `agents-notice`, `env-style`, `dev-workflow`, `wish`) and the optional network e2e.
- `docs/agents/`: per-repo config for the Matt Pocock engineering skills.
- `docs/adr/`: architecture decisions.
- `AGENTS.md`: global guidance, plus pzz-specific rules at the bottom.

## Conventions

- Runtime is **bun only**. No Node, no npm. Every script starts with `#!/usr/bin/env bun`.
- TypeScript `strict` with `noUncheckedIndexedAccess`.
- `pzz init` is the single setup command: it requires an existing `package.json`, bootstraps pzz/scripts/skills, applies the whole toolbox, writes/refreshes the managed AGENTS notice, never scaffolds an app and never commits. `pzz setup` is only a deprecated alias; `pzz update` updates pzz and re-runs the project's `pzz:init`.
- `pzz:init` is always non-interactive; the only options are `--dry-run` and `--help`. There is no tool selection or opt-out flag: the whole toolbox is always installed. `lat init` runs with defaults, and `bun run lat:init` remains the explicit follow-up.
- It delegates `docs/agents/` to `setup-matt-pocock-skills`.
- env.style is patched through magicast for Next/Vite/Astro. Astro is Vite-based: inject `envStyle()` into `vite.plugins` in `astro.config.*`. Configuration detection parses the AST (comments do not count). When the config is ambiguous or unsupported, print the snippet instead of writing. On an unknown framework the dependency is still added with a warning (ADR 0007).
- Scripts are reconciled, never blindly overwritten: missing defaults are added, known defaults/legacy update defaults are migrated, and custom `pzz:*` scripts are preserved and reported. `.gitignore` receives missing baseline entries only (`node_modules/`, `dist/`, `coverage/`, `*.tgz`, `.env`, `.env.*`, `!.env.example`, `.lat-build`, `lat.md/.cache/`); existing entries are kept.
- Every skill ships as a directory. Installation is recursive and freshness compares every file; `pzz-portless` keeps a short SKILL.md and the full upstream doc under `references/`; `pzz-tla` ships its three statechart helpers; `pzz-glyph-kit` ships its upstream scripts, reference, examples, templates, assets and licence. All ten skills are always installed, including in workspace subdirectories.
- The toolbox is harness-neutral: do not generate OpenCode, Cursor, Claude or other harness-specific plugins or mirror directories. The universal contract is `AGENTS.md` plus `.agents/skills/pzz-*/SKILL.md` (ADR 0012).
- Logo generation was removed in 0.16.0; do not add image generation, fonts or logo assets back. `pzz init` migrates old pzz-owned `pzz:logo` scripts and `pzz-logo` skills out of existing projects without touching user files under `public/`.
- Every pzz-owned skill lives under `skills/pzz-*` and installs to `.agents/skills/pzz-*` only. Never ship an unprefixed pzz skill, and never touch `.claude`, `.cursor`, `.windsurf` or `.github/prompts` mirrors. `lat-md`, when `lat init` generates it, is lat.md's own skill and stays untouched.
- Source toolbox skills in this order: an official upstream skill (vendor it, keep its licence in `assets/<tool>/`, rename the frontmatter to `pzz-<tool>`, document deltas in the relevant ADR and keep the body otherwise upstream), then an upstream `llms.txt`/docs reference, then a manual skill written from the official docs. Never invent flags or behavior; cite the source in the skill and update the relevant ADR when a tool or upstream version changes. `pzz-init` is pzz's own documented command.
- Skill descriptions are routing surfaces: keep triggers concrete and add a "not for" when another skill owns the task (portless vs init, env.style vs generic asset generation, lat only with `lat.md/`). Keep SKILL.md bodies lean; move long upstream reference material to `references/` in the same skill directory.
- `pzz-audit` is pzz's own thin orchestrator (ADR 0016): observe, run `pzz-tear`, review the tree, run `pzz-tla`, review evidence, optionally loop once, then report. Tear and TLA are never run in parallel; keep a clean tree between phases and never weaken checks or auto-fix bugs. The Tear and TLA skills remain separate top-level vendored skills and sources of truth.
- Tear's skill is the vendored official `skills/tear/SKILL.md` v0.4.0 (ADR 0006). `pzz init` adds `@anomaly/tear@0.4.0` as an exact devDependency when missing; it never writes tests or adds a test script automatically. The skill only writes pass-1 tests when asked and requires planted-bug proof. `.tear-failures/` is added to `.gitignore` only when a Tear test is added.
- Glyph kit is a skill-only tool: vendor the official `skills/glyph-kit/` directory from `alextraykov/glyph-kit` v0.3.0 (ADR 0013) as `pzz-glyph-kit`, keeping its bundled files byte-identical except the documented `SKILL.md` delta. Do not add the unrelated npm `glyph-kit` package; its scripts are self-contained and require Node.js 18+. Exclude `skills/pzz-glyph-kit` and its `.agents` copy from Oxfmt/Oxlint and Knip.
- TLA-ts's skill is the vendored official `skills/tla/` directory from `aidenybai/tla-ts` v0.0.24 (ADR 0011). `pzz init` adds `tla@0.0.24` as an exact devDependency and installs `pzz-tla` with its three helpers. Never vendor the old Windows fork or write fork/Windows notes into the skill. The helpers stay byte-identical to upstream, so `skills/pzz-tla` is excluded from Oxfmt/Oxlint and Knip.
- Dependency detection checks `package.json` only (`hasPortless`, `hasLat`, `hasEnvStyle`, `hasTear`, `hasTla`); config files, scripts and data directories can exist without the package and must not suppress adding the dependency.
- Tool versions are pinned in `scripts/lib/versions.ts` and match the vendored skills/ADRs. Already installed versions are never changed; a mismatch note tells the user when an installed version differs from the tested pin. Version bumps touch the constant, the matching skill/ADR and tests.
- `AGENTS.md` is the single managed agent file: the block between `<!-- pzz:begin v1 -->` and `<!-- pzz:end v1 -->` is regenerated and always lists triggers, skills and commands for every tool. Everything outside the markers is preserved. Malformed markers are left intact with a warning; clean pzz 0.14 generated files are migrated. `CLAUDE.md` is not modified. The Wish section is appended to the same `AGENTS.md`.
- `pzz dev-test` is pzz's own cross-project workflow (ADR 0015): inspect `package.json` scripts only, run existing `check`, `test`, `test:tear`, `tla:check`, `lat:check` and `build` scripts in that order, reuse an existing portless proxy or start an unprivileged one on `PORTLESS_PORT` (default `1355`, plain HTTP unless `PORTLESS_HTTPS=1`), launch the dev command through portless, wait for a non-empty HTTP `200` (plus optional `DEV_TEST_EXPECT`), and clean up on success, failure and signals. Never stop a proxy the workflow did not start. `pzz init` adds `dev:test = "pzz dev-test"` when missing and a `dev` script exists, preserving custom scripts.
- Wish is vendored at a pinned upstream commit (see ADR 0002 and `scripts/lib/wish.ts`). Keep the vendored files byte-identical except for the documented pzz deltas; `assets/wish` is excluded from Oxfmt/Oxlint so formatting never rewrites them. `pzz init` installs or refreshes it at the repo root and treats the scripts and workflow as pzz-owned; `AGENTS.md`, `.gitignore` and `.wish.json` only receive additive edits; an existing `viz` value is respected. The legacy `.agents/skills/wish` folder from pzz 0.9.0 is removed only when it still matches that pzz-owned copy.
- Vite+ (`vite-plus@1.12.0`) is the target project toolchain (Oxlint/Oxfmt/tsrs/Vitest/`vp pack`), while pzz itself uses standalone Oxc (`oxlint`, `oxfmt`, `tsrs`) to stay light. `pzz init` adds the exact dependency and missing scripts, writes `vite.config.ts` only when no Vite config exists, preserves existing configs/scripts, warns on non-Vite+ configs to run `vp migrate`, and installs `pzz-vite-plus` (ADR 0014). Never overwrite an existing Vite/Astro/Next config or auto-install `vp staged` (Wish already owns `commit-msg`). `pzz-vite-plus` is the routing skill for creating/scaffolding web apps, servers, libraries or monorepos, dev servers, builds, tests, lint/format/typecheck, package management and tooling; it uses `vp ...` commands and hands the dev-server URL/proxy/smoke to `pzz-portless` (`dev` script may be `vp dev`; `bun run dev:portless`/`dev:test` wraps it). Property/model tests stay with `pzz-tear`, formal checks with `pzz-tla`, combined audits with `pzz-audit`.
- pzz repo dev stack: `oxlint` + `oxfmt --check` for `bun run lint`, `oxfmt` for formatting, `tsrs --noEmit` for typechecking, `bun test` for tests. `.oxfmtrc.json` and `.oxlintrc.json` exclude vendored/dogfood skill files and markdown; keep vendored files byte-identical.
- Keep pzz-specific additions at the bottom of `AGENTS.md`. The repo's own `AGENTS.md` includes a "Toolbox routing" table mirroring the generated router; keep it in sync with `scripts/lib/agents-notice.ts` so every skill has a routing row and default behavior.
- Write every skill under `skills/` and every doc (`README.md`, `CONTRIBUTING.md`, `GLOSSARY.md`, `docs/`) in English, regardless of the conversation language.
- Scratch files in skills go outside the repo using the OS temp directory (`$TMPDIR`/`%TEMP%`); local repo scratch work goes under `~`, not `/tmp`.

## pzz init

`pzz init <dir>` requires an existing `package.json`; it stops otherwise. It
bootstraps `@bc1pzzfnxl/pzz@^<version>` and the `pzz:*` scripts when missing,
adds `dev:portless` and `dev:test` (`pzz dev-test`), adds the six pinned tool
dependencies, installs all ten skills, wires lat/portless/env.style, installs
the Wish kit, removes former pzz-owned logo and deepsec skills, and
writes the managed AGENTS
notice last (after `lat init`, so a file created during the run still gets the
notice). It never installs global tools, never writes `docs/agents/`, and never
commits.

`pzz init` installs the Wish kit at the repo root, including
`scripts/wish-lock-check.sh`, `scripts/install-wish-lock-hooks.sh`,
`scripts/wish-viz.mjs`, `scripts/wish-viz-fonts.mjs`,
`.github/workflows/wish-lock.yml`, the `## Wish programming` section in
`AGENTS.md`, `.wish/` in `.gitignore`, `.wish.json` with `"viz": true` when it
is missing or has no `viz` key, and the local `commit-msg` hook through
`sh scripts/install-wish-lock-hooks.sh`. If `sh` is missing, a foreign
`commit-msg` hook exists, or the hook install fails, `pzz init` warns and
continues; the GitHub workflow still enforces the lock. Hook detection resolves
worktrees via Git. ADR 0002 records the pinned upstream commit, the pzz deltas
and the update procedure; ADR 0003 records the `pzz-*` skill naming.

Deepsec was removed from the toolbox in 1.3.0 (ADR 0017): `pzz init` removes
a former pzz-owned `.agents/skills/pzz-deepsec` skill, stops scaffolding
`.deepsec/`, and leaves any existing `.deepsec/` workspace untouched.

`bun run pzz:update` is the single update command: it adds
`@bc1pzzfnxl/pzz@latest` and re-runs the project's `pzz:init` script, so new
dependencies, scaffolds, skills and the managed AGENTS notice are applied in
one step. ADR 0008 and ADR 0009 record the one-command flow and notice; ADR
0012 records the universal harness-neutral contract.

## Logos

Logo generation was removed from pzz in 0.16.0 together with its fonts,
palettes, assets and `pzz-logo` skill. Do not reintroduce it.

## Publishing

The package is published as `@bc1pzzfnxl/pzz` on npm. Bump `version` in `package.json`, run
the checks, then:

```bash
bun publish
```

After publishing, run the optional network e2e:
`PZZ_E2E=1 bun test tests/e2e.test.ts`.

`files` controls what ships: `bin`, `scripts`, `assets`, `skills`, `README.md`
and `LICENSE`. `magicast` is the only runtime dependency, so target projects do
not declare it. Never commit an npm token.

## Agent skills

The Matt Pocock engineering skills (`to-spec`, `to-tickets`, `triage`,
`domain-modeling`) read their per-repo config from `docs/agents/`. The
`## Agent skills` block in `AGENTS.md` is only the pointer; edit the files under
`docs/agents/` directly when the tracker, labels or domain layout changes.
