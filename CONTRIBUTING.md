# Contributing

How to work on `pzz`. The agent guidance in `AGENTS.md` applies too.

## Commands

- Install: `bun install`
- Setup a project: `bun scripts/cli.ts setup <dir> --dry-run`
- Init a project locally: `bun scripts/cli.ts init <dir> --dry-run`
- Generate a logo locally: `bun scripts/cli.ts logo "pzz cms" --out ~/pzz-logos`
- Lint: `bun run lint` (auto-fix: `bun run lint:fix`)
- Typecheck: `bun run typecheck`
- Tests: `bun test`
- Publish: `bun publish` (runs `prepublishOnly`)

A target project uses `bun run pzz:init`, `bun run pzz:logo` and
`bun run pzz:update`. `@bc1pzzfnxl/pzz` is a normal npm devDependency; no global
binary is installed.

## Layout

- `bin/pzz.cjs`: npm bin entrypoint; re-executes Bun with `scripts/cli.ts`.
- `scripts/cli.ts`: CLI entrypoint; routes `setup`, `init` and `logo`.
- `scripts/setup.ts`: adds the pzz dependency, scripts, `pzz-*` skills and Wish kit to a project.
- `scripts/init.ts`: per-repo init (portless, lat, env.style, `@anomaly/tear@0.4.0`, Wish, Deepsec scaffold, logos).
- `scripts/logo.ts`: the `pzz logo` command.
- `scripts/lib/setup-plan.ts`: dependency, scripts, skills and Wish kit plan.
- `scripts/lib/init-plan.ts`: framework detection and init plan.
- `scripts/lib/wish.ts`: vendored Wish kit detection, writes, legacy skill cleanup and hook install.
- `scripts/lib/deepsec.ts`: deepsec scaffold detection and pinned `deepsec@2.3.16 init --scaffold-only` runner.
- `scripts/lib/env-style.ts`: magicast patches for Next/Vite/Astro configs.
- `scripts/lib/lat-plugin.ts`: source of the OpenCode 2 plugin that exposes lat.md tools.
- `scripts/lib/logo/`: palette, font, label, layout and SVG rendering.
- `skills/pzz-deepsec/SKILL.md`: official deepsec skill (commit `631c499`, npm `2.3.16`), extended with pzz scaffold notes.
- `skills/pzz-env-style/SKILL.md`: manual env.style skill from the official README (no upstream skill or `llms.txt`).
- `skills/pzz-init/SKILL.md`: agent workflow for running `pzz init` end to end.
- `skills/pzz-lat/SKILL.md`: official lat.md skill template (v0.13.14), extended with pzz integration notes.
- `skills/pzz-logo/SKILL.md`: agent workflow for generating logos.
- `skills/pzz-portless/SKILL.md`: official portless skill (v0.19.0), extended with pzz integration notes.
- `skills/pzz-tear/SKILL.md`: official Tear skill (v0.4.0), extended with pzz Bun/dependency notes.
- `skills/pzz-wish/SKILL.md`: vendored Wish skill, pinned to upstream v0.2.0 with the deltas recorded in ADR 0002 and ADR 0003.
- `assets/wish/`: vendored Wish scripts, viz report, workflow, AGENTS snippet and MIT licence.
- `assets/deepsec/LICENSE`, `assets/deepsec/NOTICE`: Apache-2.0 licence and NOTICE for the vendored deepsec skill.
- `assets/tear/LICENSE`: MIT licence for the vendored Tear skill.
- `assets/portless/LICENSE`: Apache-2.0 licence for the vendored portless skill.
- `assets/lat/LICENSE`: MIT licence for the vendored lat.md skill template.
- `assets/fonts/`: Allo and Geist Pixel static OTFs plus the OpenMono Bold subset, with OFL licences.
- `assets/logos/`: generated reference logos.
- `tests/init-plan.test.ts`, `tests/env-style.test.ts`, `tests/lat-plugin.test.ts`, `tests/logo.test.ts`, `tests/setup-plan.test.ts`, `tests/wish.test.ts`: unit tests, including the `pzz-*` skill layout, vendored skill sources, Deepsec scaffold and Tear dependency plans.
- `docs/agents/`: per-repo config for the Matt Pocock engineering skills.
- `docs/adr/`: architecture decisions.
- `AGENTS.md`: global guidance, plus pzz-specific rules at the bottom.

