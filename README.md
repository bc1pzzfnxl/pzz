# pzz

`pzz` is a small Bun CLI and a one-command toolbox for a project: **portless**
for stable local URLs, **lat.md** for a codebase knowledge graph, **env.style**
for environment-tinted favicons, **Wish** for measured, proof-locked agent
goals, **Tear** for property and model-based tests, **TLA-ts** for formal model
checking, **pzz-audit** for an end-to-end Tear-then-TLA verification workflow,
**Glyph kit** for product-design figures as text, **Vite+** (Oxlint, Oxfmt,
tsrs, vp pack) for the toolchain, project-local **skills** for the agent, and a
single managed `AGENTS.md` notice that routes agents to them.

`@bc1pzzfnxl/pzz` is a normal npm package. Install it as a project
devDependency, or run it directly with `bunx @bc1pzzfnxl/pzz`. No global binary,
no PATH entry, no second Git repo.

## One-command setup

From the target project (it needs an existing `package.json`):

```bash
bunx @bc1pzzfnxl/pzz init
```

That is the only setup command. `pzz init`:

- adds `@bc1pzzfnxl/pzz` to devDependencies when missing, and wires the
  `pzz:init` and `pzz:update` scripts. Existing custom `pzz:*` scripts are
  preserved; known pzz defaults and the legacy update script are migrated;
- adds exact devDependencies when missing: `portless@0.19.0`,
  `lat.md@0.13.14`, `env.style@1.0.1`, `@anomaly/tear@0.4.0`,
  `tla@0.0.24` and `vite-plus@1.12.0`. Existing versions are left alone and
  mismatches with the tested pins are noted;
- installs all ten project-local skills under `.agents/skills/pzz-*/`
  recursively, including `pzz-portless/references/portless.md`, the `pzz-tla`
  statechart helpers, the self-contained `pzz-glyph-kit` scripts, reference,
  examples and templates, `pzz-audit` and `pzz-vite-plus`; stale pzz-owned
  copies are refreshed;
- adds missing baseline `.gitignore` entries (`node_modules/`, `dist/`,
  `coverage/`, `*.tgz`, `.env`, `.env.*`, `!.env.example`, `.lat-build`,
  `lat.md/.cache/`) without duplicating or removing user entries;
- adds `dev:portless`, `dev:test` (`pzz dev-test`), `lat:init`, `lat:check` and
  missing Vite+ scripts (`check`, `lint`, `format`, `format:check`,
  `typecheck`). `dev:test` runs the full verification, portless dev server and
  smoke-test workflow; existing custom scripts are preserved;
- when no `vite.config.*` exists, writes a Vite+ tooling config with
  `lint.options.typeAware` and `typeCheck` plus ignores for generated/vendored
  files (`node_modules/**`, `dist/**`, `coverage/**`, `.agents/**`,
  `.wish/**`, `.lat-build/**`, `lat.md/.cache/**`, `.scratch/**`,
  `scripts/wish-*`, `AGENTS.md`, `.wish.json`). Existing Vite
  configs are never overwritten; a non-Vite+ config gets a warning to run
  `vp migrate`;
- wraps `next.config.*`, `vite.config.*` or `astro.config.*` for env.style with
  an AST patch (`magicast`) and prints the diff (including the generated
  Vite+ config for Vite apps). Detection also parses the config AST, so
  comments mentioning `envStyle()` do not count. On an unknown framework
  `env.style` is still added with a warning and no config is written;
- runs `lat init` non-interactively with defaults so `lat.md/` exists and
  `lat:check` passes. Re-run `bun run lat:init` later to add agent hooks and
  the `lat-md` skill interactively;
- writes or refreshes the single **managed pzz notice** in `AGENTS.md` between
  `<!-- pzz:begin v1 -->` and `<!-- pzz:end v1 -->`, preserving all user text
  outside the markers. The notice is a short router: concrete triggers, the
  skill file to load and the key command for every tool. `CLAUDE.md` is left
  untouched. When `AGENTS.md` does not exist, it is created. Malformed markers
  are reported and left untouched; clean pzz 0.14 generated files are migrated;
