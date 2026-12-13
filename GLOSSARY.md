# Glossary

- **pzz package**: the `@bc1pzzfnxl/pzz` npm package, installed as a project devDependency or run with `bunx @bc1pzzfnxl/pzz`.
- **pzz setup**: the command that adds `pzz` to a project's devDependencies, wires the `pzz:*` scripts and installs or refreshes the `pzz-init` and `pzz-logo` skills.
- **pzz update**: `bun run pzz:update`, which runs `bun add -d @bc1pzzfnxl/pzz@latest` then `pzz setup` in the target project, so a minor or major release lands even when the caret range is older and the package-owned skills are refreshed.
- **pzz init**: the per-repo setup that adds portless, `lat.md`, env.style and project logos to an existing project.
- **Target repo**: the existing project `pzz init` runs in. It must have a `package.json`.
- **Init plan**: the ordered actions `pzz init` prints before applying: git init, dependencies, scripts, config patch, lat plugin, logos and `AGENTS.md`.
- **Env.style patch**: the magicast edit of `next.config.*`, `vite.config.*` or `astro.config.*` that adds env.style. When the config is ambiguous or unsupported, `pzz init` prints the snippet instead of writing.
- **Lat plugin**: the `.opencode/plugins/lat.ts` file `pzz init` writes. It is an OpenCode 2 plugin (`@opencode/plugin`, `Plugin.define`) that exposes the lat.md CLI as six tools, replacing the V1 file `lat init` generates.
- **Agent skills config**: the `docs/agents/` files read by the Matt Pocock engineering skills: issue tracker, triage labels and domain docs.
- **Logo badge**: the square SVG with the double-Z mark and the `PZZ` / `PZZ-<project>` name below (one line, or two for long names), on the palette tile.
- **Logo mark**: the badge without the name; used as the favicon and small header asset.
- **Logo style**: the default badge (double-Z mark on the cobalt tile, full `PZZ` / `PZZ-<project>` name in OpenMono Bold below; tile color per project via `--palette`, default `tile`), or `soft` (Allo Bold) / `pixel` (Geist Pixel Square) with `--style`.
- **pzz-init skill**: the project-local skill installed by `pzz setup` in `.agents/skills/` that lets an agent run `pzz:init` end to end.
- **pzz-logo skill**: the project-local skill installed by `pzz setup` in `.agents/skills/` to teach agents `pzz:logo`.
- **Palette**: the background, mark and project-name colors used by a logo.
- **Harness**: an agent tool, such as OpenCode, Codex or Cursor, that loads skills.
