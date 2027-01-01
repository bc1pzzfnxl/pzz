# 0014 - Vite+ and Oxc/tsrs stack

- Status: accepted
- Date: 2026-12-25

## Context

pzz's own dev tooling used Biome (lint + format) and `tsc` (TypeScript
5.9.3). Target projects got no linter/formatter/type-checker from pzz, even
though the toolbox aims to provide the best default workflow. VoidZero's
stack is now stable and unified:

- `vite-plus@1.12.0` bundles Vite/Rolldown, Vitest 5.1.2, Oxlint 1.99.0,
  Oxfmt 0.84.0, tsrs 7.1.0, tsdown (`vp pack`) and Vite Task (`vp run`).
- `vp check` runs format, lint and type-check in one pass using
  `lint.options.typeAware` and `typeCheck`.
- `vp pack` builds libraries and CLIs with tsdown (`dts`, ESM/CJS,
  sourcemaps, minification, standalone executables).
- `tsrs` is the Rust TypeScript checker (upstream compatibility TypeScript
  7.1) and can back Oxlint type-aware rules.
- `vite-plus` requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and adds
  native binaries; pzz itself is a small Bun CLI and should stay light.

## Decision

- **pzz repository**: replace Biome and TypeScript with standalone pinned
  `oxlint@1.99.0`, `oxfmt@0.84.0` and `tsrs@7.1.0`.
  - `.oxlintrc.json` (recommended correctness + TypeScript/Unicorn/Oxc
    plugins) and `.oxfmtrc.json` (Biome-equivalent formatting: 80 columns,
    2 spaces, double quotes, semicolons, trailing commas, no package.json
    sorting).
  - Ignore vendored/dogfood skills (`assets/wish`, `skills/pzz-tla`,
    `skills/pzz-glyph-kit` and `.agents` copies), Markdown and `bun.lock`
    from formatting so upstream files stay byte-identical.
  - Scripts: `lint` = `oxlint && oxfmt --check .`, `lint:fix` =
    `oxlint --fix && oxfmt .`, `format` = `oxfmt .`, `format:check` =
    `oxfmt --check .`, `typecheck` = `tsrs --noEmit`; keep `bun test`.
- **Target projects (via `pzz init`)**: add `vite-plus@1.12.0` as an exact
  devDependency and install the manual `pzz-vite-plus` skill.
  - When no `vite.config.*` exists, write `vite.config.ts` with a pzz marker,
    `defineConfig` from `vite-plus`, `lint.options.typeAware`/`typeCheck`,
    and `lint`/`fmt` ignore patterns for `.agents/**`, `.deepsec/**`,
    `.wish/**` and `scripts/wish-*`.
  - The generated config is excluded from framework detection when it is only
    a Vite+ tooling config, so Next/Astro/unknown projects remain idempotent;
    Vite projects reuse it and get `env.style` patched into it.
  - Existing Vite configs are never overwritten; non-Vite+ configs get a
    warning to run `vp migrate` or add the blocks manually.
  - Add only missing scripts (`check`, `lint`, `format`, `format:check`,
    `typecheck`); existing/custom scripts are preserved and reported.
  - `vp pack` is documented in `pzz-vite-plus` and only configured for
    library/CLI projects, never forced into apps. `vp test` (Vitest) stays
    opt-in; do not replace `bun test`. Do not auto-install `vp staged`
    because pzz already installs the Wish `commit-msg` hook.
- Update the managed `AGENTS.md` router, repo `AGENTS.md` routing table,
  README/CONTRIBUTING/GLOSSARY and tests (idempotence, preservation,
  framework detection, generated-config marker, Vite+ scripts).
- Skip non-applicable perf-playbook items: Vite+ remote cache, Vite/Rolldown
  experiments, Void deploy, React Compiler, Vitest browser mode. The
  Cloudflare Oxlint guardrail preset and AGENTS-to-lint restrictions remain
  opt-in ("Ask first") and are not enabled.

## Consequences

- pzz repo checks run on native Oxc/tsrs binaries with no Biome or TypeScript
  install; vendored files stay untouched and generated packages do not change
  shape.
- Every future pzz project gets a working Vite+ static-check stack, `vp pack`
  guidance for libraries and ignore patterns that keep pzz-generated/vendored
  files out of lint/format/test checks.
- Target projects require Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` for Vite+
  (pzz itself still runs on Bun). Existing configs/scripts are never
  clobbered, so a project already on Biome/ESLint/Prettier requires an
  explicit `vp migrate` review.
- Skill and dependency pins are centralized in `scripts/lib/versions.ts`;
  `pzz-vite-plus` is manual documentation from the official Vite+/Oxc docs,
  not a vendored upstream skill.

## Update - 1.4.0

`pzz-vite-plus` becomes the routing skill for any web app/server/scaffold, dev
server, build, test setup/tests, lint/format/typecheck, package management or
tooling request in a pzz project, covering the full Vite+ CLI (`vp create`,
`vp dev`, `vp build`, `vp preview`, `vp test`, `vp check`, `vp pack`, `vp run`,
`vp env`, `vp hooks`, `vpx`, `vp dlx`, `vp migrate`). Dev servers stay wrapped
by portless: the package `dev` script may be `vp dev` (or a framework/custom
script), and `bun run dev:portless` / `bun run dev:test` run it through the
local proxy and smoke test. Existing configs/runners are still preserved and
property/model tests remain with `pzz-tear`, formal checks with `pzz-tla`.