- installs the pinned Wish kit (`scripts/wish-*`,
  `.github/workflows/wish-lock.yml`, the `## Wish programming` section in
  `AGENTS.md`, `.wish/` in `.gitignore`, `.wish.json` with `"viz": true` and
  the local `commit-msg` hook when `sh` is available and no foreign hook blocks
  it);
- leaves `docs/agents/` to the `setup-matt-pocock-skills` skill;
- is idempotent and never commits.

The whole toolbox is always applied: there is no tool selection or opt-out
flag. pzz generates no harness-specific files; the universal contract is
`AGENTS.md` plus `.agents/skills/pzz-*/SKILL.md`.

Preview without writing:

```bash
bunx @bc1pzzfnxl/pzz init --dry-run
# or, once installed
bun run pzz:init --dry-run
```

Options:

```bash
bun run pzz:init --dry-run   # show the plan and config diff, write nothing
bun run pzz:init --help      # show usage
```

`pzz init` is always non-interactive. `pzz setup` remains as a deprecated
alias for `pzz init` so old scripts keep working.

Logo generation was removed in 0.16.0: `pzz init` deletes the former
pzz-owned `pzz:logo` script when it is a `pzz logo ...` command and removes a
former pzz-owned `.agents/skills/pzz-logo` skill. Existing image files under
`public/` are left untouched.

Deepsec was removed in 1.3.0: `pzz init` removes a former pzz-owned
`.agents/skills/pzz-deepsec` skill and no longer scaffolds `.deepsec/`. An
existing `.deepsec/` workspace is left untouched.

## Dev test workflow

`bun run dev:test` (installed as `pzz dev-test` when a `dev` script exists)
runs a project from verification through a live smoke test:

```bash
bun run dev:test
# or: bunx @bc1pzzfnxl/pzz dev-test /path/to/project
```

- It runs the existing package scripts in this order: `check`, `test`,
  `test:tear`, `tla:check`, `lat:check`, `build` (missing scripts are skipped).
- It reuses a running portless proxy, or starts an unprivileged proxy on port
  `1355` with plain HTTP (`--no-tls`) when no TTY/sudo is available.
- It launches the dev server through portless (`dev:portless` when present,
  otherwise `portless`), discovers the `.localhost` URL, waits for HTTP `200`
  with a non-empty body and checks `DEV_TEST_EXPECT` when set.
- Cleanup runs on success, failure and signals: it stops the dev process and
  only stops the proxy when the workflow started it. A reused proxy is left
  running.
- Environment overrides: `PORTLESS_PORT` (default `1355`), `PORTLESS_HTTPS=1`
  (HTTPS instead of plain HTTP), `DEV_TEST_TIMEOUT_MS` (default `30000`) and
  `DEV_TEST_EXPECT` (optional response marker).
- `pzz init` only adds `dev:test` when missing; an existing custom script is
  preserved.

## Update pzz

```bash
bun run pzz:update
```

The generated `pzz:update` script runs:
`bun add -d @bc1pzzfnxl/pzz@latest && bun run pzz:init`.
One command updates the dependency and re-applies the toolbox, so new
dependencies, scaffolds, skills and the managed AGENTS notice are refreshed
without a second manual init.

## Managed AGENTS.md notice

`AGENTS.md` contains one short managed block:

```md
<!-- pzz:begin v1 -->
## pzz toolbox (managed block)
...
| Triggers | Skill | Command / rule |
| --- | --- | --- |
...
<!-- pzz:end v1 -->
```

- Every tool and skill is always listed. The table defines concrete triggers
  for each skill, points to its detailed
  `.agents/skills/pzz-*/SKILL.md`, and gives the key command or rule.
- The block also carries the safety rules: read and update `lat.md/` sections,
  locked proof files under `bench/` and `tests/locked/` are read-only, Tear
  and TLA run sequentially in `pzz-audit`, and TLA-ts violations are reported
  before changing code.
- Routing precedence: match the task to a trigger and load that skill before
  acting; do not hand-roll what a skill covers. For measurable
  speed/size/reliability/quality goals, load `pzz-wish` and measure before
  changing code.
