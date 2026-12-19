# pzz

`pzz` is a small Bun CLI and a one-command toolbox for a project: **portless**
for stable local URLs, **lat.md** for a codebase knowledge graph, **env.style**
for environment-tinted favicons, **Wish** for measured, proof-locked agent
goals, **deepsec** for AI security scans, **Tear** for property and
model-based tests, **TLA-ts** for formal model checking of TypeScript
behavior, project-local **skills** for the agent, and a managed `AGENTS.md`
notice that ties them together.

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
  `lat.md@0.13.14`, `env.style@1.0.1` and `@anomaly/tear@0.4.0`. Existing
  versions are left alone and mismatches with the tested pins are noted;
- installs the eight project-local skills under `.agents/skills/pzz-*/`
  recursively, including `pzz-portless/references/portless.md` and the
  `pzz-tla` statechart helpers; stale pzz-owned copies are refreshed;
- adds `dev:portless`, `lat:init` and `lat:check` scripts;
- wraps `next.config.*`, `vite.config.*` or `astro.config.*` for env.style with
  an AST patch (`magicast`) and prints the diff. Detection also parses the
  config AST, so comments mentioning `envStyle()` do not count. On an unknown
  framework `env.style` is still added with a warning and no config is written;
- runs `lat init` non-interactively with defaults so `lat.md/` exists and
  `lat:check` passes. Re-run `bun run lat:init` later to add agent hooks and
  the `lat-md` skill interactively;
- writes `.opencode/plugins/lat.ts`, an OpenCode 2 plugin that exposes
  `lat_search`, `lat_section`, `lat_locate`, `lat_check`, `lat_expand` and
  `lat_refs`, replacing the OpenCode 1 file `lat init` generates. The plugin
  resolves a hoisted workspace `lat.md` and does not block the event loop with
  synchronous checks;
- writes or refreshes the **managed pzz notice** in `AGENTS.md` and/or
  `CLAUDE.md` between `<!-- pzz:begin v1 -->` and `<!-- pzz:end v1 -->`,
  preserving all user text outside the markers. The notice is a short
  IKEA-style map: active tools, matching skills, commands and safety rules.
  When neither file exists, `AGENTS.md` is created. Malformed markers are
  reported and left untouched; clean pzz 0.14 generated files are migrated;
- installs the pinned Wish kit at the repo root (`scripts/wish-*`,
  `.github/workflows/wish-lock.yml`, `.wish/` in `.gitignore`, `.wish.json`
  with `"viz": true`, the `## Wish programming` section and the local
  `commit-msg` hook when `sh` is available and no foreign hook blocks it);
- scaffolds `.deepsec/` with the official pinned
  `npx -y deepsec@2.3.16 init --scaffold-only` when
  `.deepsec/deepsec.config.ts` is missing (no `.deepsec` dependency install,
  login or AI scan; failures warn and continue);
- skips repo-level tools in a workspace subdirectory (see Monorepos);
- leaves `docs/agents/` to the `setup-matt-pocock-skills` skill;
- is idempotent and never commits.

Preview without writing:

```bash
bunx @bc1pzzfnxl/pzz init --dry-run
# or, once installed
bun run pzz:init --dry-run
```

Options:

```bash
bun run pzz:init --dry-run          # show the plan and config diff, write nothing
bun run pzz:init --no-portless      # skip portless
bun run pzz:init --no-lat           # skip lat.md, its scripts and OpenCode plugin
bun run pzz:init --no-opencode      # skip .opencode/plugins/lat.ts
bun run pzz:init --no-env-style     # skip env.style
bun run pzz:init --no-write-config  # add env.style but do not edit the config
bun run pzz:init --no-agents        # do not touch AGENTS.md/CLAUDE.md or Wish section
```

`pzz init` is always non-interactive. `--yes`/`-y` from 0.14 is still
accepted as a no-op for compatibility. The `@anomaly/tear@0.4.0`
devDependency, the Deepsec scaffold and the Wish kit have no opt-out flag.
To persist opt-outs, edit the project's `pzz:init` script (for example
`"pzz:init": "pzz init --no-lat"`): pzz never overwrites a custom script, and
`pzz:update` runs that script.

