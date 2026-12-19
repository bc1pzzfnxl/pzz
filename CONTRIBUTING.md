# Contributing

How to work on `pzz`. The agent guidance in `AGENTS.md` applies too.

## Commands

- Install: `bun install`
- Init a project locally: `bun scripts/cli.ts init <dir> --dry-run`
- Update a project locally: `bun scripts/cli.ts update <dir> --dry-run`
- Lint: `bun run lint` (auto-fix: `bun run lint:fix`)
- Typecheck: `bun run typecheck`
- Tests: `bun test`
- Network e2e (after publishing): `PZZ_E2E=1 bun test tests/e2e.test.ts`
- Publish: `bun publish` (runs `prepublishOnly`)

A target project uses `bun run pzz:init` and `bun run pzz:update`.
`@bc1pzzfnxl/pzz` is a normal npm devDependency; no global binary is installed.
`pzz setup` is kept only as a deprecated alias for `pzz init`.

## Layout

- `bin/pzz.cjs`: npm bin entrypoint; re-executes Bun with `scripts/cli.ts`.
- `scripts/cli.ts`: CLI entrypoint; routes `init`, `setup` (deprecated alias), `update`, `help` and `--version`.
- `scripts/init.ts`: single-command executor (bootstrap pzz, scripts, skills, dependencies, config patch, lat, Wish kit, Deepsec scaffold, AGENTS notice).
- `scripts/update.ts`: `pzz update`: `bun add -d @bc1pzzfnxl/pzz@latest`, reconcile scripts, then run the project's `pzz:init`.
- `scripts/lib/init-plan.ts`: unified framework/target detection and init plan.
- `scripts/lib/scripts.ts`: `pzz:*` script defaults, legacy update migration and custom-script preservation.
- `scripts/lib/skills.ts`: recursive skill installation, freshness checks and workspace skill selection.
- `scripts/lib/agents-notice.ts`: managed AGENTS.md notice rendering, upsert, conflict handling and legacy migration.
- `scripts/lib/versions.ts`: pinned tool versions (`portless@0.19.0`, `lat.md@0.13.14`, `env.style@1.0.1`, `@anomaly/tear@0.4.0`, `deepsec@2.3.16`, `Wish 0.2.0`) and the pzz package version reader.
- `scripts/lib/wish.ts`: vendored Wish kit detection, writes, legacy skill cleanup, hook detection (worktrees included) and install.
- `scripts/lib/deepsec.ts`: deepsec scaffold detection and pinned `deepsec@2.3.16 init --scaffold-only` runner.
- `scripts/lib/env-style.ts`: magicast patches and AST detection for Next/Vite/Astro configs.
- `scripts/lib/lat-plugin.ts`: source of the OpenCode 2 plugin that exposes lat.md tools.
- `skills/pzz-deepsec/SKILL.md`: official deepsec skill (commit `631c499`, npm `2.3.16`), extended with pzz scaffold notes.
- `skills/pzz-env-style/SKILL.md`: manual env.style skill from the official README (no upstream skill or `llms.txt`).
- `skills/pzz-init/SKILL.md`: agent workflow for the one-command init/update flow.
- `skills/pzz-lat/SKILL.md`: official lat.md skill template (v0.13.14), extended with pzz integration notes.
- `skills/pzz-portless/SKILL.md`, `skills/pzz-portless/references/portless.md`: short pzz portless guide plus full upstream reference.
- `skills/pzz-tear/SKILL.md`: official Tear skill (v0.4.0), extended with pzz Bun/dependency notes.
- `skills/pzz-tla/`: official TLA-ts skill (`SKILL.md`) plus upstream `draw.ts`, `layout.ts` and `statechart.ts` helpers.
- `skills/pzz-wish/SKILL.md`: vendored Wish skill, pinned to upstream v0.2.0 with deltas recorded in ADR 0002.
- `assets/wish/`: vendored Wish scripts, viz report, workflow, AGENTS snippet and MIT licence.
- `assets/deepsec/LICENSE`, `assets/deepsec/NOTICE`: Apache-2.0 licence and NOTICE for the vendored deepsec skill.
- `assets/tear/LICENSE`: MIT licence for the vendored Tear skill.
- `assets/portless/LICENSE`: Apache-2.0 licence for the vendored portless skill.
- `assets/lat/LICENSE`: MIT licence for the vendored lat.md skill template.
- `assets/tla/LICENSE`: upstream licence for the vendored TLA-ts skill and helpers (MIT plus additional terms).
- `tests/`: unit tests (`init-plan`, `cli`, `scripts`, `skills`, `agents-notice`, `env-style`, `lat-plugin`, `wish`) and the optional network e2e.
- `docs/agents/`: per-repo config for the Matt Pocock engineering skills.
- `docs/adr/`: architecture decisions.
- `AGENTS.md`: global guidance, plus pzz-specific rules at the bottom.