- User text outside the markers is never rewritten. Do not edit between the
  markers; run `bun run pzz:init` to refresh the block.
- `AGENTS.md` is the only agent file pzz manages. `CLAUDE.md` is not modified.

## Wish

`pzz init` installs a pinned copy of the
[Wish](https://wish.primitive8.cc) kit (v0.2.0, MIT, see
`docs/adr/0002-wish-skill.md`) at the repo root with no Wish-specific flag. The
skill lives in `.agents/skills/pzz-wish/SKILL.md`; the supporting files land in
`scripts/`: `wish-lock-check.sh`, `install-wish-lock-hooks.sh`, `wish-viz.mjs`
and `wish-viz-fonts.mjs`.

Invoke it with `/wish <goal>`, `$wish <goal>` or `wish: <goal>` (for example
`/wish make the test suite 10x faster`), or ask for a measurable
performance, reliability, deletion or quality goal. The agent measures the
baseline, writes a wish card and waits for Accept before changing code. Once
accepted, everything under `bench/` and `tests/locked/` is read-only for agents;
a human can allow a change with `wish-lock: approved` in the commit message or
PR, and `WISH_LOCKED_PATHS` overrides the protected paths.

- `.wish.json` is created with `{"viz": true}`; every finished wish keeps its
  run log under `.wish/<slug>/` and renders `.wish/<slug>/report.html` with
  `bun scripts/wish-viz.mjs <slug>`. An existing `viz` value is respected, and
  invalid JSON is reported and left alone.
- `.github/workflows/wish-lock.yml` enforces the lock on GitHub. The local
  `commit-msg` hook is installed through `sh scripts/install-wish-lock-hooks.sh`
  and never overwrites someone else's hook; if `sh` is unavailable or a
  foreign hook already exists, `pzz init` warns and continues (the script
  prints the line to add manually).
- Existing `bench/` or `tests/locked/` folders become protected on the next
  commit or PR; `pzz init` prints a note when they exist.
- Hook detection follows worktrees and `core.hooksPath` through Git, so a
  linked worktree does not reinstall the hook on every run.

## Audit workflow

`pzz-audit` (`.agents/skills/pzz-audit/SKILL.md`) is pzz's own orchestration
skill for an end-to-end verification audit. It does not replace the Tear and
TLA-ts skills: it runs them sequentially and reports one verdict.

- **Observe:** read the project context, confirm the scope, run the baseline
  checks and require a green tree before starting.
- **Tear:** load `pzz-tear`, run pass 1 (property or model test, planted-bug
  proof, replay, revert), and review the tree before continuing.
- **TLA:** load `pzz-tla`, model the concurrent or stateful behavior with
  finite bounds, run `npx tla <model> -noTE`, and report violations with
  numbered steps before changing code.
- **Review, loop, report:** check evidence and limits, optionally exchange a
  counterexample/regression test in one bounded cycle, then report commands,
  findings, changes and what was not covered.

Never run Tear and TLA in parallel, and keep a clean tree between phases.
Security scanning is out of scope.

## Tear

