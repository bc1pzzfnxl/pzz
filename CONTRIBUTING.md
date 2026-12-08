# Contributing

How to work on `pzz`. The agent guidance in `AGENTS.md` applies too.

## Commands

- Install: `bun install`
- Link the CLI: `bun link` (once)
- Init a project: `pzz init <dir> --dry-run`
- Lint: `bun run lint` (auto-fix: `bun run lint:fix`)
- Typecheck: `bun run typecheck`
- Tests: `bun test`

## Layout

- `scripts/cli.ts`: the `pzz` binary; routes `pzz init`.
- `scripts/init.ts`: per-repo init (portless, lat, env.style).
- `scripts/lib/init-plan.ts`: framework detection and init plan.
- `scripts/lib/env-style.ts`: magicast patches for Next/Vite configs.
- `tests/init-plan.test.ts`, `tests/env-style.test.ts`: unit tests.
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

`pzz init` is the only public CLI command. Tests live in
`tests/init-plan.test.ts` and `tests/env-style.test.ts`. The target repo must
have a `package.json`; the command stops otherwise. It never installs global
tools, never writes `docs/agents/`, and never commits.

## Agent skills

The Matt Pocock engineering skills (`to-spec`, `to-tickets`, `triage`,
`domain-modeling`) read their per-repo config from `docs/agents/`. The
`## Agent skills` block in `AGENTS.md` is only the pointer; edit the files under
`docs/agents/` directly when the tracker, labels or domain layout changes.