## Conventions

- Runtime is **bun only**. No Node, no npm. Every script starts with `#!/usr/bin/env bun`.
- TypeScript `strict` with `noUncheckedIndexedAccess`.
- `pzz init` is the single setup command: it requires an existing `package.json`, bootstraps pzz/scripts/skills, applies the whole toolbox, writes/refreshes the managed AGENTS notice, never scaffolds an app and never commits. `pzz setup` is only a deprecated alias; `pzz update` updates pzz and re-runs the project's `pzz:init`.
- `pzz:init` is always non-interactive; `--yes` is accepted as a no-op. `lat init` runs with defaults, and `bun run lat:init` remains the explicit interactive follow-up.
- It delegates `docs/agents/` to `setup-matt-pocock-skills`.
- env.style is patched through magicast for Next/Vite/Astro. Astro is Vite-based: inject `envStyle()` into `vite.plugins` in `astro.config.*`. Configuration detection parses the AST (comments do not count). When the config is ambiguous or unsupported, print the snippet instead of writing. On an unknown framework the dependency is still added with a warning (ADR 0007).
- Scripts are reconciled, never blindly overwritten: missing defaults are added, known defaults/legacy update defaults are migrated, and custom `pzz:*` scripts are preserved and reported. The project's `pzz:init` script is the persistent source of truth for opt-outs.
- Every skill ships as a directory. Installation is recursive and freshness compares every file; `pzz-portless` keeps a short SKILL.md and the full upstream doc under `references/`. In a workspace subdirectory only local-tool skills are installed; `pzz-wish` and `pzz-deepsec` are repo-level and unmodified stale copies are removed.
- The OpenCode plugin targets the V2 API only: `@opencode/plugin` and `Plugin.define`. OpenCode 2 rejects the V1 `@opencode-ai/plugin` package at load time, so never write that import. Keep the plugin free of absolute paths: resolve `bun` and the lat.md CLI at load time (including hoisted workspace `node_modules`), and never use synchronous child processes in the idle handler.
- Logo generation was removed in 0.16.0; do not add image generation, fonts or logo assets back. `pzz init` migrates old pzz-owned `pzz:logo` scripts and `pzz-logo` skills out of existing projects without touching user files under `public/`.
- Every pzz-owned skill lives under `skills/pzz-*` and installs to `.agents/skills/pzz-*` only. Never ship an unprefixed pzz skill, and never touch `.claude`, `.cursor`, `.windsurf` or `.github/prompts` mirrors. `lat-md`, when `lat init` generates it, is lat.md's own skill and stays untouched.
- Source toolbox skills in this order: an official upstream skill (vendor it, keep its licence in `assets/<tool>/`, rename the frontmatter to `pzz-<tool>`, document deltas in ADR 0004/0005 and keep the body otherwise upstream), then an upstream `llms.txt`/docs reference, then a manual skill written from the official docs. Never invent flags or behavior; cite the source in the skill and update the relevant ADR when a tool or upstream version changes. `pzz-init` is pzz's own documented command.
- Skill descriptions are routing surfaces: keep triggers concrete and add a "not for" when another skill owns the task (portless vs init, env.style vs generic asset generation, lat only with `lat.md/`). Keep SKILL.md bodies lean; move long upstream reference material to `references/` in the same skill directory.
- Deepsec's skill is the vendored official root `SKILL.md` (ADR 0005). `pzz init` only runs the pinned `npx -y deepsec@2.3.16 init --scaffold-only` (never dependency install, login, or paid `process`/`revalidate`). `.deepsec/` is deepsec's own pnpm/npm workspace and stays tracked; never add `.deepsec/` to the root `.gitignore`.
- Tear's skill is the vendored official `skills/tear/SKILL.md` v0.4.0 (ADR 0006). `pzz init` adds `@anomaly/tear@0.4.0` as an exact devDependency when missing; it never writes tests or adds a test script automatically. The skill only writes pass-1 tests when asked and requires planted-bug proof. `.tear-failures/` is added to `.gitignore` only when a Tear test is added.
- TLA-ts's skill is the vendored official `skills/tla/` directory (ADR 0011): `SKILL.md` renamed `pzz-tla` with a pzz section, plus upstream-identical `draw.ts`, `layout.ts` and `statechart.ts`, and `assets/tla/LICENSE` (MIT plus additional terms). `skills/pzz-tla` is excluded from Biome and Knip so the helpers stay byte-identical; it is installed recursively at the root and in workspace subdirectories. pzz does not add `tla` as a dependency by default. The managed notice includes a TLA row; tests assert the vendored layout, license and dogfood copies.
- Dependency detection checks `package.json` only (`hasPortless`, `hasLat`, `hasEnvStyle`, `hasTear`); config files, scripts and data directories can exist without the package and must not suppress adding the dependency.
- Tool versions are pinned in `scripts/lib/versions.ts` and match the vendored skills/ADRs. Already installed versions are never changed; a mismatch note tells the user when an installed version differs from the tested pin. Version bumps touch the constant, the matching skill/ADR and tests.
- `AGENTS.md` / `CLAUDE.md` is a managed notice: the block between `<!-- pzz:begin v1 -->` and `<!-- pzz:end v1 -->` is regenerated from the active tools and workspace, while everything outside the markers is preserved. When both files exist the block is updated in both. Malformed markers are left intact with a warning; clean pzz 0.14 generated files are migrated. `pzz init --no-*` options and workspace subdirs must never produce guidance/skills for disabled or repo-level tools.
- Wish is vendored at a pinned upstream commit (see ADR 0002 and `scripts/lib/wish.ts`). Keep the vendored files byte-identical except for the documented pzz deltas; `assets/wish` is excluded from Biome so formatting never rewrites them. Wish has no opt-out flag: `pzz init` installs or refreshes it at the repo root (skipped inside a workspace subdirectory) and treats the scripts and workflow as pzz-owned; `pzz-wish` itself is installed by the skills step. `AGENTS.md`, `.gitignore` and `.wish.json` only receive additive edits; an existing `viz` value is respected. The legacy `.agents/skills/wish` folder from pzz 0.9.0 is removed only when it still matches that pzz-owned copy.
- Keep pzz-specific additions at the bottom of `AGENTS.md`; the guidance above stays aligned with `~/.config/opencode/AGENTS.md`.
- Write every skill under `skills/` and every doc (`README.md`, `CONTRIBUTING.md`, `GLOSSARY.md`, `docs/`) in English, regardless of the conversation language.
- Scratch files in skills go outside the repo using the OS temp directory (`$TMPDIR`/`%TEMP%`); local repo scratch work goes under `~`, not `/tmp`.