`pzz init` adds `@anomaly/tear@0.4.0` (MIT, from
[anomalyco/tear](https://github.com/anomalyco/tear)) as an exact devDependency
and installs the official skill as `.agents/skills/pzz-tear/SKILL.md` (see
`docs/adr/0006-tear-skill.md`). Tear is a deterministic simulation, model-based
and property-based testing toolkit: property tests run inside the project's
runner (Bun, Vitest, Jest, `node:test`), while model tests (`*.tear.ts`) drive
the real app or a system of processes, including concurrent rounds, shrinking
failures to a minimal case with exact replay tokens and `tear view`. `tear
test` needs Bun on `PATH`; the npm `tear` launcher needs Node 18+, so on a
Bun-only machine use `bunx --bun tear ...`.

Tear is not used for sequential CRUD or simple examples—keep normal unit tests
for those. Add `.tear-failures/` to `.gitignore` when Tear tests are added.

## TLA-ts

`pzz init` adds `tla@0.0.24` as an exact devDependency and installs the
official [TLA-ts](https://www.tla-ts.com/) skill as
`.agents/skills/pzz-tla/SKILL.md`, with the upstream `draw.ts`, `layout.ts` and
`statechart.ts` helpers (MIT plus additional terms; see `assets/tla/LICENSE`).
The upstream source is
[aidenybai/tla-ts](https://github.com/aidenybai/tla-ts) commit
`ab47137575b5b09e072f958f225ced60b7d86086`; the pzz deltas are recorded in
`docs/adr/0011-tla-skill.md`.

Invoke it when asking to formally verify TypeScript code, model-check an
invariant, find a race or deadlock, or check liveness. It reads the
implementation, models the relevant behavior with finite bounds, runs the
checker (`npx tla <file> -noTE`, resolving the local dependency), and reports
each violation with its numbered steps before changing code. The CLI requires
Node.js and does not run under Bun.

## Glyph kit

`pzz init` installs the official [Glyph kit](https://glyph-kit.traykov.cc/)
skill (v0.3.0, MIT, from
[alextraykov/glyph-kit](https://github.com/alextraykov/glyph-kit) commit
`8385085d61036f5175c7b9379a7410f8f670406a`) as
`.agents/skills/pzz-glyph-kit/`, with its bundled `scripts/`, `reference/`,
`examples/` and `templates/` (see `docs/adr/0013-glyph-kit-skill.md`). No npm
dependency is added: the bundled scripts have none, and the `glyph-kit`
package on npm is an unrelated project.

Ask for a diagram, text wireframe, chart, funnel, flow, roadmap, deck, report
or state machine. The agent writes a small JSON spec with sourced data and
renders it with `node .agents/skills/pzz-glyph-kit/scripts/glyph-kit.mjs render <spec.json> --to markdown`.
Markdown, text, HTML, SVG, MDX, decks and prototypes need only Node.js 18+;
PDF/PNG exports require a Chromium browser on the machine. Keep specs and
outputs in the project folder. Never invent numbers: a spec with numbers needs
a `source`, or an "Illustrative" source stamps `SAMPLE DATA` on every format.

## Vite+

`pzz init` adds `vite-plus@1.12.0` as an exact devDependency and installs
`pzz-vite-plus` as `.agents/skills/pzz-vite-plus/SKILL.md` (see
`docs/adr/0014-vite-plus-stack.md`). Vite+ bundles Vite/Rolldown, Vitest,
Oxlint, Oxfmt, tsrs and tsdown (`vp pack`) behind the `vp` CLI.

- When no `vite.config.*` exists, `pzz init` writes `vite.config.ts` with
  `lint`/`fmt` blocks, `typeAware`/`typeCheck`, and ignore patterns for pzz
  generated files (`.agents/**`, `.wish/**`, `scripts/wish-*`).
  For Vite apps, `env.style` is patched into that same config.
- Missing scripts are added: `check` (`vp check`), `lint` (`vp lint`),
  `format` (`vp fmt`), `format:check` (`vp fmt --check`) and `typecheck`
  (`vp check --no-fmt --no-lint`). Existing scripts are preserved.
- Existing Vite configs are not rewritten; run `vp migrate` or `vp migrate
  --full` for an existing project.
- `vp pack` builds libraries/CLIs with tsdown (`dts`, ESM/CJS, sourcemaps,
  minification, executables); it is documented in the skill and is not forced
  into app projects. New Vite+ web apps use `vp test` (Vitest 5); pzz keeps
  `bun test` in projects already using Bun unless the user asks to migrate.
- `pzz-vite-plus` is the routing skill for any request that creates or changes
  a web app, server project, scaffold, dev server, build, test setup/tests,
  lint/format/typecheck, package management or project tooling: it routes to
  Vite+ (`vp ...`) and documents `vp create`, `vp dev`, `vp build`,
  `vp preview`, `vp test`, `vp check`, `vp pack`, `vp run`, `vp env`,
  `vp hooks`, `vpx`, `vp dlx` and `vp migrate`.
- Dev servers stay integrated with portless: a Vite+ app keeps `vp dev` (or
  its framework command) in the package's `dev` script, and
  `bun run dev:portless` / `bun run dev:test` wrap that script through the
  local proxy so URLs stay on `.localhost`. `pzz-portless` owns the proxy,
  local URL and HTTP smoke workflow; `pzz-tear` and `pzz-tla` keep property,
  model-based and formal checks.
- Vite+ requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` for the project
  target; pzz itself still runs on Bun. `vp staged` is not installed
  automatically because pzz already installs the Wish `commit-msg` hook.

## Agent skills

`pzz init` installs all project-local skills in `.agents/skills/`, all
prefixed `pzz-`:

- `pzz-audit` is pzz's own thin audit workflow that runs `pzz-tear` and
  `pzz-tla` sequentially with review gates and one consolidated report; it
  contains no tool-specific commands of its own;
- `pzz-env-style` documents environment-tinted favicons and the Next/Vite/Astro
  config patches (manual from the official env.style README; no upstream skill
  or `llms.txt` exists);
- `pzz-glyph-kit` is the official Glyph kit skill (v0.3.0), vendored with its
  bundled scripts, reference, examples and templates; it draws figures from
  JSON specs and needs Node.js 18+, with no npm dependency added;
- `pzz-init` teaches an agent to add/install/update pzz end to end (preview,
  apply, verify) without asking you to type the commands;
- `pzz-lat` is the official lat.md authoring skill template, extended with pzz
  commands; it only triggers in projects with `lat.md/`. lat.md's own `lat-md`
  skill, when `lat init` installs it interactively, stays owned by lat tooling;
- `pzz-portless` is the official portless skill, split into a short
  `SKILL.md` (pzz workflow, non-interactive proxy startup, quick start,
  troubleshooting) plus the full upstream reference at `references/portless.md`;
  its triggers include starting a dev server and smoke-testing a local app, and
  it does not recommend a global npm install in a pzz project;
- `pzz-tear` is the official Tear skill (v0.4.0), extended with pzz
  Bun/dependency notes;
- `pzz-tla` is the official TLA-ts skill, extended with pzz notes, plus its
  `draw.ts`, `layout.ts` and `statechart.ts` helpers;
- `pzz-vite-plus` covers Vite+ (`vp create`, dev, build, test, check, pack,
  run, env, hooks, migration), Oxlint, Oxfmt, tsrs and Vitest (manual from the
  official Vite+ and Oxc docs); it triggers on creating/scaffolding web apps,
  servers, libraries or monorepos, dev servers, builds, tests, lint, format,
  typecheck, package management and tooling, and hands dev-server URLs/smoke
  to `pzz-portless`;
- `pzz-wish` is the vendored Wish workflow (see [Wish](#wish)); it uses a
  cross-platform temp directory for probes.

Skill descriptions are written to trigger on natural requests ("add pzz to
this project", "update pzz", "set up portless", "tinted favicon", "make this
10x faster", "end-to-end audit", "formally verify", etc.). The managed
`AGENTS.md` notice defines the triggers and points agents to the right skill,
so a normal session does not need the user to remember commands. The same
files work across harnesses: no OpenCode, Cursor or other tool-specific plugin
or mirror is generated.

The per-repo config for the Matt Pocock engineering skills lives in
`docs/agents/`: issue tracker, triage labels and domain docs. `pzz init` does
not create it; run the `setup-matt-pocock-skills` skill in the target repo.

### Toolbox skill sources

The audits and decisions are recorded in
`docs/adr/0004-toolbox-skill-sources.md`, `docs/adr/0005-deepsec-source.md`,
`docs/adr/0006-tear-skill.md`, `docs/adr/0007-agents-robustness.md`,
`docs/adr/0008-one-command-toolbox.md`,
`docs/adr/0009-managed-agents-notice.md`,
`docs/adr/0010-skill-routing-and-references.md`,
`docs/adr/0011-tla-skill.md`, `docs/adr/0012-universal-toolbox.md`,
`docs/adr/0013-glyph-kit-skill.md`, `docs/adr/0014-vite-plus-stack.md`,
`docs/adr/0015-dev-test-workflow.md`, `docs/adr/0016-audit-skill.md` and
`docs/adr/0017-remove-deepsec.md`.

| Tool | Official source | pzz skill |
| --- | --- | --- |
| Tear/TLA audit | this repository (orchestrates the two upstream skills) | `pzz-audit` (pzz-owned) |
| portless | [official skill](https://github.com/vercel-labs/portless/blob/v0.19.0/skills/portless/SKILL.md) and [llms.txt](https://portless.sh/llms.txt) | `pzz-portless` (vendored official, Apache-2.0) |
| lat.md | [official skill template](https://github.com/vercel-labs/lat.md/blob/v0.13.14/templates/skill/SKILL.md) and [docs](https://www.lat.md) (no `llms.txt`) | `pzz-lat` (vendored official, MIT) |
| env.style | [official README](https://github.com/QuadDepo/env.style/blob/v1.0.1/packages/env.style/README.md) (no official skill or `llms.txt`) | `pzz-env-style` (manual, MIT docs) |
| Tear | [official skill](https://github.com/anomalyco/tear/blob/v0.4.0/skills/tear/SKILL.md) (npm `@anomaly/tear@0.4.0`; no `llms.txt`) | `pzz-tear` (vendored official, MIT) |
| TLA-ts | [official skill](https://github.com/aidenybai/tla-ts/blob/ab47137575b5b09e072f958f225ced60b7d86086/skills/tla/SKILL.md) and [llms.txt](https://tla-ts.com/llms.txt) (npm `tla@0.0.24`) | `pzz-tla` (vendored official, MIT + terms) |
| Glyph kit | [official skill](https://github.com/alextraykov/glyph-kit/blob/8385085d61036f5175c7b9379a7410f8f670406a/skills/glyph-kit/SKILL.md) and [site](https://glyph-kit.traykov.cc/) (skill-only; no package dependency) | `pzz-glyph-kit` (vendored official, MIT) |
| Vite+ | [official docs](https://viteplus.dev/llms.txt) and [Oxc docs](https://oxc.rs/docs/guide/usage/linter/type-aware.html) (npm `vite-plus@1.12.0`) | `pzz-vite-plus` (manual from official docs) |
| Wish | [official skill](https://github.com/max-pantom/wish-kit/blob/v0.2.0/skills/wish/SKILL.md) and [llms.txt](https://wish.primitive8.cc/llms.txt) | `pzz-wish` (vendored official, MIT) |
| pzz init | this repository | `pzz-init` |

Load `pzz-init` and say "add pzz to this project", "install pzz" or "update
pzz"; the agent runs the right single command and reports what changed.

## Requirements

- **Bun** >= 1.4 (pzz runs on Bun; `bin/pzz.cjs` re-executes Bun).
- **Network** for installing pzz and the pinned tool dependencies from npm.
- **Node.js 22+ and `npx`** for the TLA-ts CLI; failures warn and do not fail
  `pzz init`.
- **Node.js 18+** for Glyph kit's bundled scripts; **Chromium** for its PDF/PNG
  exports. No dependency is installed.
- **Node.js `^22.18.0 || ^24.11.0 || >=26.0.0`** for Vite+ in target projects
  (the local `vp` CLI); pzz itself still requires only Bun.
- **`sh`** (Git Bash/WSL on Windows) for the local Wish lock hook; failures
  warn and the GitHub workflow still enforces the lock.

## Development

```bash
bun install
bun run lint        # Oxlint + Oxfmt check
bun run format      # Oxfmt
bun run typecheck   # tsrs --noEmit
bun test            # unit tests
PZZ_E2E=1 bun test tests/e2e.test.ts   # network e2e, run after a publish
bun scripts/cli.ts init /path/to/project --dry-run
bun scripts/cli.ts dev-test /path/to/project
bun scripts/cli.ts update /path/to/project --dry-run
```

## Publish

```bash
bun run lint && bun run typecheck && bun test
bun publish
```

`prepublishOnly` runs the checks again. The package is published as
`@bc1pzzfnxl/pzz`; the `pzz` bin is `bin/pzz.cjs`, which re-executes Bun so
`bunx @bc1pzzfnxl/pzz` works.

## Layout

| Path | Purpose |
| --- | --- |
| `bin/pzz.cjs` | npm bin entrypoint; re-executes Bun with `scripts/cli.ts`. |
| `scripts/cli.ts` | CLI entrypoint; routes `init`, `dev-test`, `setup` (deprecated alias), `update`, `help` and `--version`. |
| `scripts/init.ts` | Single-command executor: dependencies, scripts, skills, config patch, lat, Wish kit and AGENTS notice. |
| `scripts/update.ts` | `pzz update`: installs latest pzz and re-runs the project's `pzz:init`. |
| `scripts/lib/init-plan.ts` | Unified framework/target detection and init plan. |
| `scripts/lib/scripts.ts` | `pzz:*` script defaults, legacy migration and custom-script preservation. |
| `scripts/lib/skills.ts` | Recursive skill installation and freshness checks. |
| `scripts/lib/agents-notice.ts` | Managed single-AGENTS.md router, upsert and legacy migration. |
| `scripts/lib/dev-workflow.ts` | Pure helpers for `pzz dev-test`: verification step plan, portless URL/proxy parsing and cleanup ownership state. |
| `scripts/dev-test.ts` | `pzz dev-test` runner: verification pipeline, portless dev server, HTTP smoke test and cleanup. |
| `scripts/lib/versions.ts` | Pinned tool versions and the pzz package version reader. |
| `scripts/lib/wish.ts` | Vendored Wish kit detection, file/AGENTS/.wish.json writes, hook detection and install. |
| `scripts/lib/env-style.ts` | magicast patches and AST detection for Next/Vite/Astro configs. |
| `scripts/lib/vite-plus.ts` | Vite+ config template, generated-config marker and detection. |
| `skills/pzz-audit/SKILL.md` | End-to-end Tear-then-TLA audit workflow skill (thin orchestrator over `pzz-tear` and `pzz-tla`). |
| `skills/pzz-env-style/SKILL.md` | Manual env.style skill based on the official README (no upstream skill or `llms.txt`). |
| `skills/pzz-init/SKILL.md` | Agent workflow for the one-command init/update flow. |
| `skills/pzz-lat/SKILL.md` | Official lat.md skill template (v0.13.14), extended with pzz integration notes. |
| `skills/pzz-portless/SKILL.md` | Short pzz portless guide; full upstream reference in `skills/pzz-portless/references/portless.md`. |
| `skills/pzz-tear/SKILL.md` | Official Tear skill (v0.4.0), extended with pzz Bun/dependency notes. |
| `skills/pzz-glyph-kit/` | Official Glyph kit skill (v0.3.0) with bundled scripts, reference, examples, templates and MIT licence. |
| `skills/pzz-tla/` | Official TLA-ts skill (v0.0.24) plus `draw.ts`, `layout.ts` and `statechart.ts` helpers. |
| `skills/pzz-vite-plus/SKILL.md` | Manual Vite+ workflow skill (create, dev/build/test/check/pack/run/env/hooks/migrate, Oxc/tsrs) from the official docs, with portless dev-server handoff. |
| `skills/pzz-wish/SKILL.md` | Vendored Wish skill (pinned upstream, `pzz-wish` deltas). |
| `assets/tear/LICENSE` | MIT licence for the vendored Tear skill. |
| `assets/tla/LICENSE` | Upstream licence for the vendored TLA-ts skill and helpers (MIT plus additional terms). |
| `assets/glyph-kit/LICENSE` | MIT licence for the vendored Glyph kit skill. |
| `assets/wish/` | Vendored Wish scripts, viz report, workflow, AGENTS snippet and MIT licence. |
| `assets/portless/LICENSE` | Apache-2.0 licence for the vendored portless skill. |
| `assets/lat/LICENSE` | MIT licence for the vendored lat.md skill template. |
| `tests/` | Unit tests for init, CLI, scripts, skills, AGENTS notice, env.style, dev-workflow, Wish, audit, Tear and the optional network e2e. |
| `docs/agents/` | Per-repo config for the Matt Pocock engineering skills. |
| `docs/adr/` | Architecture decisions. |
| `AGENTS.md` | Global guidance, plus pzz-specific rules at the bottom. |
| `CONTRIBUTING.md` | Commands, layout and conventions for this repo. |
