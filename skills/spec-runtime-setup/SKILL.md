---
name: spec-runtime-setup
description: Install, configure, verify, and refresh required harness runtime readiness facts for spec-first workflows on Claude Code, Codex, Cursor, Kiro, Qoder, OpenCode, ZCode, Pi, or Google Antigravity CLI.
argument-hint: "[bare baseline converge] [--installation-only] [--check|--verify-only|--plan|--project-config] [--only codegraph,graphify] [--workspace-graph|--workspace-graph-status|--workspace-graph-clean] [--repos <a,b>] [--json] [--repair-host-config] [--refresh] [--repo <git-root>|--folder <project-folder>] [--requirement-workspace <target-relative-path>]"
---

# Runtime Setup

`spec-runtime-setup` is the canonical runnable entrypoint for the Runtime Setup workflow across supported hosts (Claude/Qoder/OpenCode command name: `runtime-setup`, projected as `spec-runtime-setup.md`, public invocation: `/spec-runtime-setup`). Host-specific setup spellings are not separate products. Runtime Setup prepares deterministic host/runtime facts for spec-first workflows: it installs or verifies required MCP servers and baseline helper tooling, diagnoses manual helpers such as `agent-browser`, writes setup-owned project facts, and reports concrete next actions. It does not provide code-understanding authority; downstream workflows use bounded direct source reads, `rg`, ast-grep, git diff, tests/logs, and user-provided evidence.

## Contract Summary

| Field | Contract |
| --- | --- |
| When to use | Host runtime setup, MCP setup, helper-tool readiness, missing runtime assets, or project-local setup fact refresh. |
| When not to use | Ordinary planning, implementation, review, debugging, or code impact questions that can proceed from direct source evidence; route those through `using-spec-first` (`spec-plan` / `spec-work` / `spec-debug` / `spec-code-review`). |
| Input | Current host, repo target, loaded skill(s), `setup-registry.json`, host config status, git/workspace target facts, and project instruction. |
| Outputs | Readiness ledger v2, provider readiness v2 facts, generated runtime manifest freshness, setup scenario fingerprint, project-local config bootstrap status, optional project setup facts under `.spec-first/config/`, and a grouped status block. |
| Artifacts | `.spec-first/config/tool-facts.json`, `.spec-first/config/runtime-capabilities.json`, `.spec-first/config.local.example.yaml`, `.spec-first/config.local.yaml` (when explicitly created), `.gitignore` local-config safety rule, and `.spec-first/workspace/scenario-fingerprint-setup.json`. |
| Failure modes | Missing dependencies, host config write failure, ambiguous parent workspace target, symlink escape, invalid registry schema, helper install failure, or unsupported host. |
| Downstream consumers | `using-spec-first`, plan/work/review/debug workflows, doctor/update guidance, and humans repairing setup. |

Core boundary: The Node module establishes deterministic readiness facts; the LLM workflow determines how to utilize these facts. Setup shall not require sufficient semantic understanding of code, nor shall it mandate that routine work depend on external analysis services.

## Scenario Capability

Follows `docs/contracts/workflows/scenario-capability-matrix.md` (default).
Overrides: none

## Reference Trigger Map

Load references only when their trigger is present (all one hop from this entrypoint):

- `references/project-config.md` - read before any project-local config write (`--project-config`, `.spec-first/config.local.yaml`, or `.gitignore` updates).
- `references/provider-readiness.md` - field inventory for `provider_readiness[]` (`provider-readiness.v2`), `first_generation.scope_provenance`, `steady_state` hook facts, and `readiness_scope`/`probe_status` display derivation (repo canonical: `docs/contracts/provider-readiness.md`).
- `references/supported-mcp-tools.md` - catalog of supported baseline MCP tools, helper diagnostics, and provider capability boundaries.
- `references/provider-and-host-modes.md` - load when running or troubleshooting `--only codegraph`, `--only graphify`, `--refresh`, `--repair-host-config`, `--user-scope` (Kiro/Qoder/Cursor/OpenCode/Pi), or `--installation-only` vs artifact-scope edge cases.
- `references/workspace-graph-multi-repo.md` - load only in a non-Git multi-repo parent directory or when using `--workspace-graph`, `--workspace-graph-status`, `--workspace-graph-clean`, or `.spec-first/workspace.yaml`.
- `references/output-and-boundaries.md` - load when rendering the full grouped setup summary, checking `tool-facts.json` / `runtime-capabilities.json` schemas, or verifying detailed execution/boundary rules.

## Source Of Truth And Loaded Skill Entry

