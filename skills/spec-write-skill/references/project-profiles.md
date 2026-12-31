# Project Profiles

Read only when target-repo rules, governance, catalog, or source/runtime generators affect the patch. Discovery order: (1) `AGENTS.md`/`CLAUDE.md`/project rules → (2) canonical Skill source root → (3) governance/catalog generator → (4) tests/logs/runtime as drift evidence only (`preview-only` if owner unresolved).

- **`spec-first` profile:** source `skills/<skill-name>/`, delivery governance `src/cli/contracts/dual-host-governance/skills-governance.json`, Claude command metadata `templates/claude/commands/spec/`, read-only generated catalog `docs/catalog/runtime-capabilities.md` (`npm run docs:runtime-catalog`), generated host runtimes `.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`, `.dsh/skills/`, `.dsh/spec-first/` (`spec-first init`). Update source/governance + tests/docs/`CHANGELOG.md` first.
- **Non-`spec-first` projects:** follow only target-repo rules; never invent spec-first governance/catalog/runtime files unless explicitly requested.
- **Multiple projects/sources:** single mutation target per invocation—list candidates separately, never batch apply, ask user to pick owner or stay `validate-only`.
