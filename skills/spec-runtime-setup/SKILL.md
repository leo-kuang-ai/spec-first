---
name: spec-runtime-setup
description: "Install, configure, verify, and refresh required harness runtime readiness facts for spec-first workflows on Claude Code, Codex, Cursor, Kiro, Qoder, OpenCode, ZCode, Pi, or Google Antigravity CLI."
argument-hint: "[bare baseline converge] [--installation-only] [--check|--verify-only|--plan|--project-config] [--only codegraph,graphify] [--workspace-graph|--workspace-graph-status|--workspace-graph-clean] [--repos <a,b>] [--json] [--repair-host-config] [--refresh] [--repo <git-root>|--folder <project-folder>] [--requirement-workspace <target-relative-path>]"
---

# Runtime Setup

Canonical runnable entrypoint (`spec-runtime-setup`, no `spec-mcp-setup` alias) preparing deterministic host/runtime facts, baseline MCP servers, helper diagnostics, and setup-owned project facts. It never provides semantic code-understanding authority.

**Invocation:** `[bare] [--installation-only] [--check|--verify-only|--plan|--project-config] [--only codegraph,graphify] [--workspace-graph|--workspace-graph-status|--workspace-graph-clean] [--repos <a,b>] [--json] [--repair-host-config] [--refresh] [--repo <git-root>|--folder <project-folder>] [--requirement-workspace <rel-path>]`.

## Contract Summary

- **When to use / not to use:** use for host runtime/MCP/helper readiness or setup-fact refresh; route pure semantic questions (architecture, review, debugging, impact) out via `using-spec-first` (`spec-plan`/`spec-work`/`spec-debug`/`spec-code-review`) without running setup (`Skill loaded does not equal user request to install`).
- **Scenario capability:** follows `docs/contracts/workflows/scenario-capability-matrix.md` (default; overrides: none).

## Source Of Truth & Entrypoint

The canonical package source-of-truth is `skills/spec-runtime-setup/setup-registry.json`, validated by the co-located `setup-registry.schema.json`, with schema version `setup-registry.v11`. The loaded skill's registry projection is generated runtime, not a second source. Generated host runtime mirrors and host-local MCP config files are projections or outputs, not source. Essentials: `sequential-thinking`, `context7`, CodeGraph, Graphify (`ffmpeg` only on explicit selection / `--workflow video`; `agent-browser` report-only/non-blocking).

Run all setup actions exclusively via `scripts/setup.cjs` (never hand-edit `.spec-first/config/tool-facts.json`, `runtime-capabilities.json`, or host MCP configs):
```bash
node "$SKILL_DIR/scripts/setup.cjs" <mode-and-target-arguments>
```
Set `MCP_SETUP_HOST=claude|codex|cursor|kiro|opencode|qoder|zcode|pi|agy` before any mutating mode (never infer from `PATH`, `.agents/skills`, or old facts; for `agy` verification run `node "$SKILL_DIR/scripts/verify-agy.cjs"`). `scripts/check-health` delegates to `setup.cjs --check`. Never select `.kiro/settings/mcp.json`, `.qoder/settings.local.json`, `.cursor/mcp.json`, Codex TOML, or Claude managed/user config from prose alone.

Default vs `--user-scope` host MCP targets (`references/provider-and-host-modes.md`):
- write Kiro MCP config to workspace `.kiro/settings/mcp.json` by default, and to `~/.kiro/settings/mcp.json` only after explicit user-scope opt-in;
- write Qoder MCP config to local `.qoder/settings.local.json` by default, and to `~/.qoder/settings.json` only after explicit user-scope opt-in;
- write Cursor MCP config to project `.cursor/mcp.json` by default, and to `~/.cursor/mcp.json` only after explicit user-scope opt-in;
- write OpenCode (`opencode.json` + `opencode-governed-assets-v1` permission transaction) and Pi (`.pi/mcp.json`, `$HOME/.pi/agent/mcp.json` with `--user-scope`) only when no JSONC sibling conflicts (`host-config-jsonc-precedence-blocked`).

