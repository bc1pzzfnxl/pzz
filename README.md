# pzz

<p>
  <img src="./assets/logos/pzz.svg" width="96" height="96" alt="pzz logo">
</p>

`pzz` is a small Bun CLI that initializes the per-repo tooling I use:
**portless** for stable local URLs, **lat.md** for a codebase knowledge graph,
**env.style** for environment-tinted favicons, **Wish** for measured,
proof-locked agent goals, **deepsec** for AI security scans, **Tear** for
property and model-based tests, and square project **logos** (the badge by
default).

`@bc1pzzfnxl/pzz` is a normal npm package. Install it as a project
devDependency, or run it directly with `bunx @bc1pzzfnxl/pzz`. No global binary,
no PATH entry, no second Git repo.

## Add pzz to a project

From the target project:

```bash
bunx @bc1pzzfnxl/pzz setup
```

`pzz setup`:

- adds `pzz` to the project's devDependencies;
- adds the `pzz:init`, `pzz:logo` and `pzz:update` scripts;
- installs `.agents/skills/pzz-deepsec/SKILL.md`,
  `.agents/skills/pzz-env-style/SKILL.md`,
  `.agents/skills/pzz-init/SKILL.md`, `.agents/skills/pzz-lat/SKILL.md`,
  `.agents/skills/pzz-logo/SKILL.md`, `.agents/skills/pzz-portless/SKILL.md`,
  `.agents/skills/pzz-tear/SKILL.md` and `.agents/skills/pzz-wish/SKILL.md` so
  agents can run the init, configure env.style and portless, maintain the
  lat.md knowledge graph, generate logos, run Wish goals, use deepsec and write
  Tear tests without external instructions, and refreshes them when their
  content differs from the package;
- installs or refreshes the Wish kit at the repo root (`scripts/wish-*`,
  `.github/workflows/wish-lock.yml`, `.wish.json`, `.wish/` in `.gitignore`,
  the `## Wish programming` section in `AGENTS.md` and the local `commit-msg`
  hook when the target is a Git repository);
- removes the legacy `.agents/skills/wish` folder from pzz 0.9.0 when it is
  still the pzz-owned copy.

Use `bunx @bc1pzzfnxl/pzz setup --dry-run` to preview. The command is idempotent
and needs an existing `package.json`; it never commits and skips Wish inside a
parent Git repository.

## Use it

From the target project:

```bash
bun run pzz:init --logo
```

`pzz:init`:

- requires a `package.json`;
- adds `portless`, `lat.md` and `@anomaly/tear@0.4.0` as exact devDependencies,
  plus `env.style` (also added with a warning when the framework is unknown);
- adds `dev:portless`, `lat:init` and `lat:check` scripts;
- wraps `next.config.*`, `vite.config.*` or `astro.config.*` for env.style with
  an AST patch (`magicast`) and prints the diff;
- with `--yes`, runs `lat init` with defaults so `lat.md/` exists and
  `lat:check` passes;
- writes `.opencode/plugins/lat.ts`, an OpenCode 2 plugin that exposes
  `lat_search`, `lat_section`, `lat_locate`, `lat_check`, `lat_expand` and
  `lat_refs`, replacing the OpenCode 1 file `lat init` generates;
- with `--logo`, writes `public/favicon.svg` and `public/logo.svg` when they
  do not exist;
- writes `AGENTS.md` when none exists, with guidance only for the enabled tools
  and current workspace (Wish and Deepsec are omitted in a workspace
  subdirectory);
- installs the vendored Wish kit: `.agents/skills/pzz-wish/SKILL.md`,
  `scripts/wish-{lock-check,install-wish-lock-hooks}.sh`,
  `scripts/wish-viz{,-fonts}.mjs`, `.github/workflows/wish-lock.yml`, `.wish/`
  in `.gitignore`, `.wish.json` with `"viz": true`, the `## Wish programming`
  section in `AGENTS.md` and the local `commit-msg` hook when `sh` is available;
- skips Wish when the target directory is inside a parent Git repository (run
  `pzz:init` at the repo root);
- scaffolds `.deepsec/` with the official pinned `npx -y deepsec@2.3.16 init
  --scaffold-only` when `.deepsec/deepsec.config.ts` is missing (no dependency
  install, login or AI scan; `npx` failure is only a warning); skips Deepsec in
  a workspace subdirectory;
- leaves `docs/agents/` to the `setup-matt-pocock-skills` skill;
- never commits.

Options:

