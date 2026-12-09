# Contributing

How to work on `pzz`. The agent guidance in `AGENTS.md` applies too.

## Commands

- Install: `bun install`
- Init a project locally: `bun scripts/cli.ts init <dir> --dry-run`
- Generate a logo locally: `bun scripts/cli.ts logo "pzz cms" --out /tmp/logos`
- Lint: `bun run lint` (auto-fix: `bun run lint:fix`)
- Typecheck: `bun run typecheck`
- Tests: `bun test`

The public command is `bunx github:bc1pzzfnxl/pzz <command>`; no global link is
needed.

## Layout

- `scripts/cli.ts`: the `pzz` binary; routes `pzz init` and `pzz logo`.
- `scripts/init.ts`: per-repo init (portless, lat, env.style, logos).
- `scripts/logo.ts`: the `pzz logo` command.
- `scripts/lib/init-plan.ts`: framework detection and init plan.
- `scripts/lib/env-style.ts`: magicast patches for Next/Vite configs.
- `scripts/lib/logo/`: palette, font, label, layout and SVG rendering.
- `assets/fonts/`: Allo and Geist Pixel static OTFs, with OFL licences.
- `assets/logos/`: generated reference logos.
- `tests/init-plan.test.ts`, `tests/env-style.test.ts`, `tests/logo.test.ts`: unit tests.
- `docs/agents/`: per-repo config for the Matt Pocock engineering skills.
- `AGENTS.md`: global guidance, identical to `~/.config/opencode/AGENTS.md`.

## Conventions

- Runtime is **bun only**. No Node, no npm. Every script starts with `#!/usr/bin/env bun`.
- TypeScript `strict` with `noUncheckedIndexedAccess`.
- `pzz init` never scaffolds an app and never commits.
- It delegates `docs/agents/` to `setup-matt-pocock-skills`.
- env.style is patched through magicast for Next/Vite. When the config is ambiguous or unsupported, print the snippet instead of writing.
- Keep `AGENTS.md` identical to `~/.config/opencode/AGENTS.md`.
- Scratch directories go under `~`, not `/tmp`, which is a small tmpfs.

## pzz init

`pzz init` and `pzz logo` are the public CLI commands. Tests live in
`tests/init-plan.test.ts`, `tests/env-style.test.ts` and `tests/logo.test.ts`.
The target repo must have a `package.json`; `pzz init` stops otherwise. It never
installs global tools, never writes `docs/agents/`, and never commits.

## Logos

`pzz logo` renders `512 × 512` SVGs with text converted to paths. The fonts are
static OTFs from Allo and Geist Pixel (SIL OFL 1.1); keep their licence files in
`assets/fonts/`. The generator checks WCAG contrast for every palette and never
overwrites a file unless `--force` is passed. `pzz init --logo` uses the same
generator and writes `favicon.svg`, `logo-pixel.svg` and `logo-soft.svg` into
`public/` when they do not exist.

## Agent skills

The Matt Pocock engineering skills (`to-spec`, `to-tickets`, `triage`,
`domain-modeling`) read their per-repo config from `docs/agents/`. The
`## Agent skills` block in `AGENTS.md` is only the pointer; edit the files under
`docs/agents/` directly when the tracker, labels or domain layout changes.