`pzz setup` remains as a deprecated alias for `pzz init` so old scripts keep
working.

Logo generation was removed in 0.16.0: `pzz init` deletes the former
pzz-owned `pzz:logo` script when it is a `pzz logo ...` command and removes a
former pzz-owned `.agents/skills/pzz-logo` skill. Existing image files under
`public/` are left untouched.

## Update pzz

```bash
bun run pzz:update
```

The generated `pzz:update` script runs:
`bun add -d @bc1pzzfnxl/pzz@latest && bun run pzz:init`.
One command updates the dependency and re-applies the toolbox, so new
dependencies, scaffolds, skills and the managed AGENTS notice are refreshed
without a second manual init. A custom `pzz:init` script is respected.
`pzz update [dir]` is the same flow from the CLI (`--dry-run` previews it).

## Managed AGENTS.md notice

`AGENTS.md` (or `CLAUDE.md`, or both when both exist) contains a short managed
block:

```md
<!-- pzz:begin v1 -->
## pzz toolbox (managed block)
...
| Task | Skill | Command / rule |
| --- | --- | --- |
...
<!-- pzz:end v1 -->
```

- The block only lists tools active for the current target/workspace and the
  matching `pzz-*` skill to load. It tells agents to use the skills, how to
  run init/update, and the safety rules (locked proof files, user-initiated
  deepsec scans, checks before finishing).
- User text outside the markers is never rewritten. Updating options or
  toggling a tool refreshes the block in place.
- In a workspace subdirectory the block omits Wish and Deepsec and points to
  the repository root instead.
- Do not edit between the markers; run `bun run pzz:init` to refresh it.

## Monorepos

Run at the target workspace for app-local tooling:

```bash
bun run pzz:init apps/site --dry-run
bun run pzz:init apps/site
```

In a workspace subdirectory (inside a parent Git repository):

- Wish and Deepsec are skipped, and the `pzz-wish` / `pzz-deepsec` skills are
  not installed locally (unmodified copies left by 0.14 are removed; modified
  copies trigger a warning);
- the local `AGENTS.md` notice only lists local tools and points to the root;
- `lat.md` resolution follows hoisted `node_modules`, so a Bun workspace where
  `lat.md` lives at the repo root still gets its plugin enabled;
- run `pzz init` at the repo root to install Wish and scaffold Deepsec.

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
- In a workspace subdirectory (inside a parent Git repo), Wish is skipped: run
  `pzz init` at the repo root to install it.
- Hook detection follows worktrees and `core.hooksPath` through Git, so a
  linked worktree does not reinstall the hook on every run.

## Deepsec

`pzz init` at the repository root scaffolds `.deepsec/` with the official
pinned `npx -y deepsec@2.3.16 init --scaffold-only` when
`.deepsec/deepsec.config.ts` is missing. The scaffold writes deepsec's config,
package metadata, `.gitignore` and first-project `INFO.md`/`SETUP.md`; it does
**not** install `.deepsec` dependencies, log in or run any AI scan. If `npx`
is unavailable or the scaffold fails, `pzz init` warns and continues; deepsec
needs Node.js 22+ and `npx` even though pzz itself runs on Bun. Deepsec is
skipped inside a workspace subdirectory; run `pzz init` at the repo root to
scaffold it.

At the root, `pzz init` also installs the vendored official skill as
`.agents/skills/pzz-deepsec/SKILL.md` (see `docs/adr/0005-deepsec-source.md`).
Invoke it with `/deepsec` or ask to scan the repo, a branch or uncommitted
changes. It asks the scope first, then guides onboarding with
`npx deepsec init --plan --output json` and paid AI processing. Deepsec keeps
its own pnpm/npm workspace under `.deepsec/` and requires Node.js 22+; pzz never
runs paid `process`/`revalidate` scans automatically. Do not add `.deepsec/` to
the root `.gitignore`: deepsec owns its `.deepsec/.gitignore`, and config,
`INFO.md`, `SETUP.md` and `generated-matchers.ts` are meant to be committed.

