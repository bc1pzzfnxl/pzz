---
name: pzz-init
description: Use to add or install pzz in an existing Bun project and run the whole pzz toolbox (portless, lat.md, env.style, Tear, TLA-ts, Wish, deepsec and the managed AGENTS.md notice) without asking the user to type commands. Triggers on "pzz init", "pzz setup", "pzz update", "add pzz to this project", "install pzz", "set up the pzz toolbox", "bootstrap pzz", "initialize pzz", "update pzz", "refresh AGENTS.md pzz notice". Not for configuring a single tool when pzz is already initialized (use that tool's skill).
---

# pzz init

You run the toolbox. The user should not have to type the commands. `pzz init`
is the single setup command: it bootstraps pzz, installs the skills,
dependencies and tools, and writes or refreshes the managed AGENTS.md notice.

## 1. Check the project

- `package.json` must exist at the repo root. If it does not, stop and ask the
  user to scaffold the app first. `pzz init` never scaffolds.
- Never run `pzz init` on the pzz package repository itself (`pzz` refuses it).
- If pzz is not installed yet in the target project, run directly:

  ```bash
  bunx @bc1pzzfnxl/pzz init
  ```

  This adds `@bc1pzzfnxl/pzz` to devDependencies, writes the `pzz:*` scripts,
  and performs the full initialization in one step. `pzz setup` still works as
  a deprecated alias for old scripts.

## 2. Preview

```bash
bun run pzz:init --dry-run
```

Read the printed plan and the env.style diff. Ask before editing an existing
`next.config.*`, `vite.config.*` or `astro.config.*`; pass `--no-write-config`
to add env.style without touching the config. The command is non-interactive
and idempotent; a second run prints no actions.

## 3. Apply

```bash
bun run pzz:init
```

- Adds `portless@0.19.0`, `lat.md@0.13.14`, `env.style@1.0.1` and
  `@anomaly/tear@0.4.0` as exact devDependencies when missing (existing
  versions are left alone and mismatches are noted).
- Installs `.agents/skills/pzz-*/SKILL.md`. `pzz-portless` also ships
  `references/portless.md` and `pzz-tla` ships its `draw.ts`, `layout.ts` and
  `statechart.ts` helpers; installed skill trees are recursive. TLA-ts is
  skill-only (no `tla` dependency added by default).
- Writes `pzz:init` and `pzz:update` scripts only when missing or still equal
  to a known pzz default. A custom script (for example
  `pzz init --no-lat`) is preserved and is the source of truth for persistent
  opt-outs. The removed `pzz:logo` script is cleaned up when it is a former pzz
  logo command. `pzz:update` is
  `bun add -d @bc1pzzfnxl/pzz@latest && bun run pzz:init`.
- Wires `dev:portless`, `lat:init`, `lat:check`; runs `lat init` with defaults
  (run `bun run lat:init` interactively later for agent hooks and the
  `lat-md` skill); writes the OpenCode 2 plugin with the portable lat CLI
  resolution and non-blocking idle checks.
- Installs the repo-level Wish kit at the root (`.wish.json` with
  `"viz": true`, `scripts/wish-*`, the GitHub workflow, `.wish/` in
  `.gitignore`, the `## Wish programming` section, the local `commit-msg` hook
  when `sh` is available and no foreign hook blocks it) and scaffolds
  `.deepsec/` with `npx -y deepsec@2.3.16 init --scaffold-only` (no `.deepsec`
  dependency install, login or AI scan; `npx` failures warn and continue).
- Writes or refreshes the managed pzz block in `AGENTS.md` / `CLAUDE.md`
  between `<!-- pzz:begin v1 -->` and `<!-- pzz:end v1 -->`, preserving all
  user text outside the markers. The block is short and only lists active
  tools, skills and commands. Existing legacy pzz-generated AGENTS files are
  migrated; malformed markers are reported and left intact.
- Opt out with `--no-portless`, `--no-lat`, `--no-opencode`, `--no-env-style`,
  `--no-write-config` or `--no-agents`. `--yes` is accepted as a no-op for
  compatibility. Wish, Deepsec and Tear have no opt-out flag.
- If portless has no `dev` script, the plan warns; add one or leave portless
  unwired. If `bench/` or `tests/locked/` exists, its files become locked proof
  paths (see `WISH_LOCKED_PATHS` / `wish-lock: approved`).

## 4. Update

```bash
bun run pzz:update
```

This single command updates `@bc1pzzfnxl/pzz` to latest and re-runs the
project's `pzz:init` script, so new dependencies, scaffolds, skills and the
AGENTS notice are applied automatically. A custom `pzz:init` script is
respected. There is no second `init` step to remember.

## 5. Verify

```bash
git status --short
bun run lat:check
```

Check `package.json`, `.agents/skills/pzz-*`, `AGENTS.md` (managed notice and
Wish section), `lat.md/`, `.wish.json`, `scripts/wish-*`,
`.github/workflows/wish-lock.yml` and `.deepsec/deepsec.config.ts` when the
scaffold was planned. Report exactly what changed and what was skipped.

## Monorepos

Run at the target workspace (for example `apps/site`) for app-local tools:

```bash
bun run pzz:init apps/site --dry-run
bun run pzz:init apps/site
```

In a workspace subdirectory, repo-level tools (Wish, Deepsec) and their skills
are skipped automatically, stale unmodified copies are cleaned up, and the
local AGENTS notice only lists local tools with a pointer to run pzz init at
the repository root. Do not add `--no-lat` or `--no-agents` just for a subdir
unless you really want to skip those local tools. The lat plugin resolves a
hoisted workspace `lat.md` package.

## Rules

- Never commit.
- Never overwrite existing configs, generated files or custom scripts without asking.
- Do not add tools the user opted out of.
- Do not hand-edit `scripts/wish-*` or `.github/workflows/wish-lock.yml`:
  pzz rewrites them when they differ from its vendored copy. Use
  `WISH_LOCKED_PATHS` or a human's `wish-lock: approved` to allow a locked
  proof change instead.
- Never edit inside the pzz managed AGENTS.md markers by hand, and never run
  paid deepsec scans automatically.
- Never write a plugin that imports `@opencode-ai/plugin`: OpenCode 2 fails to
  load it and every `lat_*` tool disappears.