## Conventions

- Runtime is **bun only**. No Node, no npm. Every script starts with `#!/usr/bin/env bun`.
- TypeScript `strict` with `noUncheckedIndexedAccess`.
- `pzz init` never scaffolds an app and never commits.
- It delegates `docs/agents/` to `setup-matt-pocock-skills`.
- env.style is patched through magicast for Next/Vite/Astro. Astro is Vite-based: inject `envStyle()` into `vite.plugins` in `astro.config.*`. When the config is ambiguous or unsupported, print the snippet instead of writing.
- The OpenCode plugin targets the V2 API only: `@opencode/plugin` and `Plugin.define`. OpenCode 2 rejects the V1 `@opencode-ai/plugin` package at load time, so never write that import. Keep the plugin free of absolute paths: resolve `bun` and the lat.md CLI at load time.
- The default badge logo is fixed geometry in `scripts/lib/logo/layout.ts` (`layoutBadge`): cobalt tile by default (recolorable per project with `--palette`, geometry unchanged), double-Z mark at scale 0.72, full `PZZ` / `PZZ-<project>` name in OpenMono Bold below (one line, or two when the name is long), the whole block centred in the tile. The shipped OpenMono Bold file is subsetted to A-Z, 0-9, hyphen and space. Do not retune these constants casually.
- Every pzz-owned skill lives under `skills/pzz-*` and installs to `.agents/skills/pzz-*` only. Never ship an unprefixed pzz skill, and never touch `.claude`, `.cursor`, `.windsurf` or `.github/prompts` mirrors. `lat-md`, when `lat init` generates it, is lat.md's own skill and stays untouched.
- Source toolbox skills in this order: an official upstream skill (vendor it, keep its licence in `assets/<tool>/`, rename the frontmatter to `pzz-<tool>`, document deltas in ADR 0004/0005 and keep the body otherwise upstream), then an upstream `llms.txt`/docs reference, then a manual skill written from the official docs. Never invent flags or behavior; cite the source in the skill and update the relevant ADR when a tool or upstream version changes. `pzz-init` and `pzz-logo` are pzz's own documented commands.
- Deepsec's skill is the vendored official root `SKILL.md` (ADR 0005). `pzz init` only runs the pinned `npx -y deepsec@2.3.16 init --scaffold-only` (never dependency install, login, or paid `process`/`revalidate`). `.deepsec/` is deepsec's own pnpm/npm workspace and stays tracked; never add `.deepsec/` to the root `.gitignore`.
- Tear's skill is the vendored official `skills/tear/SKILL.md` v0.4.0 (ADR 0006). `pzz init` adds `@anomaly/tear@0.4.0` as an exact devDependency when missing; it never writes tests or adds a test script automatically. The skill only writes pass-1 tests when asked and requires planted-bug proof. `.tear-failures/` is added to `.gitignore` only when a Tear test is added.
- Dependency detection checks `package.json` only (`hasPortless`, `hasLat`, `hasEnvStyle`, `hasTear`); config files, scripts and data directories can exist without the package and must not suppress adding the dependency.
- Generated `AGENTS.md` is scoped to enabled tools and the workspace (Wish/Deepsec omitted inside a parent Git repo); `pzz init --no-*` options must not produce guidance for disabled tools.
- Wish is vendored at a pinned upstream commit (see ADR 0002 and `scripts/lib/wish.ts`). Keep the vendored files byte-identical except for the documented pzz deltas; `assets/wish` is excluded from Biome so formatting never rewrites them. Wish has no opt-out flag: both `pzz setup` and `pzz init` install or refresh it at the repo root (skipped inside a workspace subdirectory) and treat the vendored skill, scripts and workflow as pzz-owned. `AGENTS.md`, `.gitignore` and `.wish.json` only receive additive edits; an existing `viz` value is respected. The legacy `.agents/skills/wish` folder from pzz 0.9.0 is removed only when it still matches that pzz-owned copy.
- Keep pzz-specific additions at the bottom of `AGENTS.md`; the guidance above stays aligned with `~/.config/opencode/AGENTS.md`.
- Write every skill under `skills/` and every doc (`README.md`, `CONTRIBUTING.md`, `GLOSSARY.md`, `docs/`) in English, regardless of the conversation language.
- Scratch directories go under `~`, not `/tmp`, which is a small tmpfs.