```bash
bun run pzz:init --dry-run          # show the plan and config diff, write nothing
bun run pzz:init --yes              # non-interactive; create lat.md with defaults
bun run pzz:init --no-portless      # skip portless
bun run pzz:init --no-lat           # skip lat.md and its OpenCode plugin
bun run pzz:init --no-opencode      # skip .opencode/plugins/lat.ts
bun run pzz:init --no-env-style     # skip env.style
bun run pzz:init --no-write-config  # add env.style but do not edit the config
bun run pzz:init --no-agents        # do not write AGENTS.md or its Wish section
bun run pzz:init --logo             # generate logos in public/ when none exist
```

If `package.json` is missing, `pzz:init` stops and asks you to scaffold the app
first. env.style is patched automatically on Next, Vite and Astro. `--yes` runs
`lat init` with defaults; re-run `bun run lat:init` interactively to add agent
hooks and skills. The `@anomaly/tear@0.4.0` devDependency, the Deepsec scaffold
and the Wish kit have no opt-out flag.

OpenCode 2 only loads V2 plugins (`@opencode/plugin` and `Plugin.define`), while
`lat init` still writes the V1 shape (`@opencode-ai/plugin`), which fails with
`Cannot find package '@opencode-ai/plugin'`. `pzz:init` writes its own portable
plugin instead: it resolves `bun` and the lat.md CLI at load time, so the file
holds no machine-specific path and can be committed.

## Update pzz

```bash
bun run pzz:update
```

This runs `bun add -d @bc1pzzfnxl/pzz@latest` and then `pzz setup`, so a minor
or major release reaches projects whose `devDependencies` still pins an older
caret range. The new version is recorded in `bun.lock`; the package-owned
`pzz-*` skills, the Wish kit and its generated files are refreshed in the same
step.

`pzz:update` intentionally does not run `pzz init` (it can patch app configs
and may need prompts). After updating, run `bun run pzz:init` (or preview with
`--dry-run`) to apply new dependencies and scaffolds such as `@anomaly/tear` or
`.deepsec/`.

## Logos

`pzz:logo` generates a square project logo: the double-Z badge by default
(the `pzz` mark plus the project name), or a typographic variant with
`--style`.

```bash
bun run pzz:logo "pzz cms"                  # badge in public/
bun run pzz:logo "pzz cms" --style pixel    # one style
bun run pzz:logo "pzz cms" --palette ember  # one palette
bun run pzz:logo "pzz cms" --all-palettes   # every palette
bun run pzz:logo "pzz cms" --mark-only      # mark only, without the project name
bun run pzz:logo "pzz cms" --out public     # output directory
```

By default the logo is the double-Z badge: cobalt tile, mark at scale 0.72,
and the full name (`PZZ` or `PZZ-<project>`) in OpenMono Bold underneath. Long
names wrap onto two lines under the mark; short names stay on one line.
Two typographic styles remain available with `--style`:

- `soft` uses **Allo Bold** for `pzz` and Allo Medium for the project name;
- `pixel` uses **Geist Pixel Square**.

Palettes: `ink`, `paper`, `cobalt`, `forest`, `plum`, `ember`, `slate`, `mono`,
`tile`. The badge style recolors its tile per project with `--palette`
(`tile` by default, then `cobalt`, `ink`, `forest`, `plum`, `ember`, `slate`),
the mark and name in the palette tints; `paper` and `mono` are rejected for
the badge.
The generator checks WCAG contrast: 3:1 for the mark and 4.5:1 for the project
name.

`pzz:init --logo` writes the badge identity into `public/`:
`favicon.svg` (badge mark only) and `logo.svg`. Existing files are never
overwritten. Generate `logo-soft.svg` / `logo-pixel.svg` on demand with
`--style soft` or `--style pixel`.

## Wish

`pzz:init` and `pzz setup` install a pinned copy of the
[Wish](https://wish.primitive8.cc) kit (v0.2.0, MIT, see
`docs/adr/0002-wish-skill.md`) with no Wish-specific flag. The skill lives in
`.agents/skills/pzz-wish/SKILL.md`; the supporting files land in `scripts/`:
`wish-lock-check.sh`, `install-wish-lock-hooks.sh`, `wish-viz.mjs` and
`wish-viz-fonts.mjs`.

Invoke it with `/wish <goal>`, `$wish <goal>` or `wish: <goal>` (for example
`/wish make pzz logo --all-palettes 10x faster`), or ask for a measurable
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
  and never overwrites someone else's hook; if `sh` is unavailable,
  `pzz:init` warns and continues.
- Existing `bench/` or `tests/locked/` folders become protected on the next
  commit or PR; `pzz:init` prints a note when they exist.
