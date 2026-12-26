# 0005 - Integrate deepsec as a toolbox skill and scaffold

- Status: superseded by ADR 0017 in 1.3.0
- Date: 2026-12-19

## Context

The Faved audit selected `deepsec` as the security review tool for pzz's
universal toolbox. Deepsec is an AI-powered vulnerability scanner from Vercel
Labs: it runs a fast pattern scan, then AI agents investigate candidate files,
record findings and can revalidate them. It costs money in proportion to the
code it processes.

Sources checked:

- Upstream: [vercel-labs/deepsec](https://github.com/vercel-labs/deepsec),
  Apache-2.0 with a `NOTICE` file. Pinned to commit
  `631c499e3a5ee0c520d4f68a7f9fe40f66d9b75d` and npm package `deepsec@2.3.16`.
- Official skill: the repository root `SKILL.md` (`name: deepsec`, invoked as
  `/deepsec`). It is an official skill; no `llms.txt` exists (`404`).
- A second docs skill (`name: deepsec-docs`) ships inside the npm package and
  `deepsec init` installs it at `.deepsec/node_modules/deepsec/SKILL.md`,
  together with the versioned docs in `dist/docs/`.
- `deepsec init --scaffold-only` creates `.deepsec/` (`deepsec.config.ts`,
  `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `README.md`, `AGENTS.md`
  and `data/<project>/{INFO.md,SETUP.md,project.json}`) without installing
  dependencies, signing in, or running AI processing.

## Decision

- Vendor the official root `SKILL.md` as `skills/pzz-deepsec/SKILL.md`
  (dogfooded at `.agents/skills/pzz-deepsec/SKILL.md`), with the upstream
  licence and NOTICE in `assets/deepsec/LICENSE` and `assets/deepsec/NOTICE`.
  The only deltas are the frontmatter name `pzz-deepsec`, the provenance
  notice, and the "In pzz projects" section; the runbook body stays upstream.
- `pzz init` installs `pzz-deepsec` at the repository root like the other pzz
  skills (seven total after `pzz-logo` was removed in 0.16.0; ADR 0006 adds
  `pzz-tear`). In a workspace subdirectory the repo-level skill is omitted and
  an unmodified stale copy is removed (ADR 0010).
- `pzz init` plans `scaffold-deepsec` until `.deepsec/deepsec.config.ts` exists
  and runs the pinned `npx -y deepsec@2.3.16 init --scaffold-only` from the
  target root. It never installs `.deepsec` dependencies, logs in, or runs paid
  `process`/`revalidate` scans. An `npx`/scaffold failure warns and `pzz init`
  continues. It skips the scaffold inside a parent Git repository, like Wish.
  The vendored skill description also triggers on security audit/review
  requests.
- `.deepsec/` is not added to the root `.gitignore`: deepsec owns
  `.deepsec/.gitignore`, and `deepsec.config.ts`, `INFO.md`, `SETUP.md` and
  `generated-matchers.ts` are meant to be committed.
- `pzz-deepsec` keeps the onboarding flows user-initiated: ask scope first
  (working tree, diff, or full repo with cost warning), use
  `npx deepsec init --plan --output json` / `--yes --through coverage --output
  jsonl` for non-interactive setup, never launch logins or expose credentials,
  and use `pnpm dlx deepsec` if `npx` fails with `EBADDEVENGINES`.

## Consequences

- Every pzz project gets the official deepsec skill; `pzz init` leaves a
  checked-in `.deepsec/` scaffold ready for onboarding without spending tokens
  or credentials.
- Deepsec stays isolated in its own pnpm/npm workspace under `.deepsec/`
  (Node.js 22+ required); pzz's Bun root lockfile and dependencies are not
  touched.
- Paid AI review and Vercel/provider credentials remain explicit user actions.
- Tests cover the skill list/layout/licences and the Deepsec scaffold plan and
  skip rule; the end-to-end check runs the real `--scaffold-only` in a temp
  repo.

## Update - 0.19.0

Deepsec and its skill are always installed by `pzz init`, including from workspace subdirectories; there is no repo-level skip (ADR 0012).
