# 0017 - Remove deepsec from the pzz toolbox

- Status: accepted
- Date: 2026-12-26

## Context

Deepsec (ADR 0005) was added as an AI-powered security scanner with a vendored
skill and a `.deepsec/` scaffold. Its AI review stages consume model quota
(the model backend can be configured, but the tool is not a local, dependency
free verification check) and it brings a separate Node.js/pnpm workspace,
credentials and onboarding. The user decided it is not needed in the pzz
toolbox; the audit workflow stays focused on Tear and TLA-ts (ADR 0016), with
security review left as an explicit out-of-scope action.

## Decision

- Remove the vendored deepsec skill (`skills/pzz-deepsec/` and its dogfood copy
  `.agents/skills/pzz-deepsec/`), its licence assets (`assets/deepsec/`), the
  scaffold helper (`scripts/lib/deepsec.ts`) and `DEEPSEC_VERSION` from
  `scripts/lib/versions.ts`.
- Remove the `scaffold-deepsec` init action and `pzz-deepsec` from the skill
  list. `pzz init` no longer scaffolds `.deepsec/` and the Vite+ generated
  config no longer ignores `.deepsec/**`.
- Add legacy cleanup: when a target still has a pzz-owned
  `.agents/skills/pzz-deepsec/SKILL.md` (frontmatter `name: pzz-deepsec` and
  upstream/scaffold markers), `pzz init` removes that skill directory through a
  `remove-legacy-deepsec-skill` action, analogous to the former `pzz-logo`
  cleanup. A user-authored skill with that name is left alone.
- Never delete an existing `.deepsec/` workspace or user data; only stop
  creating and referencing the scaffold. Existing Vite+ configs are not
  rewritten, so any previously generated `.deepsec/**` ignore stays harmless.
- Remove deepsec rows/rules from the managed `AGENTS.md` notice, README,
  CONTRIBUTING, GLOSSARY, skills and tests, and record the supersession in ADR
  0005. No tool-selection flag is added: the toolbox still installs everything
  (ADR 0012), now with `pzz-audit`.

## Consequences

- `pzz init` no longer requires `npx` for a deepsec scaffold; `npx` remains
  needed only for the TLA-ts CLI. No deepsec dependency, licence or asset ships
  in the package.
- Projects upgrading keep their `.deepsec/` directory and findings; only the
  former pzz-owned skill is cleaned up and new notices/docs stop mentioning
  deepsec.
- The toolbox has ten skills again after removing one and adding `pzz-audit`
  (ADR 0016). Tests cover the skill list, removal of deepsec assets/code,
  legacy skill cleanup, the updated notice and the generated Vite+ ignore list.
