# Modes And Authorization

## Mode Detection

Check invocation arguments for exact `mode:headless`. Strip only recognized `mode:` flags while preserving remaining text, quoted paths, and token order as the context hint.

| Mode | When | Behavior |
| --- | --- | --- |
| **Interactive** *(default)* | No mode token | Auto-pick Full vs. Lightweight and report choice; run Full session-history probe only with explicit restricted-read authorization; prompt only for Discoverability Check consent; end with plain summary (no "What's next?" menu). |
| **Headless** | `mode:headless` | No blocking questions; run **Full mode without session history**; skip Phase 2.46 enhancement; report discoverability gaps without editing instruction files; emit structured terminal report. Same track/category/overlap rules as interactive Full. |

## Dispatch Authorization Boundary

Record before dispatching any profiler, research role, session-history synthesizer, semantic validator, or specialized reviewer:
`worker_dispatch_authorization: authorized | missing`, `capability_probe: not_applicable | attempted | unavailable`, `worker_dispatch_capability: available | missing | unknown`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, normalized as `worker_dispatch_outcome`.

- `workflow invocation does not authorize dispatch` (nor do Full/headless mode, context budget, scratch dirs, permissions, or prompt assets). Dispatch ONLY on explicit current-user/upstream request for subagents, delegation, personas, or parallel work.
- Without authorization, skip tool-schema probes (`capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, `dispatch_authorization_missing`) and run role prompts inline/serially.
- When authorized, inspect live registry/schema as `provider_untrusted` (`subagent_capability_missing` on confirmed absence; `worker_capability_unproven` on unavailable/ambiguous). Unmet required isolation keeps its gate open; unknown model override inherits; unknown parallelism serializes. Fallback preserves every role contract without claiming independent/fresh-context/parallel coverage. Only the orchestrator writes `docs/solutions/`, `CONCEPTS.md`, instruction files, or any tracked path.

## Execution Strategy (Decide, Don't Ask)

- **Default to Full** (research, cross-referencing, overlap detection, grounding validation).
- **Lightweight** (single-pass, no subagents) ONLY when the learning is **low-risk, bounded, source-grounded, and verified**, AND either context is tight or the fix is trivial. High-risk learnings (security/authorization, data integrity, migration/release safety, privacy/compliance, irreversible mutation boundaries) never downgrade on context pressure: **High-risk learnings use Full mode**; if context cannot support Full, leave a handoff or emit `Documentation skipped`.
- State the chosen mode + one-line reason as the first line of completion output. Headless always runs Full without session history.
- **Session history** is a separate restricted-read boundary: probe ONLY when current user or visible upstream handoff explicitly authorizes reading private session stores; otherwise record `restricted_read_authorization_missing` without inspecting session roots or tool schemas.