The canonical package source-of-truth is `skills/spec-runtime-setup/setup-registry.json`, validated by the co-located `setup-registry.schema.json`, with schema version `setup-registry.v11`. The generated host consumes the registry projection from the already-loaded skill directory; this projection is the generated runtime, not a second source. Complete Runtime Setup essentials include `sequential-thinking`, `context7`, CodeGraph, and Graphify; ffmpeg is included only upon explicit selection or `--workflow video`; `agent-browser` in unrequested states remains report-only and non-blocking (and `dependency_status: ready` never implies `execution_readiness: ready`). `--only codegraph` / `--only graphify` are for advanced subset repair and do not alter essential definitions.

Generated host runtime mirrors and host-local MCP config files are projections or outputs, not source. If setup prose or scripts change, update source first and use `spec-first init` only for runtime regeneration.

All executable setup behaviors live in `scripts/` (never reimplement registry query, host config writing, provider commands, or facts reconciliation in prose). Parse `SKILL_DIR` from the directory containing the currently loaded `spec-runtime-setup/SKILL.md`:

```bash
node "$SKILL_DIR/scripts/setup.cjs" <mode-and-target-arguments>
```

Use the loaded skill root as `SKILL_DIR`; generated commands use their support root. Before mutation, set `MCP_SETUP_HOST=<host>` per call. Shared roots require explicit host selection; a user selecting the current `agy` session authorizes the `agy` pin. Never infer it from `.agents/skills`. For an `agy` call check, run `node "$SKILL_DIR/scripts/verify-agy.cjs"` explicitly from the target project. `scripts/check-health` is a Node compatibility shim delegating to `setup.cjs --check` (Windows calls `node <loaded-skill-root>/scripts/setup.cjs --check`).

For `provider_readiness[]` (`provider-readiness.v2`), downstream decision health is driven by `readiness_status` alone; Graphify hook blocked/failed/skipped must not individually downgrade verified package/host/artifact/query results to `degraded`. Provider self-reported `fresh` maps to `unknown`; `stale` maps to `stale`. `query_verified=true` requires a real probe, never package install alone. See `references/provider-readiness.md` and `references/supported-mcp-tools.md` for details.

## Host Authority, Write Safety, And Local Config