- In a workspace subdirectory (inside a parent Git repo), Wish is skipped: run
  `pzz:init` at the repo root to install it.

## Deepsec

`pzz:init` scaffolds `.deepsec/` with the official pinned
`npx -y deepsec@2.3.16 init --scaffold-only` when `.deepsec/deepsec.config.ts`
is missing. The scaffold writes deepsec's config, package metadata, `.gitignore`
and first-project `INFO.md`/`SETUP.md`; it does **not** install `.deepsec`
dependencies, log in or run any AI scan. If `npx` is unavailable or the
scaffold fails, `pzz:init` warns and continues; deepsec needs Node.js 22+ and
`npx` even though pzz itself runs on Bun. Deepsec is skipped inside a workspace
subdirectory; run `pzz:init` at the repo root to scaffold it.

`pzz setup` installs the vendored official skill as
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
when missing. Tear is a deterministic simulation, model-based and property-based
testing toolkit: property tests run inside the project's runner (Bun, Vitest,
Jest, `node:test`), while model tests (`*.tear.ts`) drive the real app or a
system of processes, including concurrent rounds, shrinking failures to a
minimal case with exact replay tokens and `tear view`. `tear test` needs Bun on
`PATH`; the npm `tear` launcher needs Node 18+, so on a Bun-only machine use
`bunx --bun tear ...`.

`pzz setup` installs the official skill as `.agents/skills/pzz-tear/SKILL.md`
(see `docs/adr/0006-tear-skill.md`). If a project only ran `pzz:update` or
`pzz setup` and `@anomaly/tear@0.4.0` is missing, run `bun run pzz:init` or
`bun add -d -E @anomaly/tear@0.4.0` before writing tests. It only writes a
test when asked or when the risk calls for it, follows a small pass 1 with a
planted bug and replay, and stops to report before going deeper. Tear is not
used for sequential CRUD or simple examples—keep normal unit tests for those.
Add `.tear-failures/` to `.gitignore` when Tear tests are added.

## Agent skills

The per-repo config for the Matt Pocock engineering skills lives in
`docs/agents/`: issue tracker, triage labels and domain docs. `pzz:init` does not
create it; run the `setup-matt-pocock-skills` skill in the target repo.

`pzz setup` also installs eight project-local skills in `.agents/skills/`, all
prefixed `pzz-`:

- `pzz-deepsec` is the official deepsec skill, vendored from Vercel Labs and
  extended with pzz scaffold notes; it asks scope and cost before any paid scan;
- `pzz-env-style` documents environment-tinted favicons and the Next/Vite/Astro
  config patches (manual from the official env.style README; no upstream skill
  or `llms.txt` exists);
- `pzz-init` teaches an agent to run `pzz:init` end to end (preview, apply,
  verify) without asking you to type the commands;
- `pzz-lat` is the official lat.md authoring skill template, extended with pzz
  commands and the OpenCode plugin notes; lat.md's own `lat-md` skill, when
  `lat init` installs it interactively, stays owned by lat tooling;
- `pzz-logo` teaches it to generate logos with `pzz:logo`;
- `pzz-portless` is the official portless skill, extended with the pzz
  devDependency and `dev:portless` notes;
