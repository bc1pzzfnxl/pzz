---
name: pzz-init
description: Use to initialize pzz tooling in an existing Bun project (portless, lat.md, env.style, logos and AGENTS.md) and to run the whole init without asking the user to type commands. Triggers on "pzz init", "initialize pzz", "add pzz tooling", "set up portless/lat.md/env.style".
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

  This adds `pzz`, the `pzz:*` scripts and the `pzz-init` / `pzz-logo` skills.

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
  `--no-write-config` or `--no-agents`.
- If portless has no `dev` script, the plan warns; add one or leave portless
  unwired.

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

Check `package.json` scripts, `AGENTS.md`, `lat.md/` and the logo files. Report
exactly what changed and what was skipped.

## Monorepos

`--logo` writes to the root `public/`. For a site in `apps/site`, target that
workspace and skip the root-only tools:

```bash
bun run pzz:init apps/site --dry-run --no-portless --no-lat --no-agents --logo
bun run pzz:init apps/site --yes --no-portless --no-lat --no-agents --logo
```

That patches `apps/site/astro.config.mjs` and writes the logos to
`apps/site/public/`. Do not run `pzz init` blindly at the monorepo root: it
cannot see workspace configs.

## Rules

- Never commit.
- Never overwrite existing logos or config files without asking.
- Do not add tools the user opted out of.
- Keep existing scripts; `pzz init` only adds missing ones.
- Never write a plugin that imports `@opencode-ai/plugin`: OpenCode 2 fails to
  load it and every `lat_*` tool disappears.
