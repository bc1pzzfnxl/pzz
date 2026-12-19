---
name: pzz-lat
description: Use when working in a project initialized by pzz that uses lat.md (lat.md/, `lat check`, or the OpenCode lat_* tools), to ground changes in the knowledge graph and keep it current. Triggers on "lat.md", "lat check", "lat search", "update the knowledge graph".
---

# pzz-lat

`pzz init` adds **lat.md** to the project and exposes its knowledge graph in
`lat.md/`. Use the graph as the project's source of truth for architecture,
domain rules and test specs before changing code.

## Ground first

- Read `.agents/skills/lat-md/SKILL.md` when it exists: it is lat.md's own
  generated authoring guide (owned by lat tooling; do not edit it).
- In OpenCode, use the pzz plugin tools when available: `lat_search`,
  `lat_section`, `lat_locate`, `lat_check`, `lat_expand`, `lat_refs`.
- On the CLI: `bun run lat:init` adds missing `lat.md/`; `bun run lat:check`
  validates the graph; `bunx lat search "<task>"` (or `lat locate` /
  `lat section`) finds the sections that matter. If semantic search needs a
  key, explain `LAT_LLM_KEY`, `LAT_LLM_KEY_FILE` or `LAT_LLM_KEY_HELPER`, or
  fall back to `lat locate` and `lat section`.
- Read the relevant sections before changing code. Never invent the graph
  when `lat.md/` is missing: run `bun run pzz:init --yes` (creates `lat.md/`
  with defaults) or `bun run lat:init` interactively when hooks/skills are
  wanted, then `bun run pzz:init` again to restore the OpenCode 2 plugin.

## Update after the change

- If implemented behavior, architecture, tests or invariants changed, update
  the matching `lat.md/` section in the same change. Keep it a focused
  snapshot of current behavior, not a changelog, journal or plan.
- Sections need a one-sentence leading paragraph right after the heading
  before child headings or block content; `lat check` enforces this.
- Use wiki links `[[section-id]]`; link source symbols with
  `[[src/file.ts#symbol]]` and tie code back with `// @lat: [[section#Heading]]`
  comments where appropriate.
- Test specs live in `lat.md/`; optional frontmatter
  `lat: { require-code-mention: true }` requires each leaf section to be
  referenced by an `@lat:` comment in test code.
- Run `bun run lat:check` after edits. Fix validation errors; do not weaken
  checks or delete sections just to make `lat check` pass.

## Plugins and generated files

- Do not write a plugin that imports `@opencode-ai/plugin`: OpenCode 2 rejects
  it and every `lat_*` tool disappears. pzz writes
  `.opencode/plugins/lat.ts` using `@opencode/plugin` + `Plugin.define`;
  `pzz init` replaces the OpenCode 1 plugin that `lat init` generates.
- Do not edit generated `lat-md` skill files or lat's generated block in
  `AGENTS.md`; it is owned by lat tooling and may be replaced by a later
  `lat init`. Project guidance belongs in `lat.md/`.