- `pzz-tear` is the official Tear skill (v0.4.0), extended with pzz Bun/dependency notes;
- `pzz-wish` is the vendored Wish workflow (see [Wish](#wish)).

### Toolbox skill sources

The audits are recorded in `docs/adr/0004-toolbox-skill-sources.md`,
`docs/adr/0005-deepsec-source.md` and `docs/adr/0006-tear-skill.md`; the
robustness fixes in `docs/adr/0007-agents-robustness.md`.

| Tool | Official source | pzz skill |
| --- | --- | --- |
| deepsec | [official skill](https://github.com/vercel-labs/deepsec/blob/631c499e3a5ee0c520d4f68a7f9fe40f66d9b75d/SKILL.md) (npm `2.3.16`; no `llms.txt`) | `pzz-deepsec` (vendored official, Apache-2.0) |
| portless | [official skill](https://github.com/vercel-labs/portless/blob/v0.19.0/skills/portless/SKILL.md) and [llms.txt](https://portless.sh/llms.txt) | `pzz-portless` (vendored official, Apache-2.0) |
| lat.md | [official skill template](https://github.com/vercel-labs/lat.md/blob/v0.13.14/templates/skill/SKILL.md) and [docs](https://www.lat.md) (no `llms.txt`) | `pzz-lat` (vendored official, MIT) |
| env.style | [official README](https://github.com/QuadDepo/env.style/blob/v1.0.1/packages/env.style/README.md) (no official skill or `llms.txt`) | `pzz-env-style` (manual, MIT docs) |
| Tear | [official skill](https://github.com/anomalyco/tear/blob/v0.4.0/skills/tear/SKILL.md) (npm `@anomaly/tear@0.4.0`; no `llms.txt`) | `pzz-tear` (vendored official, MIT) |
| Wish | [official skill](https://github.com/max-pantom/wish-kit/blob/v0.2.0/skills/wish/SKILL.md) and [llms.txt](https://wish.primitive8.cc/llms.txt) | `pzz-wish` (vendored official, MIT) |
| pzz init / logo | this repository | `pzz-init`, `pzz-logo` |

Load `pzz-init` and say "initialize pzz" or "add pzz to this project"; the agent
handles the dry run, the `--yes --logo` apply, and the final report.

## Development

```bash
bun install
bun run lint        # Biome
bun run typecheck   # tsc --noEmit
bun test            # unit tests
bun scripts/cli.ts setup /path/to/project --dry-run
bun scripts/cli.ts init /path/to/project --dry-run
bun scripts/cli.ts logo pzz --out assets/logos
bun scripts/cli.ts logo pzz --style both --out assets/logos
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
| `scripts/cli.ts` | CLI entrypoint; routes `setup`, `init` and `logo`. |
| `scripts/setup.ts` | Adds the pzz dependency, scripts, skills and Wish kit to a project. |
| `scripts/init.ts` | Init executor: git, dependencies (portless, lat, env.style, Tear), scripts, config patch, Wish kit and Deepsec scaffold. |
| `scripts/logo.ts` | The `pzz logo` command. |
| `scripts/lib/init-plan.ts` | Framework detection and init plan. |
| `scripts/lib/setup-plan.ts` | Dependency, scripts and skill plan. |
| `scripts/lib/wish.ts` | Vendored Wish kit detection, file/AGENTS/.wish.json writes and hook install. |
| `scripts/lib/deepsec.ts` | Deepsec scaffold detection and pinned `deepsec@2.3.16 init --scaffold-only` runner. |
| `scripts/lib/env-style.ts` | magicast patches for Next/Vite/Astro configs. |
| `scripts/lib/lat-plugin.ts` | Source of the OpenCode 2 plugin that exposes lat.md tools. |
| `scripts/lib/logo/` | Palette, font, label, layout and SVG rendering. |
| `skills/pzz-deepsec/SKILL.md` | Official deepsec skill (commit `631c499`, npm `2.3.16`), extended with pzz scaffold notes. |
| `skills/pzz-env-style/SKILL.md` | Manual env.style skill based on the official README (no upstream skill or `llms.txt`). |
| `skills/pzz-init/SKILL.md` | Agent workflow for running `pzz init` end to end. |
| `skills/pzz-lat/SKILL.md` | Official lat.md skill template (v0.13.14), extended with pzz integration notes. |
| `skills/pzz-logo/SKILL.md` | Agent workflow for generating logos. |
| `skills/pzz-portless/SKILL.md` | Official portless skill (v0.19.0), extended with pzz integration notes. |
| `skills/pzz-tear/SKILL.md` | Official Tear skill (v0.4.0), extended with pzz Bun/dependency notes. |
| `skills/pzz-wish/SKILL.md` | Vendored Wish skill (pinned upstream, `pzz-wish` deltas). |
| `assets/tear/LICENSE` | MIT licence for the vendored Tear skill. |
| `assets/wish/` | Vendored Wish scripts, viz report, workflow, AGENTS snippet and MIT licence. |
| `assets/deepsec/LICENSE`, `assets/deepsec/NOTICE` | Apache-2.0 licence and NOTICE for the vendored deepsec skill. |
| `assets/portless/LICENSE` | Apache-2.0 licence for the vendored portless skill. |
| `assets/lat/LICENSE` | MIT licence for the vendored lat.md skill template. |
| `assets/fonts/` | Allo, Geist Pixel and OpenMono (subset) fonts, with their OFL licences. |
| `assets/logos/` | Generated reference logos (`pzz`, `pzz-soft`, `pzz-pixel`). |
| `tests/` | Unit tests for setup, init, env.style, Wish, Deepsec, Tear and logos. |
| `docs/agents/` | Per-repo config for the Matt Pocock engineering skills. |
| `docs/adr/` | Architecture decisions. |
| `AGENTS.md` | Global guidance, plus pzz-specific rules at the bottom. |
| `CONTRIBUTING.md` | Commands, layout and conventions for this repo. |
