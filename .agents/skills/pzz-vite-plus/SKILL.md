---
name: pzz-vite-plus
description: Use Vite+ (`vp`), Oxlint, Oxfmt, tsrs, Vitest, Vite Task and `vp pack` in a pzz project for creating/scaffolding web apps, servers and libraries, dev server, builds, tests, linting, formatting, type checking, task running and migration. Triggers on "create a web app", "new app", "new server", "new library", "scaffold a project", "dev server", "run dev", "build", "tests", "test setup", "test runner", "Vitest", "lint", "format", "typecheck", "Vite+", "vp create", "vp dev", "vp build", "vp test", "vp check", "vp pack", "vp run", "vp env", "vp migrate", "Oxlint", "Oxfmt", "tsrs", "bundle", "library build", "dts", "tree-shake". Not for bootstrapping pzz itself (use pzz-init).
---

# Vite+

[Vite+](https://viteplus.dev/) is VoidZero's unified toolchain: one
`vite-plus` package bundles Vite/Rolldown, Vitest, Oxlint, Oxfmt, tsrs, tsdown
(`vp pack`) and Vite Task (`vp run`). Official agent index:
[`viteplus.dev/llms.txt`](https://viteplus.dev/llms.txt). This pzz skill is
written from the official Vite+ and Oxc docs; no upstream skill is vendored.

## Routing and portless

- Use this skill for any request that creates, scaffolds or changes a web app,
  server project, library, monorepo, dev server, build, test setup/tests,
  lint, format, typecheck, package management or project tooling in a pzz
  project. Prefer Vite+ commands (`vp ...`) over raw `vite`, `vitest`,
  `eslint`, `prettier`, `tsc`, `tsx`, `tsup`, `tsdown` or hook tools.
- Preserve an existing project's runner/config unless the user asks to
  migrate it. Other skills keep their own scope: `pzz-tear` for property,
  model-based, concurrency and replay tests, `pzz-tla` for TLA-ts formal
  checks, `pzz-audit` for the combined Tear-then-TLA audit, `pzz-init` for
  bootstrapping pzz itself, and `pzz-portless` for the local URL/proxy and
  HTTP smoke workflow.
- **Dev server with portless:** in a pzz project, keep the app command in the
  package's `dev` script (for a Vite app that is `vp dev`; for a custom script
  use `vp run dev`) and start it through portless:
  - `bun run dev:portless` starts the project's `dev` script through the
    local proxy and gives the stable `.localhost` URL.
  - `bun run dev:test` runs the project's existing verification scripts,
    starts the dev server through portless, and smoke-tests the URL.
  Do not hand the user a bare `localhost` URL when portless is wired, and do
  not bypass portless with a bare `vp dev` for the normal dev workflow.
  `vp dev` always starts the built-in Vite dev server; `vp run dev` runs the
  package's `dev` script/task. For non-Vite frameworks, keep their dev script
  and let portless wrap it.
- If `dev:portless` or `portless` is missing, run `bun run pzz:init` (or
  `bunx @bc1pzzfnxl/pzz init`) instead of adding manual config. Use the local
  `portless` devDependency; never install portless globally for a pzz project.

## In pzz projects

- `pzz init` adds `vite-plus@1.12.0` as an exact devDependency and, when no
  `vite.config.*` exists, writes `vite.config.ts` with `lint`/`fmt` blocks,
  `options.typeAware: true`, `options.typeCheck: true`, and ignores for
  `.agents/**`, `.wish/**` and `scripts/wish-*`. pzz never overwrites an
  existing Vite config; if it does not import `vite-plus`, run `vp migrate` or
  add the blocks manually.
- `pzz init` adds missing scripts and preserves existing custom ones:
  `check` (`vp check`), `lint` (`vp lint`), `format` (`vp fmt`),
  `format:check` (`vp fmt --check`), `typecheck`
  (`vp check --no-fmt --no-lint`), plus `dev:portless` when a `dev` script
  exists. Run `bun run check` or `vp check`.
- The local `vite-plus` devDependency provides the `vp` binary. Use `vp ...`
  from project scripts or `./node_modules/.bin/vp ...` / `bunx vp ...` when
  the global CLI is not on `PATH`. `vite-plus` and its local `vp` CLI require
  Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` (not Bun alone).
- New or existing apps: put config in the root `vite.config.ts` using
  `defineConfig` from `vite-plus`. `pzz init` also patches `envStyle()` into
  the same Vite config (or `vite.plugins` in `astro.config.*`) when needed.
- pzz itself uses Bun and standalone Oxc/tsrs (`oxlint`, `oxfmt`, `tsrs`) per
  ADR 0014; this skill applies to target projects using Vite+.

## Create and manage a project

```bash
vp create                           # interactive: app, library or monorepo
vp create <template>                # e.g. vite:application, vite:library
vp create --list                    # show built-in and shorthand templates
```

- Built-in templates: `vite:monorepo`, `vite:application`, `vite:library`,
  `vite:generator`; shorthands include `vite`, `svelte`, `next-app`, `nuxt`,
  `react-router`, `@tanstack/start`.
- Without the global CLI, use `bun create vite-plus` (pzz projects use Bun)
  or `vp dlx`; pass template arguments after `--` when the package manager
  requires it. After creating a project, run `bun run pzz:init` in it to wire
  pzz scripts, skills and the portless `dev:portless` wrapper.
- Vite+ package management forwards to the project's package manager:

```bash
vp install
vp add <pkg>
vp add -D <pkg>
vp remove <pkg>
vp update
vp dlx <pkg>                        # run a package without adding it
vpx <bin>                           # run a local/remote package binary
vp exec <cmd>                       # run a local node_modules/.bin command
```

`vp pm <cmd>` forwards package-manager-only commands such as `vp pm ci`,
`vp pm prune`, `vp pm audit`, `vp pm licenses`, `vp pm publish`, `vp pm pack`.
For native arguments use `vp <cmd> -- <native args>`. In a pzz project prefer
the project's package manager; do not switch lockfiles silently.

## Project toolchain commands

| Task | Command |
| --- | --- |
| Dev server | `vp dev` (built-in Vite dev server); in pzz run it through `bun run dev:portless` or `bun run dev:test` |
| Package `dev` script/task | `vp run dev` (or `vpr dev`) |
| Production build | `vp build` (`vp build --watch`, `vp build --sourcemap`) |
| Preview build | `vp preview` |
| Tests | `vp test` (Vitest), `vp test watch`, `vp test run --coverage` |
| Checks | `vp check`, `vp lint`, `vp fmt`, `vp fmt --check` |
| Library/CLI package | `vp pack` (`vp pack --watch`) |
| Run scripts/tasks | `vp run <task>` / `vpr <task>` |
| Migrate existing tools | `vp migrate` |

### Dev, build and preview

```bash
vp dev
vp build
vp preview
```

`vp dev` always starts Vite. `vp build` always runs the built-in Vite/Rolldown
production build; if the project has its own `build` script or task, use
`vp run build`. `vp build --watch` and `vp build --sourcemap` are supported.
`vp preview` serves the production build locally; in a pzz project use
portless for the normal local dev workflow and smoke tests.

### Check, lint, format, type-check

```bash
vp check                     # format + lint + type-check (tsrs)
vp check --fix               # format + safe lint fixes
vp check --fix-dangerously   # also apply dangerous lint fixes (review the diff)
vp check --continue-on-error # report all checks even if one fails
vp check --quiet             # hide lint warnings; still fail on errors
vp check --deny-warnings     # treat lint warnings as errors
vp check --no-fmt            # skip format; lint and type-check when enabled
vp check --no-lint           # skip lint; keep type-check when enabled
vp check --no-fmt --no-lint  # type-check only (requires typeAware + typeCheck)
vp lint
vp fmt
vp fmt --check
```

Recommended root config:

```ts
import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    ignorePatterns: [
      "node_modules/**", "dist/**", "coverage/**", ".agents/**",
      ".wish/**", ".lat-build/**", "lat.md/.cache/**", ".scratch/**",
      "scripts/wish-*", "AGENTS.md", ".wish.json",
    ],
    options: { typeAware: true, typeCheck: true },
  },
  fmt: {
    ignorePatterns: [
      "node_modules/**", "dist/**", "coverage/**", ".agents/**",
      ".wish/**", ".lat-build/**", "lat.md/.cache/**", ".scratch/**",
      "scripts/wish-*", "AGENTS.md", ".wish.json",
    ],
  },
});
```

- Preserve existing rules when migrating ESLint/Prettier/Biome; use
  `vp migrate`, `vp lint --fix`, or `vp fmt --migrate=prettier|biome` as
  appropriate and review every rewrite.
- Oxlint's type-aware checks cover files it lints; `vp check` runs tsrs when
  `typeAware` and `typeCheck` are enabled. Run `tsrs --noEmit` when a full
  standalone TypeScript check is required.
- For tests, new Vite+ projects use `vp test` (Vitest). Keep `bun test` when
  the project already uses Bun's runner and preserve existing test configs
  unless the user asks to migrate; do not replace a runner silently.

### Tests with Vitest

```bash
vp test                    # normal run (not watch mode by default)
vp test watch              # watch mode
vp test run --coverage     # run with coverage
```

Import test APIs from `vite-plus/test` instead of `vitest`; configure tests in
the `test` block of `vite.config.ts` (`vite-plus/test/browser*` for browser
mode). `vp test` always runs the built-in Vitest; use `vp run test` for a
project's own `test` script. `vitest.config.*` takes precedence over the
`test` block in `vite.config.ts`, so delete it when consolidating.

### Run scripts, caching and hooks

- `vp run <task>` / `vpr <task>` runs `package.json` scripts and `run.tasks`
  defined in `vite.config.ts`; `vp run --dry-run <task>` previews a run.
  Caching is opt-in with `--cache` or a task's `cache` config. Only cache
  deterministic tasks and declare output-affecting environment variables.
- `vp hooks enable|disable|status` manages Vite+'s Git hook dispatcher;
  `vp config` installs/refreshes project setup, and `vp staged` checks staged
  files. pzz already installs a Wish `commit-msg` hook, so check for hook
  conflicts and do not add a second hook manager silently.
- `vpx <file>` runs TypeScript/JavaScript scripts without `tsx` (`--watch <file>`
  re-runs on changes; `vpx --version` reports the Vite+ version).
  `node --import vite-plus/register` runs TypeScript in Node with the same
  loader; shebangs can use `#!/usr/bin/env vpx`.

