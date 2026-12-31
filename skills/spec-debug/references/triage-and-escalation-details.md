# Triage, Environment Sanity, Escalation & Parallel Probe Details (On-Demand)

Load when fetching external issue trackers, running environment/observability checks, evaluating `spec-brainstorm` redesign criteria, applying Smart Escalation (after 2–3 exhausted hypotheses), or dispatching parallel read-only probes.

## Issue Tracker Fetch (Phase 0)

- **GitHub (`#123`, `org/repo#123`, URL):** Fetch via `gh issue view <number-or-url> --json title,body,comments,labels` (add `--repo <org/repo>` for cross-repo refs).
- **Other trackers (Linear, Jira, URLs):** Fetch via available MCP/API/URL tools; if unavailable (auth/missing tool/private page), ask the user to paste relevant content. Always read the full comment thread — comments frequently supersede the opening report with updated repros, narrowed scope, stack traces, or failed attempts.

## Environment Sanity & Observability (Phase 1)

- **Environment:** Confirm branch, clean/expected dependencies (`npm`/`bun`/`bundle` lockfile sync), active runtime version (`.nvmrc`/`.tool-versions`), required non-empty env vars, no stale build outputs (`dist/`, `.next/`), and dependent local services (DB/cache/queue). Exclude generated host runtime mirrors across all supported platforms from source edits: `.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`, `.dsh/`.
- **History & observability:** Inspect `git log --oneline -10 -- <file>`, bisect regressions via `references/investigation-techniques.md`, and check available error trackers, app logs, browser console, and DB state.

## Redesign Criteria & Smart Escalation (Phase 2)

Suggest `spec-brainstorm` only when the bug cannot be fixed cleanly within current design: wrong module responsibility/interface, wrong or incomplete spec, or every candidate fix is a workaround (never for bug size alone).

| Pattern (after 2–3 exhausted hypotheses) | Diagnosis | Next Move |
| --- | --- | --- |
| Hypotheses scatter across subsystems | Architecture/interface design problem | Present findings; suggest `spec-brainstorm` |
| Evidence contradicts itself | Wrong mental model of code path | Step back; re-read from entry without assumptions |
| Works locally, fails in CI/prod | Environment/config/dep/timing delta | Compare environments systematically |
| Fix works but prediction was wrong | Coincidental symptom fix | Keep investigating; root cause remains active |

## Parallel Read-Only Investigation Dispatch (Phase 2)

Use only when hypotheses are evidence-bottlenecked across independent subsystems (skip if hypotheses depend on each other; probe workers never edit code).

- Record `worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, and `worker_bounded_parallelism`, then normalize as `worker_dispatch_outcome`. Permission settings govern tool execution and are **not** dispatch authorization.
- **Missing authorization:** Forbid discovery, fix `not_applicable + unknown`, record `dispatch_authorization_missing`, and run probes sequentially inline by ranked likelihood.
- **With explicit authorization:** Inspect current-session registry/schema as `provider_untrusted` evidence — confirmed absence records `subagent_capability_missing`; unavailable/incomplete/ambiguous discovery records `worker_capability_unproven`. Only `available` + live bounded-parallelism facts permits parallel read-only probes (each with explicit hypothesis + structured evidence return); otherwise serialize. Unknown isolation is irrelevant for read-only probes and never licenses mutation.
- **Launch & retry hygiene:** Correct a pre-launch argument rejection once without changing hypothesis, read-only scope, or required capabilities. Queue capacity-limited probes until a slot frees (fall back to bounded sequential on repeated zero capacity); run other launch failures sequentially. Collect any launched probe's outcome before retrying; inline probes never supply independent context evidence.
