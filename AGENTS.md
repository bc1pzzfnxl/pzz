# AGENTS.md

Universal guidance loaded for every project. A repository's own `AGENTS.md` adds
to this file; OpenCode combines both rather than overriding.

## Responses

- Reply in the user's language; keep code, identifiers, and file paths in English.
- Write docs, comments and agent skills in English.
- Lead with the answer; cut preamble and restatement.
- After a change, state plainly **what you added, changed, and removed**.
- When a command must be run, give it verbatim in a fenced code block.
- Format with Markdown: short headings, tables for comparisons, fenced code for commands.
- For large or irreversible changes, confirm the plan first; otherwise proceed and report the result.

## Documentation

- Update the docs in the same change whenever it alters them; a change is finished only once its docs match.

## Stack & tooling

- Reach for **bun** first: `bun install`, `bun run`, `bunx <pkg>`. Never use
  npm, pnpm or npx. Run a tool under Node only when it requires Node (for
  example `wrangler dev`).
- Assume **TypeScript** with `strict`; type every public boundary.
- Build UI from **React components** (shadcn/ui).
- When a dependency ships docs or a skill, read the installed version's copy
  before the web docs (for example `node_modules/@ui-sdk/react/docs/llms.txt`).
- Run the repository's formatter and linter before finishing.
- Add a dependency only when the standard library or an existing dependency
  cannot do the job.

## GitHub

- Account `bc1pzzfnxl`, email `bc1pzzfnxl@proton.me`.
- Commit as `bc1pzzfnxl <bc1pzzfnxl@proton.me>`; `user.name` and `user.email`
  are already set globally. In a fresh environment:
  `git config user.name bc1pzzfnxl && git config user.email bc1pzzfnxl@proton.me`.
- Use `gh` for repositories, pull requests, releases and CI (`gh auth login`).
- Never commit a token, `.env*` file or generated credential.

## MCP servers

- `marked` (remote): design references from the interfaces and motion saved on
  marked.dev. Use it for visual taste, UI inspiration and matching an existing
  interface. Endpoint: `https://marked.dev/api/mcp`. Sign in with the marked.dev
  account on first use (`/mcps` in OpenCode).

```json
{ "mcpServers": { "marked": { "url": "https://marked.dev/api/mcp" } } }
```

OpenCode declares it under `mcp.servers.marked` with `"type": "remote"`.

## Verification

- Finish a task only after the project's checks pass: typecheck, lint, tests.
- Run the project's end-to-end suite too when the change touches what it covers.
- State the exact commands you ran and their outcome.
- A change is done when its tests pass, not when the code is written.

## Git & commits

- Commit messages follow Conventional Commits: `feat:`, `fix:`, `docs:`,
  `refactor:`, `test:`, `chore:`.
- Keep each commit focused on one change.
- Public repositories hold code only: never commit content, database dumps,
  real resource IDs, `.env*` files or secrets.
- Branch from `main` as `feat/<slug>`, `fix/<slug>` or `chore/<slug>`; run the
  checks, open a pull request, squash merge.

## Architecture

- Keep shared project vocabulary in `GLOSSARY.md`; record hard-to-reverse
  decisions as ADRs.
- When a repository has `lat.md/`, read it before changing behaviour, keep it
  current and run `lat check` before finishing.
- Design **deep modules**: a large surface of behaviour behind a small interface
  at a clean seam.
- Repository-specific commands, layout, and conventions live in the repository's
  `CONTRIBUTING.md`. If it exists, read it before changing code.

## Agent skills

### Issue tracker

GitHub issues via `gh` when the repo has a GitHub remote. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context by default: `GLOSSARY.md` and `docs/adr/` at the repo root; `GLOSSARY-MAP.md` marks a multi-context repo. See `docs/agents/domain.md`.

## pzz-specific rules

- Everything under `skills/` and `.agents/skills/`, and every doc (`README.md`, `CONTRIBUTING.md`, `GLOSSARY.md`, `docs/`) is written in English, even when the conversation is in another language.
- Astro runs on Vite: apply env.style through `vite.plugins` in `astro.config.*`. Never treat Astro as unsupported or skip the patch.
- The OpenCode lat plugin targets the V2 plugin API (`@opencode/plugin`, `Plugin.define`). OpenCode 2 refuses to load `@opencode-ai/plugin`, so pzz writes its own file instead of the one `lat init` generates.
- Keep pzz-specific rules in this section; the guidance above stays aligned with `~/.config/opencode/AGENTS.md`.