### Pack libraries and CLIs

`vp pack` builds publishable packages/standalone executables with tsdown
(Rolldown): `dts`, ESM/CJS, sourcemaps, minification. It does not build web
apps; use `vp build` for apps.

```ts
export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    format: ["esm"],
    dts: true,
    sourcemap: true,
  },
});
```

```bash
vp pack
vp pack --watch
```

Declarations use `typescript` when installed or tsrs when
`isolatedDeclarations` is enabled and TypeScript is absent. Never add a `pack`
block to an app that is not a library/CLI.

### Environment, toolchain and global CLI

- `vp env` (global CLI only) manages Node.js and package managers: `vp env pin`,
  `vp env default`, `vp env use`, `vp env current`, `vp env doctor`,
  `vp env install <version>`, `vp env off`.
- `vp toolchain [tool ...]` shows the Vite+, Vite, Rolldown, Oxc and Vitest
  versions in use (`--json`, `--global`); `vp upgrade` updates the global CLI
  (`--check`, a version, `--rollback`).
- Install the global CLI only when the user wants machine-level runtime/package
  management; pzz target projects work with the local `vite-plus` devDependency.

## Migrate an existing project

```bash
vp migrate   # or: npx --package=vite-plus vp migrate
```

`vp migrate` moves Vite, Vitest, Oxlint, Oxfmt, ESLint, Prettier, tsdown, tsup,
tsx, oxnode, ts-node and hook tools onto Vite+: it updates dependencies,
rewrites imports to `vite-plus` / `vite-plus/test`, moves config into
`vite.config.ts`, and can set up scripts/hooks. Useful flags include
`--no-interactive`, `--strict`, `--full`, `--agent <name>` and `--no-hooks` /
`--no-agent` / `--no-editor`. Review the full diff before deleting old configs
or dependencies, and never run it automatically from `pzz init`.