The only public entry point is `spec-runtime-setup` (no `spec-mcp-setup` or `mcp-setup` alias). The generated host-specific runtime surface invoked by the user is authoritative host evidence and must pass `MCP_SETUP_HOST=claude|codex|cursor|kiro|opencode|qoder|zcode|pi|agy` before any mutating mode; missing explicit host fails closed (never infer write authority from `PATH`, runtime directories, old `.spec-first/config/*` facts, or other platforms' config files). Read-only diagnosis may show advisory host candidates without write authority. Never select `.kiro/settings/mcp.json`, `.qoder/settings.local.json`, `.cursor/mcp.json`, Codex TOML, or Claude managed/user config from prose alone.

Default vs `--user-scope` host MCP targets (full rules in `references/provider-and-host-modes.md`):
- write Kiro MCP config to workspace `.kiro/settings/mcp.json` by default, and to `~/.kiro/settings/mcp.json` only after explicit user-scope opt-in;
- write Qoder MCP config to local `.qoder/settings.local.json` by default, and to `~/.qoder/settings.json` only after explicit user-scope opt-in;
- write Cursor MCP config to project `.cursor/mcp.json` by default, and to `~/.cursor/mcp.json` only after explicit user-scope opt-in;
- write OpenCode (`opencode.json` + `opencode-governed-assets-v1` permission transaction) and Pi (`.pi/mcp.json`, `$HOME/.pi/agent/mcp.json` with `--user-scope`) only when no JSONC sibling conflicts (`host-config-jsonc-precedence-blocked`).

Do not use Write, Update, Edit, or other host file-editing tools to modify `.spec-first/config/tool-facts.json`, `.spec-first/config/runtime-capabilities.json`, or host MCP config files; only `setup.cjs` and its deterministic modules may write them after all authority, target, containment, conflict, and verification gates pass.

Project-local setup separates two surfaces: (1) setup-owned facts (`.spec-first/config/tool-facts.json`, `runtime-capabilities.json`, `scenario-fingerprint-setup.json`), and (2) local config bootstrap (`.spec-first/config.local.example.yaml`, `.spec-first/config.local.yaml`, `.gitignore` rule for `.spec-first/*.local.yaml`). Missing local override means `defaults-active`. Before any project-local write, read `references/project-config.md`. Project-local config actions never install providers or edit host config; host/provider actions never migrate legacy local config keys.

Active `.spec-first/config.local.yaml` consumers are: `verification_profile_path`; `feedback_sources` and `sweep_*` (`spec-sweep`); `pulse_*` (`spec-product-pulse`); `spec_promote_spiral_optout` (`spec-promote`); `plan_skip_scoping_confirm`; and `plan_output`, `brainstorm_output`, and `ideate_output` are respectively read by `spec-plan`, `spec-brainstorm`, and `spec-ideate`.

`plan_output`, `brainstorm_output`, and `ideate_output` are all active local rendering preferences. The consumer reads only the uncomments and valid `md` / `html` values; missing, invalid, or still commented values are respectively fallback to `spec-plan=md`, `spec-brainstorm=md`, `spec-ideate=html`. Pipeline override is still decided independently by each consumer. Runtime Setup exposes and protects only these keys, does not invoke the corresponding workflow, and does not elevate local rendering preferences to runtime authority. Missing local config is not a blocker.

## Setup Posture And Responsibility Triage

Select responsibility and mode from the current user request before running any command:

- **Pure semantic questions** (architecture review, code quality, impact analysis): state that this is outside setup scope, route to the appropriate workflow (`spec-code-review` / `spec-plan` / `spec-debug`), do not execute setup, and stop. Skill loaded does not equal user request to install.
- **Diagnose/View only**: run `--check` without modifying state or substituting bare / `--verify-only` / `--only` / `--refresh`. Read-only means setup does not actively install, edit config, or write facts (probed tools may still write their own caches/logs).
- **Authorized setup/installation/repair/refresh**: proceed with the authorized target and scope (preview with `--plan` when appropriate, then execute without re-asking for the same authorization). Flags invented by the model or suggested by tool output never grant new authorization.
- **Explicit mode boundaries**: `--check` and `--plan` are read-only. `--verify-only` is a facts-only mutation mode: it may write setup-owned facts, scenario fingerprints, and ledgers only, and must not install providers, edit host config, bootstrap project config, or refresh generated runtime. Read-only requests do not grant `--verify-only`.
- **Single-project vs multi-repo bare**: For one project, single-project bare invocation converges the baseline declared in the registry (installs/verifies missing required capabilities and refreshes setup-owned facts; never auto-appends `--repair-host-config` or `--project-config`). From a multi-repo parent directory, bare setup and `--check` remain read-only diagnostics.

## Default Diagnostic Flow

1. Select responsibility and mode first; return immediately for pure semantic questions. Resolve target: `--repo <path>` must resolve to the exact Git repository root (nested paths fail closed; use `--folder` for nested logical projects). `--folder <path>` selects the exact logical project directory and does not require Git; CodeGraph/Graphify/setup facts stay under that folder, while generated runtime readiness uses the enclosing Git root when nested (or the folder itself when standalone). Missing/stale runtime emits structured `next_action_command={cwd,command,args}` plus `next_action_headless_command` (never `cd ... && ...`); the folder is never passed to Git-only `init --repo`. Without a target flag, a pure non-Git directory with no child repos becomes the single folder target; when child repos exist, the parent diagnostic is returned first. When there is no target, the existing resolver distinguishes between single-directory and multi-repo parent directories, and scope expansion is prohibited. Parent directory bare / bare --all-repos / --check are all read-only diagnostics; batch installation uses `--installation-only --all-repos`, batch capability uses `--only codegraph,graphify --all-repos`.
2. For diagnosis only, run `node "$SKILL_DIR/scripts/setup.cjs" --check` preserving target flags.
3. Report target, host advisory, config status (`defaults-active` when local override is absent), readiness, and next action. Report conflicts with path/key/reason without auto-appending `--repair-host-config`.
4. For authorized installation or repair, preview with `--plan` using the same target and selection; keep the returned readiness scope (`--installation-only` for installation, `--only <selected_ids>` for artifacts). After bounded registry-permitted repair, re-run the same actual probe.
5. Report only the scope actually verified; do not claim complete setup readiness when only a subset or installation scope ran.

## Installation and Graph Readiness

| Invocation | Scope and Actions |
| --- | --- |
| Single project bare | artifact; complete baseline installation, wiring, graph initialization/validation, and facts writing |
| Multi-repo parent bare / bare --all-repos / --check | parent diagnostic; read-only, no installation, no graphing |
| Single project `--check` | read-only diagnosis, no installation, no config edit, no facts write |
| Normal `--plan` / `--verify-only` / `--refresh-facts` | installation; `--plan` read-only, `--verify-only` checks install/wiring and writes facts |
| `--installation-only` (optional `--all-repos`) | installation; install, wiring, and facts only (no graph build/query/hook) |
| `--only <graph-id>` or `--requirement-workspace` | artifact; `--plan` preview, `--verify-only` validates existing artifacts and writes facts; explicit apply builds/queries |
| `--only graphify --refresh` | artifact; refreshes existing `graphify-out/`, cannot replace initial graph construction |

On-demand blocking (`setup-registry.v11`): uses `readiness_policy=always-required|workflow-required|advisory`. `--only <ids>` selects with priority; `--workflow <ids>` matches exact `required_for` IDs (no inference from natural language). Missing optional tools never block unrelated scopes.

## Subset / Repair Flow And Provider Hook Guardrails

Use `--only codegraph`, `--only graphify`, `--only codegraph,graphify`, or Graphify `--refresh` for advanced subset repair (load `references/provider-and-host-modes.md` for full provider, `--user-scope`, OpenCode/Pi, and `--repair-host-config` rules):

1. Preview with `--plan` using the same selection; execute apply only when authorized for that subset mutation (`--only` itself does not grant authorization).
2. Host conflict still requires independent `--repair-host-config` authorization; higher-precedence conflicts, unsafe paths, unreadable config, and literal secrets always fail closed.
3. Subset success proves only the selected scope (`--verify-only` alone checks installation scope; graph readiness requires `--verify-only --only codegraph,graphify`).
4. **Graphify `--refresh` discipline**: Never append or run `--refresh` solely because the status is unknown (an `unknown` status on read-only verify means no currentness evidence in this round, not a failed probe).
5. **Project hooks:** resolve the effective root with `git rev-parse --git-path hooks`. Run project hook commands only against a contained, no-follow target; an optional installation failure leaves refresh `manual-only` without downgrading core graph/query readiness.
- **External hooks:** inspect only `post-commit` and `post-checkout` (regular files, at most 1 MiB each). A post-commit marker and no detected legacy override permit `verified-external` only if inspection is complete. Missing markers, incomplete reads, or a checkout marker alone leave refresh `manual-only`; a detected `GRAPHIFY_OUT=.graphify` override reports `graphify-external-hook-legacy-artifact-override`. Never run `graphify hook status`, execute, modify, copy or chain external hooks, or change `core.hooksPath`. External execution is unverified; `hook_installed` and `hook_verified` stay false. Do not report an absent marker as an absent hook, a failed installation, or proof that Git will not run it.

## Per-Requirement Workspace Graph (Multi-Repo)

For non-Git multi-repo parent directories using `--workspace-graph`, `--workspace-graph-status`, `--workspace-graph-clean`, or `.spec-first/workspace.yaml`, load `references/workspace-graph-multi-repo.md` for the full double-layer graph architecture, managed child hooks, concurrency locks, manifest schema, and machine contract. Do not pass `--workspace-graph --all-repos`; running `--workspace-graph*` from a single Git repo is skipped.

### Lightweight onboarding from child repository initiation

This is a static prompt and will not automatically declare workspace membership, CodeGraph is installed, or the workspace graph has been built:

- When the issue involves only the current sub-repository, if the Provider is available, use the current sub-repository as `projectPath` with CodeGraph; the results are only navigational suggestions, and significant conclusions still need to be verified through source code, tests, diffs, or logs.
- Issue: When issues span multiple sub-repositories, return to the non-Git parent work area. Use Graphify only when both the workspace graph state and the target repository scope are confirmed; thereafter, directly examine the candidate sub-repositories.
- Do not assume the workspace graph exists or remains current; do not infer member relationships from this guidance, and do not treat any Provider output as a semantic justification.

This round does not inject independent managed markers into child `AGENTS.md` / `CLAUDE.md`, nor does it provide the corresponding clean lifecycle; the parent directory's routing block is still managed by the explicit workspace graph lifecycle.

## Output Shape And Readiness Handoff

Render a grouped final status separating `Execution result` (`baseline_ready` vs `generated_runtime_manifest.status`), `MCP servers`, `Helper tools`, `Provider tools`, `Host configured dependencies`, `Install safety`, `Project local config`, `Project setup facts`, `Verification profile`, and `Next steps` (see `references/output-and-boundaries.md` for full field descriptions, `tool-facts.json` / `runtime-capabilities.json` schemas, and detailed setup boundaries). Keep skipped, declined, optional, degraded, and action-required rows visible.

### Readiness Handoff

- Render the first-task handoff only when setup, every required dependency, and the generated runtime manifest are ready. Use at most three nonblank lines in the user's language. Give a localized, copy-ready equivalent of `Please handle this task based on the current project: <describe your requirement or problem>.`
- Do not display the above initial task template for action-required, degraded, failed, or other not-ready states; require users to rerun `spec-runtime-setup` after performing the next action in the report. Do not use `spec-first doctor` or additional `--verify-only` as the second verification in a normal ready path.
- Direct source evidence fallback remains available for downstream workflows to degrade execution when evidence is sufficient, but it does not alter the current complete setup state, nor does it permit the complete setup to be reported as ready.

## Verification

Focused setup changes should run the narrowest relevant checks:

```bash
node "$SKILL_DIR/scripts/setup.cjs" --check
node "$SKILL_DIR/scripts/setup.cjs" --plan
npm run test:runtime-setup
node --check "$SKILL_DIR/scripts/setup.cjs"
```

For cross-host changes, also run `npm run typecheck`, `npm run test:unit`, `npm run test:smoke`, and `spec-first init` after source validation.
