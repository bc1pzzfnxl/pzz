# Glossary

- **pzz setup**: the command that clones pzz into `tools/pzz` and adds the `pzz:*` scripts to a project.
- **pzz update**: `bun run pzz:update`, which runs `git pull` in `tools/pzz` and reinstalls dependencies.
- **pzz init**: the per-repo setup that adds portless, `lat.md` and env.style to an existing project.
- **Target repo**: the existing project `pzz init` runs in. It must have a `package.json`.
- **Init plan**: the ordered actions `pzz init` prints before applying: git init, dependencies, scripts, config patch and `AGENTS.md`.
- **Env.style patch**: the magicast edit of `next.config.*` or `vite.config.*` that adds env.style. When the config is ambiguous or unsupported, `pzz init` prints the snippet instead of writing.
- **Agent skills config**: the `docs/agents/` files read by the Matt Pocock engineering skills: issue tracker, triage labels and domain docs.
- **Logo badge**: the square SVG with `pzz` centered and the project name below.
- **Logo mark**: the `pzz`-only SVG, without the project name.
- **Logo style**: `soft` (Allo Bold) or `pixel` (Geist Pixel Square).
- **pzz-logo skill**: the project-local skill installed by `pzz setup` in `.agents/skills/` to teach agents `pzz:logo`.
- **Palette**: the background, mark and project-name colors used by a logo.
- **Harness**: an agent tool, such as OpenCode, Codex or Cursor, that loads skills.
