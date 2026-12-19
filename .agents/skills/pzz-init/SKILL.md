---
name: pzz-init
description: Use to initialize pzz tooling in an existing Bun project (portless, lat.md, env.style, Tear, Wish, deepsec, logos and AGENTS.md) and to run the whole init without asking the user to type commands. Triggers on "pzz init", "pzz setup", "bootstrap pzz", "initialize pzz", "add pzz tooling", "update pzz", "set up portless/lat.md/env.style/tear/deepsec".
---

# pzz init

You run the init. The user should not have to type the commands.

## 1. Check the project

- `package.json` must exist at the repo root. If it does not, stop and ask the
  user to scaffold the app first. `pzz init` never scaffolds.
- If `pzz` is not in `devDependencies`, bootstrap it:

  ```bash
  bunx @bc1pzzfnxl/pzz setup
  ```

  This adds `pzz`, the `pzz:*` scripts, the `pzz-*` skills and the Wish kit;
  Deepsec is scaffolded and `@anomaly/tear@0.4.0` is added by `pzz:init`.
- After `bun run pzz:update`, run `bun run pzz:init --yes` to apply new
  dependencies and scaffolds (for example `@anomaly/tear` or `.deepsec/`); the
  update script only refreshes the pzz dependency, skills and Wish kit.

## 2. Preview

```bash
bun run pzz:init --dry-run
```

Read the printed plan and the env.style diff. Ask before editing an existing
`next.config.*`, `vite.config.*` or `astro.config.*`; pass `--no-write-config`
to add env.style without touching the config.

## 3. Apply

```bash
bun run pzz:init --yes --logo
```

- `--yes` runs `lat init` with defaults; it never hangs and creates `lat.md/`.
- `--logo` writes `public/favicon.svg` and `public/logo.svg` only when they
  are missing. Generate typographic exports on demand with
  `bun run pzz:logo --style soft|pixel`.
- Opt out with `--no-portless`, `--no-lat`, `--no-opencode`, `--no-env-style`,
  `--no-write-config` or `--no-agents`. Wish has no opt-out flag.
- Wish is installed at the repo root: `.agents/skills/pzz-wish/SKILL.md`,
  `scripts/wish-lock-check.sh`, `scripts/install-wish-lock-hooks.sh`,
  `scripts/wish-viz.mjs`, `scripts/wish-viz-fonts.mjs`,
  `.github/workflows/wish-lock.yml`, `.wish/` in `.gitignore`, `.wish.json`
  with `"viz": true`, the `## Wish programming` section in `AGENTS.md` (skipped
  by `--no-agents`) and the local `commit-msg` hook when `sh` is available. A
  `sh` or hook failure is only a warning; the GitHub workflow still enforces
  the lock. If `bench/` or `tests/locked/` already exists, the plan warns that
  its files become locked proof paths.
- If portless has no `dev` script, the plan warns; add one or leave portless
  unwired.
- When `.deepsec/deepsec.config.ts` is missing, `pzz:init` scaffolds `.deepsec/`
  with `npx -y deepsec init --scaffold-only` (no dependencies, login or paid AI
  scan; failures warn and continue). It skips Deepsec in a monorepo
  subdirectory. Onboarding and scans stay user-initiated through the
  `pzz-deepsec` skill; never run paid `process`/`revalidate` automatically.
- `pzz:init` adds `@anomaly/tear@0.4.0` as an exact devDependency when missing
  (no test files or scripts are created). Use the `pzz-tear` skill when a
  property or model test is requested; follow its pass-1 rule and planted-bug
  proof.

## 4. Finish lat.md

`--yes` creates `lat.md/` with defaults. It does not install agent hooks or the
`lat-md` skill. If the user wants those, they run interactively:

```bash
bun run lat:init
```

Do not invent the knowledge graph yourself.

`lat init` writes an OpenCode 1 plugin (`@opencode-ai/plugin`) when the user
selects OpenCode. OpenCode 2 cannot load it and logs
`Cannot find package '@opencode-ai/plugin'`. `pzz init` replaces that file with
the OpenCode 2 version, so run it again after every interactive `lat init`:

```bash
bun run pzz:init --yes
```

Then confirm the plugin loaded: `opencode api get "/api/plugin?location[directory]=<absolute path>"`
must list `lat.md` with `"status":"active"`.

## 5. Verify

```bash
git status --short
bun run lat:check
```

Check `package.json` scripts and `@anomaly/tear`, `AGENTS.md`, `lat.md/`, the
logo files, the Wish files (`.wish.json`, `scripts/wish-*`,
`.github/workflows/wish-lock.yml`) and `.deepsec/deepsec.config.ts` when the
scaffold was planned. Report exactly what changed and what was skipped.

## Monorepos

`--logo` writes to the root `public/`. For a site in `apps/site`, target that
workspace and skip the root-only tools:

```bash
bun run pzz:init apps/site --dry-run --no-portless --no-lat --no-agents --logo
bun run pzz:init apps/site --yes --no-portless --no-lat --no-agents --logo
```

That patches `apps/site/astro.config.mjs` and writes the logos to
`apps/site/public/`. Do not run `pzz init` blindly at the monorepo root: it
cannot see workspace configs. Wish is repo-level and is skipped in a workspace
subdirectory; run `pzz init` at the repo root to install it.

## Rules

- Never commit.
- Never overwrite existing logos or config files without asking.
- Do not add tools the user opted out of.
- Keep existing scripts; `pzz init` only adds missing ones.
- Do not hand-edit `scripts/wish-*` or `.github/workflows/wish-lock.yml`:
  pzz rewrites them when they differ from its vendored copy. Use
  `WISH_LOCKED_PATHS` or a human's `wish-lock: approved` to allow a locked
  proof change instead.
- Never write a plugin that imports `@opencode-ai/plugin`: OpenCode 2 fails to
  load it and every `lat_*` tool disappears.
