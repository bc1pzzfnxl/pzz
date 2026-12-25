# 0015 - Dev test workflow (`pzz dev-test`)

- Status: accepted
- Date: 2026-12-25

## Context

`pzz init` wires verification scripts (`check`, `test`, `test:tear`,
`tla:check`, `lat:check`, `build`) and a portless script (`dev:portless`), but
running the project for testing still required remembering the order, starting
a proxy without sudo in agents/CI, waiting for the `.localhost` URL, checking
it and cleaning up only what the run started. This was first prototyped as a
project-local script in `pzz-vinyl`; it belongs in the pzz CLI so every target
project gets it without another dependency or generated source file.

## Decision

- Add `pzz dev-test [dir]` to the pzz CLI and add `dev:test = "pzz dev-test"`
  to target projects during `pzz init` when missing and a `dev` script exists.
  Existing custom `dev:test` scripts are preserved.
- Run existing verification scripts in a fixed order: `check`, `test`,
  `test:tear`, `tla:check`, `lat:check`, `build`; skip missing ones. Then start
  the dev server through portless and smoke-test its `.localhost` URL.
- Reuse a running portless proxy (`portless doctor --json`). Otherwise start
  an unprivileged proxy on `PORTLESS_PORT` (default `1355`) with `--no-tls`
  unless `PORTLESS_HTTPS=1`; record whether the workflow started it.
- Prefer `dev:portless` for the dev command, then a `dev` script already set
  to `portless`, then bare `bunx portless` (which runs `dev` through the proxy).
- Resolve the app name from `portless.json`, `.config/portless.json`,
  package.json `portless.name` or package.json `name` (scope stripped), and
  discover the URL from portless output with a computed fallback.
- Wait up to `DEV_TEST_TIMEOUT_MS` (30s) for HTTP `200` with a non-empty body;
  when `DEV_TEST_EXPECT` is set, require that marker in the response.
- Clean up on success, failure, `SIGINT` and `SIGTERM`: stop the dev process
  with SIGTERM then SIGKILL after 3s, and stop the proxy only if the workflow
  started it. A reused proxy is left running.
- Keep pure logic in `scripts/lib/dev-workflow.ts` and the runner in
  `scripts/dev-test.ts`; document the command in README/CONTRIBUTING/GLOSSARY,
  the managed AGENTS notice, `pzz-portless`, `pzz-init` and tests.

## Consequences

- Every initialized project with a `dev` script gets a reproducible
  `bun run dev:test` that works without TTY/sudo in agents and CI, with clear
  ownership of portless proxy cleanup.
- `pzz` gains no runtime dependency; the workflow runs inside the existing
  Bun CLI and target projects need no extra scripts or type packages.
- `pzz init` remains non-destructive and idempotent: custom `dev:test` scripts
  are kept, and a project without `dev` only gets the existing warning.
