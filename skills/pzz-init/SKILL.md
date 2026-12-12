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
`next.config.*` or `vite.config.*`; pass `--no-write-config` to add env.style
without touching the config.

## 3. Apply

```bash
bun run pzz:init --yes --logo
```

- `--yes` skips the interactive `lat init`; it never hangs.
- `--logo` writes `public/favicon.svg`, `logo-pixel.svg` and `logo-soft.svg`
  only when they are missing.
- Opt out with `--no-portless`, `--no-lat`, `--no-env-style` or
  `--no-write-config`.
- If portless has no `dev` script, the plan warns; add one or leave portless
  unwired.

## 4. Finish lat.md

`--yes` does not run the interactive `lat init`. If `lat.md/` is missing, tell
the user to run:

```bash
bun run lat:init
```

Do not invent the knowledge graph yourself.

## 5. Verify

```bash
git status --short
bun run lat:check
```

Check `package.json` scripts, `AGENTS.md`, `lat.md/` and the logo files. Report
exactly what changed and what was skipped.

## Monorepos

`--logo` writes to the root `public/`. For a site in `apps/site`, generate the
assets explicitly:

```bash
bun run pzz:logo "project name" --out apps/site/public
```

Do not run `pzz init` blindly in a monorepo: preview it and skip env.style when
the config lives in a workspace.

## Rules

- Never commit.
- Never overwrite existing logos or config files without asking.
- Do not add tools the user opted out of.
- Keep existing scripts; `pzz init` only adds missing ones.