For `provider_readiness[]` (`provider-readiness.v2`), decision health is driven by `readiness_status` alone; provider self-reported `fresh` maps to `unknown`, `stale` maps to `stale`, and `query_verified=true` requires a real probe.

## Reference Trigger Map (Load On Demand)

- `references/project-config.md` — before any `--project-config` / `.spec-first/config.local.yaml` / `.gitignore` write.
- `references/provider-readiness.md` — `provider-readiness.v2` fields, `first_generation.scope_provenance`, `steady_state`, display derivation.
- `references/supported-mcp-tools.md` — baseline MCP catalog, npm warmup/integrity, launcher boundaries, CodeGraph/Graphify identity & index evidence.
- `references/provider-and-host-modes.md` — `--only codegraph|graphify`, `--refresh`, `--repair-host-config`, `--user-scope` (Kiro/Qoder/Cursor/OpenCode/Pi), `--installation-only` vs artifact scope.
- `references/workspace-graph-multi-repo.md` — non-Git multi-repo parent dirs, `--workspace-graph*`, `.spec-first/workspace.yaml`.
- `references/output-and-boundaries.md` — grouped status output, `tool-facts.json`/`runtime-capabilities.json` schemas, do/do-not boundaries, runtime manifest refresh.

## Workflow Modes

- **Mode boundaries:** `--check` and `--plan` are read-only; `--verify-only` writes setup-owned facts/ledgers only (no installs, host edits, or runtime refresh; Read-only requests do not grant `--verify-only`). Single-project bare converges the baseline (never auto-appends `--repair-host-config` or `--project-config`); multi-repo parent bare / `--all-repos` / `--check` stay read-only diagnostics (batch uses `--installation-only --all-repos` or `--only codegraph,graphify --all-repos`).
- **Targets:** `--repo <path>` requires exact Git root; `--folder <path>` selects exact logical directory without Git. Never pass `--workspace-graph --all-repos`.
- **Local config:** Missing local config is not a blocker (`defaults-active`). Active `.spec-first/config.local.yaml` rendering keys (`plan_output`, `brainstorm_output`, `ideate_output`, non-commented `md`/`html` only) default to `spec-plan=md`, `spec-brainstorm=md`, `spec-ideate=html` (each consumer decides pipeline override independently).
- **Hooks & `--refresh`:** Never append or run `--refresh` solely because the status is unknown. Project hooks resolve via `git rev-parse --git-path hooks` (contained, no-follow; optional install failure → `manual-only`). External hooks: inspect only `post-commit`/`post-checkout` (`<=1 MiB`); never run `graphify hook status` or edit/chain external hooks (`GRAPHIFY_OUT=.graphify` → `graphify-external-hook-legacy-artifact-override`).
- **Verification:** `node "$SKILL_DIR/scripts/setup.cjs" --check`, `--plan`, `npm run test:runtime-setup`, `node --check "$SKILL_DIR/scripts/setup.cjs"`.

## Per-Requirement Workspace Graph (Multi-Repo)

For non-Git multi-repo parent directories using `--workspace-graph`, `--workspace-graph-status`, `--workspace-graph-clean`, or `.spec-first/workspace.yaml`, load `references/workspace-graph-multi-repo.md` (never pass `--workspace-graph --all-repos`; skipped in single Git repos). From child repos, treat parent workspace membership as unverified unless both workspace graph state and target scope are confirmed, and treat provider outputs as advisory navigation only.

### Readiness Handoff

Render the first-task handoff ONLY when setup, every required dependency, and `generated_runtime_manifest.status` are ready (never on degraded/action-required states, and direct source fallback never marks setup ready). Use at most three nonblank lines in the user's language, giving a localized copy-ready equivalent of `Please handle this task based on the current project: <describe your requirement or problem>.` without extra `spec-first doctor` or `--verify-only` checks on a normal ready path.