## pzz setup

`pzz setup <dir>` adds `@bc1pzzfnxl/pzz@^<version>` to the target's devDependencies, wires
the `pzz:init`, `pzz:logo` and `pzz:update` scripts, installs
`.agents/skills/{pzz-deepsec,pzz-env-style,pzz-init,pzz-lat,pzz-logo,pzz-portless,pzz-tear,pzz-wish}/SKILL.md`,
and installs or refreshes the Wish kit at the repo root. It removes the legacy
pzz-owned `.agents/skills/wish` folder, is idempotent, needs an existing
`package.json`, never commits, skips the Wish kit inside a parent Git
repository, and installs the local Wish hook when the target is a Git repo.
Tests live in `tests/setup-plan.test.ts` and `tests/wish.test.ts`.

## pzz init

`pzz:init` and `pzz:logo` are the target-project commands. Tests live in
`tests/init-plan.test.ts`, `tests/env-style.test.ts`, `tests/logo.test.ts` and
`tests/wish.test.ts`. The target repo must have a `package.json`; `pzz:init`
stops otherwise. It never installs global tools, never writes `docs/agents/`,
and never commits.

`pzz:init` adds `@anomaly/tear@0.4.0` as an exact devDependency when missing
(ADR 0006); no Tear test files or scripts are generated.

At the repo root, `pzz:init` also installs the Wish kit with no Wish flag,
including `.agents/skills/pzz-wish/SKILL.md`, `scripts/wish-lock-check.sh`, `scripts/install-wish-lock-hooks.sh`,
`scripts/wish-viz.mjs`, `scripts/wish-viz-fonts.mjs`,
`.github/workflows/wish-lock.yml`, the `## Wish programming` section in
`AGENTS.md` (or `CLAUDE.md`), `.wish/` in `.gitignore`, `.wish.json` with
`"viz": true` when it is missing or has no `viz` key, and the local `commit-msg`
hook through `sh scripts/install-wish-lock-hooks.sh`. If `sh` is missing or the
hook install fails, `pzz init` warns and continues; the GitHub workflow still
enforces the lock. It skips Wish inside a workspace subdirectory (a parent Git
repo). The ADR (`docs/adr/0002-wish-skill.md`) records the pinned upstream
commit, the pzz deltas and the update procedure; ADR 0003 records the `pzz-*`
skill naming and setup/update installation.

`pzz:init` also scaffolds `.deepsec/` with the pinned
`npx -y deepsec@2.3.16 init --scaffold-only` when `.deepsec/deepsec.config.ts`
is missing; it skips Deepsec in a workspace subdirectory and warns without
failing if `npx` is unavailable or the scaffold fails. It never installs
`.deepsec` dependencies, logs in or runs paid AI scans. ADR 0005 records the
vendored skill source and this boundary.

`bun run pzz:update` refreshes the pzz dependency, skills and Wish kit but does
not run `pzz:init`; the init skill and README tell developers to run
`bun run pzz:init` afterward so new dependencies/scaffolds (Tear, Deepsec) are
applied.

## Logos

`pzz logo` renders `512 × 512` SVGs with text converted to paths. The fonts are
static OTFs from Allo and Geist Pixel plus the OpenMono Bold subset (SIL OFL
1.1); keep their licence files in `assets/fonts/`. The generator checks WCAG
contrast for every palette and never overwrites a file unless `--force` is
passed. `pzz init --logo` uses the same generator and writes `favicon.svg` and
`logo.svg` into `public/` when they do not exist.

## Publishing

The package is published as `@bc1pzzfnxl/pzz` on npm. Bump `version` in `package.json`, run
the checks, then:

```bash
bun publish
```

`files` controls what ships: `bin`, `scripts`, `assets`, `skills`, `README.md`
and `LICENSE`. `magicast` and `text-to-svg` are runtime dependencies, so target
projects do not declare them. Never commit an npm token.

## Agent skills

The Matt Pocock engineering skills (`to-spec`, `to-tickets`, `triage`,
`domain-modeling`) read their per-repo config from `docs/agents/`. The
`## Agent skills` block in `AGENTS.md` is only the pointer; edit the files under
`docs/agents/` directly when the tracker, labels or domain layout changes.