## Tear

`pzz init` adds `@anomaly/tear@0.4.0` (MIT, from
[anomalyco/tear](https://github.com/anomalyco/tear)) as an exact devDependency
when missing and installs the official skill as
`.agents/skills/pzz-tear/SKILL.md` (see `docs/adr/0006-tear-skill.md`). Tear is
a deterministic simulation, model-based and property-based testing toolkit:
property tests run inside the project's runner (Bun, Vitest, Jest, `node:test`),
while model tests (`*.tear.ts`) drive the real app or a system of processes,
including concurrent rounds, shrinking failures to a minimal case with exact
replay tokens and `tear view`. `tear test` needs Bun on `PATH`; the npm `tear`
launcher needs Node 18+, so on a Bun-only machine use `bunx --bun tear ...`.

If a project has not run `pzz init` yet, run `bun run pzz:init` or
`bun add -d -E @anomaly/tear@0.4.0` before writing tests. The skill only writes
a test when asked or when the risk calls for it, follows a small pass 1 with a
planted bug and replay, and stops to report before going deeper. Tear is not
used for sequential CRUD or simple examples—keep normal unit tests for those.
Add `.tear-failures/` to `.gitignore` when Tear tests are added.

## TLA-ts

`pzz init` installs the vendored official [TLA-ts](https://www.tla-ts.com/)
skill as `.agents/skills/pzz-tla/SKILL.md`, with the upstream `draw.ts`,
`layout.ts` and `statechart.ts` statechart helpers (MIT plus additional terms;
see `assets/tla/LICENSE`). The pin and the pzz deltas are recorded in
`docs/adr/0011-tla-skill.md` (upstream commit
`ac89c50789c96eb3b7f2fb815b4ec56ef3789bf4`, npm `tla@0.0.22`).

- `tla` is **not** added as a project dependency by default. The skill uses an
  existing project dependency when present, otherwise
  `npx --yes tla <file.ts> -noGenerateSpecTE` (Node.js is required; the CLI
  does not run under Bun). The skill works at the repo root and in workspace
  subdirectories.
- Invoke it by asking to formally verify TypeScript code, model-check an
  invariant, find a race or deadlock, or check liveness. It reads the
  implementation, models the relevant behavior with finite bounds, runs the
  checker, and reports each violation with its numbered steps before changing
  code.
- `tla@0.0.22` crashes before reading files on Windows due to path-resolution
  loops and a POSIX-only resolver URL. The fix is on branch `fix-windows-paths`
  of the [bc1pzzfnxl/tla-ts fork](https://github.com/bc1pzzfnxl/tla-ts/pull/1)
  (`a81565381`); the upstream PR is blocked because `aidenybai/tla-ts` accepts
  collaborators only. Until an npm release includes the fix, use WSL/Linux or
  the patched fork branch; do not treat that tool crash as a project violation.
- The license adds restrictions on use for AI training/evaluation and on paid
  hosted/SaaS offerings; the unmodified license text ships in
  `assets/tla/LICENSE`.

## Agent skills

`pzz init` installs project-local skills in `.agents/skills/`, all prefixed
`pzz-` at the root and only the local-tool skills in a subdir:

- `pzz-deepsec` is the official deepsec skill, vendored from Vercel Labs and
  extended with pzz scaffold notes; it asks scope and cost before any paid scan
  and is repo-level;
- `pzz-env-style` documents environment-tinted favicons and the Next/Vite/Astro
  config patches (manual from the official env.style README; no upstream skill
  or `llms.txt` exists);
- `pzz-init` teaches an agent to add/install/update pzz end to end (preview,
  apply, verify) without asking you to type the commands;
- `pzz-lat` is the official lat.md authoring skill template, extended with pzz
  commands and OpenCode plugin notes; it only triggers in projects with
  `lat.md/`. lat.md's own `lat-md` skill, when `lat init` installs it
  interactively, stays owned by lat tooling;
- `pzz-portless` is the official portless skill, split into a short
  `SKILL.md` (pzz workflow, quick start, troubleshooting) plus the full upstream
  reference at `references/portless.md`; it does not recommend a global npm
  install in a pzz project;
- `pzz-tear` is the official Tear skill (v0.4.0), extended with pzz
  Bun/dependency notes;
- `pzz-tla` is the official TLA-ts skill, extended with pzz notes, plus its
  `draw.ts`, `layout.ts` and `statechart.ts` helpers;
- `pzz-wish` is the vendored Wish workflow (see [Wish](#wish)); it is
  repo-level and uses a cross-platform temp directory for probes.

Skill descriptions are written to trigger on natural requests ("add pzz to
this project", "update pzz", "set up portless", "tinted favicon", "make this
10x faster", "security audit", etc.). The managed `AGENTS.md` notice points
agents to the right skill, so a normal session does not need the user to
remember commands.

The per-repo config for the Matt Pocock engineering skills lives in
`docs/agents/`: issue tracker, triage labels and domain docs. `pzz init` does
not create it; run the `setup-matt-pocock-skills` skill in the target repo.

### Toolbox skill sources

The audits and decisions are recorded in
`docs/adr/0004-toolbox-skill-sources.md`, `docs/adr/0005-deepsec-source.md`,
`docs/adr/0006-tear-skill.md`, `docs/adr/0007-agents-robustness.md`,
`docs/adr/0008-one-command-toolbox.md`,
`docs/adr/0009-managed-agents-notice.md`,
`docs/adr/0010-skill-routing-and-references.md` and
`docs/adr/0011-tla-skill.md`.

| Tool | Official source | pzz skill |
| --- | --- | --- |
| deepsec | [official skill](https://github.com/vercel-labs/deepsec/blob/631c499e3a5ee0c520d4f68a7f9fe40f66d9b75d/SKILL.md) (npm `2.3.16`; no `llms.txt`) | `pzz-deepsec` (vendored official, Apache-2.0) |
| portless | [official skill](https://github.com/vercel-labs/portless/blob/v0.19.0/skills/portless/SKILL.md) and [llms.txt](https://portless.sh/llms.txt) | `pzz-portless` (vendored official, Apache-2.0) |
| lat.md | [official skill template](https://github.com/vercel-labs/lat.md/blob/v0.13.14/templates/skill/SKILL.md) and [docs](https://www.lat.md) (no `llms.txt`) | `pzz-lat` (vendored official, MIT) |
| env.style | [official README](https://github.com/QuadDepo/env.style/blob/v1.0.1/packages/env.style/README.md) (no official skill or `llms.txt`) | `pzz-env-style` (manual, MIT docs) |
| Tear | [official skill](https://github.com/anomalyco/tear/blob/v0.4.0/skills/tear/SKILL.md) (npm `@anomaly/tear@0.4.0`; no `llms.txt`) | `pzz-tear` (vendored official, MIT) |
| TLA-ts | [official skill](https://github.com/aidenybai/tla-ts/blob/ac89c50789c96eb3b7f2fb815b4ec56ef3789bf4/skills/tla/SKILL.md) and [llms.txt](https://tla-ts.com/llms.txt) (npm `tla@0.0.22`) | `pzz-tla` (vendored official, MIT + terms) |
| Wish | [official skill](https://github.com/max-pantom/wish-kit/blob/v0.2.0/skills/wish/SKILL.md) and [llms.txt](https://wish.primitive8.cc/llms.txt) | `pzz-wish` (vendored official, MIT) |
| pzz init | this repository | `pzz-init` |

Load `pzz-init` and say "add pzz to this project", "install pzz" or "update
pzz"; the agent runs the right single command and reports what changed.

## Requirements

- **Bun** >= 1.4 (pzz runs on Bun; `bin/pzz.cjs` re-executes Bun).
- **Network** for installing pzz and the pinned tool dependencies from npm.
- **Node.js 22+ and `npx`** for the Deepsec scaffold (and `.deepsec/` work);
  failures warn and do not fail `pzz init`.
- **Node.js** (not Bun) when using the `tla` CLI for TLA-ts verification; it is
  optional and not installed by pzz.
- **`sh`** (Git Bash/WSL on Windows) for the local Wish lock hook; failures
  warn and the GitHub workflow still enforces the lock.

## Development

```bash
bun install
bun run lint        # Biome
bun run typecheck   # tsc --noEmit
bun test            # unit tests
PZZ_E2E=1 bun test tests/e2e.test.ts   # network e2e, run after a publish
bun scripts/cli.ts init /path/to/project --dry-run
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
| `scripts/cli.ts` | CLI entrypoint; routes `init`, `setup` (deprecated alias), `update`, `help` and `--version`. |
| `scripts/init.ts` | Single-command executor: dependencies, scripts, skills, config patch, lat, Wish kit, Deepsec scaffold and AGENTS notice. |
| `scripts/update.ts` | `pzz update`: installs latest pzz and re-runs the project's `pzz:init`. |
| `scripts/lib/init-plan.ts` | Unified framework/target detection and init plan. |
| `scripts/lib/scripts.ts` | `pzz:*` script defaults, legacy migration and custom-script preservation. |
| `scripts/lib/skills.ts` | Recursive skill installation, freshness and workspace skill selection. |
| `scripts/lib/agents-notice.ts` | Managed AGENTS.md notice rendering, upsert and legacy migration. |
| `scripts/lib/versions.ts` | Pinned tool versions and the pzz package version reader. |
| `scripts/lib/wish.ts` | Vendored Wish kit detection, file/AGENTS/.wish.json writes, hook detection and install. |
| `scripts/lib/deepsec.ts` | Deepsec scaffold detection and pinned `deepsec@2.3.16 init --scaffold-only` runner. |
| `scripts/lib/env-style.ts` | magicast patches and AST detection for Next/Vite/Astro configs. |
| `scripts/lib/lat-plugin.ts` | Source of the OpenCode 2 plugin that exposes lat.md tools. |
| `skills/pzz-deepsec/SKILL.md` | Official deepsec skill (commit `631c499`, npm `2.3.16`), extended with pzz scaffold notes. |
| `skills/pzz-env-style/SKILL.md` | Manual env.style skill based on the official README (no upstream skill or `llms.txt`). |
| `skills/pzz-init/SKILL.md` | Agent workflow for the one-command init/update flow. |
| `skills/pzz-lat/SKILL.md` | Official lat.md skill template (v0.13.14), extended with pzz integration notes. |
| `skills/pzz-portless/SKILL.md` | Short pzz portless guide; full upstream reference in `skills/pzz-portless/references/portless.md`. |
| `skills/pzz-tear/SKILL.md` | Official Tear skill (v0.4.0), extended with pzz Bun/dependency notes. |
| `skills/pzz-tla/` | Official TLA-ts skill plus `draw.ts`, `layout.ts` and `statechart.ts` statechart helpers. |
| `skills/pzz-wish/SKILL.md` | Vendored Wish skill (pinned upstream, `pzz-wish` deltas). |
| `assets/tear/LICENSE` | MIT licence for the vendored Tear skill. |
| `assets/wish/` | Vendored Wish scripts, viz report, workflow, AGENTS snippet and MIT licence. |
| `assets/deepsec/LICENSE`, `assets/deepsec/NOTICE` | Apache-2.0 licence and NOTICE for the vendored deepsec skill. |
| `assets/portless/LICENSE` | Apache-2.0 licence for the vendored portless skill. |
| `assets/lat/LICENSE` | MIT licence for the vendored lat.md skill template. |
| `assets/tla/LICENSE` | Upstream licence for the vendored TLA-ts skill and helpers (MIT plus additional terms). |
| `tests/` | Unit tests for init, CLI, scripts, skills, AGENTS notice, env.style, Wish, Deepsec, Tear and the optional network e2e. |
| `docs/agents/` | Per-repo config for the Matt Pocock engineering skills. |
| `docs/adr/` | Architecture decisions. |
| `AGENTS.md` | Global guidance, plus pzz-specific rules at the bottom. |
| `CONTRIBUTING.md` | Commands, layout and conventions for this repo. |
