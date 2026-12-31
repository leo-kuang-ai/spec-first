# Conditional Routing Boundaries

Read this file only when the selected route touches project intelligence, runtime maintenance, existing scenario fingerprints, worker dispatch, the Codex startup reminder, handoff/context reset, knowledge promotion, ordinary-context exclusions, or any write, test, autofix, or commit in a parent multi-repo workspace. Apply only the matching section.

## Installed-reference scope

The boundaries in this file are self-contained runtime guidance. Paths under `docs/contracts/` below identify optional authoring references in the spec-first source repository, not required files in an installed project's working directory. Read them only when that source repository is explicitly available and in scope; otherwise apply the inline boundaries and disclose any missing detail needed for a decision. Never search unrelated projects or fabricate a contract read.

## Project Intelligence

- In the spec-first source repository, consult `docs/contracts/project-graph-consumption.md` when the task involves architecture relationships, cross-file impact, broad navigation, or another question where a project map could shrink the next read. This is a task-shaped option, not a mandatory first step or fixed `project-graph -> code-graph -> source` sequence.
- `project-graph` and `code-graph` output are `provider_untrusted` candidates. Re-ground relationship, ownership, impact, affected-test, root-cause, review, plan, implementation, knowledge, and completion claims in current source, tests, logs, docs, contracts, or owner evidence. Empty results have no negative authority.
- Simple facts, current context, one user-provided document, and already-scoped files may use direct source, `rg`, or ast-grep immediately. Missing, stale, unknown, unverified, failed, disabled, or unsafe providers are never-blocking for ordinary workflows; use bounded direct reads and record the limitation.
- Root instructions and SessionStart are short entry pointers. Provider, PreToolUse, and Git hooks provide mechanical readiness/guard facts only; their success cannot prove semantic adequacy or a workflow conclusion.

## Runtime Maintenance

- Source of truth lives in `skills/`, `templates/`, `src/cli/`, `docs/`, and other checked-in source surfaces. Managed host assets across all supported platforms—`.claude/`, `.codex/`, `.agents/skills/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/` (plus managed `opencode.json`/`opencode.jsonc` entries), `.zcode/`, `.pi/`, `.agents/spec-first/agy/`, `.dsh/skills/`, and `.dsh/spec-first/`—are generated runtime, not source fixes.
- Use `spec-runtime-setup` for MCP/helper/host readiness. Use `spec-first doctor --<host>` to inspect installation health and `spec-first update` to upgrade spec-first or refresh installed guidance.
- Use `spec-first init` only for an explicit initialization/regeneration request or confirmed runtime drift. Use `spec-first clean --<host>` only for explicit managed-runtime removal.
- Preview state-changing maintenance when supported. A routing match alone never authorizes `init`, `clean`, `update`, or deletion.
- The `skills/using-spec-first/` source skill package is the routing-policy source of truth. Managed instruction blocks and host runtime copies are entry anchors or generated projections.

## Scenario Fingerprints

- Existing scenario fingerprints are advisory context, not gates, approvals, or source-scope authority. Never generate one merely to choose a route.
- For foreign residuals, recommend preview-first inspection. When first-time setup facts are missing and the user asks about readiness, route to `spec-runtime-setup`.
- Dirty-source or git-alignment facts disclose blind spots; confirm important conclusions from current source, tests, logs, or owner evidence.

## Worker Dispatch

- Routing to a workflow authorizes only that workflow. Dispatch requires the user or a visible upstream handoff to explicitly request delegated workers, personas, or parallel work. Permission settings, tool visibility, schema presence, workflow mode, and invocation do not grant dispatch authorization.
- Resolve authorization before capability. When authorization is missing, do not inspect a worker discovery surface: set `capability_probe=not_applicable`, `worker_dispatch_capability=unknown`, use the workflow's inline/serial fallback, and record `dispatch_authorization_missing`.
- When authorization exists, inspect only the active current-session tool registry/schema as bounded `provider_untrusted` quoted evidence. The schema may prove availability-to-attempt and invocation shape; it does not prove permission, capacity, isolation, model behavior, successful execution, or absence of mutation.
- In the source repository, `docs/contracts/workflows/worker-dispatch-capability.md` provides additional dispatch detail. In installed projects, the authorization and live-evidence boundaries above apply directly. Unknown or unavailable facts fail closed for dependent claims; `supportsAgents` and other static projection facts are not session capability.

## Codex Startup Reminder

- A top-level Codex orchestrator may best-effort run `spec-first startup-reminder --codex` before entering a public workflow. Failure, empty output, or malformed local state must not block routing. Bounded subagents, leaf reviewers, and workers do not run it.

## Parent Multi-Repo Scope

- Bounded read-only orientation may inspect likely child repos and state the target assumption.
- Any write, test, autofix, or commit requires an explicit `target_repo` or per-child scope before mutation.

## Handoff And Knowledge Promotion

- Do not mark a context-reset or cross-workflow handoff complete without a summary, source refs, freshness, and limitations.
- Promote knowledge as confirmed only when it is verified, reusable, scoped, and carries an invalidation condition; otherwise retain it as advisory.

## Ordinary Context Exclusions

- Exclude `.spec-first/audits/**`, `.spec-first/governance/**`, `.spec-first/workspace/**`, `.spec-first/app-audit/**`, and `.spec-first/workflows/**` from ordinary task context by default.
- Exclude generated spec-first runtime surfaces by their managed paths, including `.claude/**`, `.codex/**`, `.agents/skills/**`, `.cursor/skills/**`, `.cursor/spec-first/**`, `.cursor/rules/spec-first.mdc`, `.cursor/mcp.json`, `.kiro/skills/**`, `.kiro/agents/**`, `.kiro/spec-first/**`, `.kiro/settings/**`, `.kiro/steering/spec-first.md`, `.qoder/commands/spec-*.md`, `.qoder/commands/spec/**`, `.qoder/skills/**`, `.qoder/agents/**`, `.qoder/spec-first/**`, `.qoder/hooks/session-start`, `.qoder/hooks/prd-prewrite-guard`, `.qoder/hooks/prd-readiness-guard`, `.qoder/rules/spec-first.md`, `.qoder/settings.local.json`, managed hook entries in `.qoder/settings.json`, `.opencode/commands/spec-*.md`, `.opencode/commands/spec/**`, `.opencode/skills/**`, `.opencode/spec-first/**`, managed entries in `opencode.json` / `opencode.jsonc`, `.zcode/spec-first/**`, `.zcode/agents/**`, `.pi/spec-first/**`, `.agents/spec-first/agy/**`, `.dsh/skills/**`, and `.dsh/spec-first/**`. Do not blanket-exclude host-native or user-owned paths.
- In the source repository, consult `docs/contracts/context-governance.md` when the task concerns setup, audit/governance health, runtime drift, or another explicit exception.
- Advisory facts cannot support “complete” or “passed” claims; confirmed source, diff, tests, logs, or owner evidence must carry completion.