## pzz init

`pzz init <dir>` requires an existing `package.json`; it stops otherwise. It
bootstraps `@bc1pzzfnxl/pzz@^<version>` and the `pzz:*` scripts when missing,
adds missing pinned dependencies, installs the workspace-appropriate skills
(eight at the root, including `pzz-tla` with its three helper files; repo-level
Wish/Deepsec skills omitted in subdirs), wires lat/portless/env.style, installs
the Wish kit and Deepsec scaffold at the root, removes former pzz-owned logo
scripts/skills, and writes the managed AGENTS notice last (after `lat init`, so
a file created during the run still gets the notice). TLA-ts is skill-only: no
`tla` dependency is added by default, and its skill tells agents to report
violations with numbered steps and ask before editing code. It never installs
global tools, never writes `docs/agents/`, and never commits.

At the repo root, `pzz init` installs the Wish kit with no Wish flag, including
`scripts/wish-lock-check.sh`, `scripts/install-wish-lock-hooks.sh`,
`scripts/wish-viz.mjs`, `scripts/wish-viz-fonts.mjs`,
`.github/workflows/wish-lock.yml`, the `## Wish programming` section in
`AGENTS.md`/`CLAUDE.md`, `.wish/` in `.gitignore`, `.wish.json` with
`"viz": true` when it is missing or has no `viz` key, and the local `commit-msg`
hook through `sh scripts/install-wish-lock-hooks.sh`. If `sh` is missing, a
foreign `commit-msg` hook exists, or the hook install fails, `pzz init` warns
and continues; the GitHub workflow still enforces the lock. Hook detection
resolves worktrees via Git. It skips Wish inside a workspace subdirectory (a
parent Git repo). ADR 0002 records the pinned upstream commit, the pzz deltas
and the update procedure; ADR 0003 records the `pzz-*` skill naming.

`pzz init` also scaffolds `.deepsec/` with the pinned
`npx -y deepsec@2.3.16 init --scaffold-only` when `.deepsec/deepsec.config.ts`
is missing; it skips Deepsec in a workspace subdirectory and warns without
failing if `npx` is unavailable or the scaffold fails. It never installs
`.deepsec` dependencies, logs in or runs paid AI scans. ADR 0005 records the
vendored skill source and this boundary.

`bun run pzz:update` is the single update command: it adds
`@bc1pzzfnxl/pzz@latest` and re-runs the project's `pzz:init` script, so new
dependencies, scaffolds, skills and the managed AGENTS notice are applied in
one step. Custom `pzz:init` flags are respected. The one-command flow and
notice are recorded in ADR 0008 and ADR 0009.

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
