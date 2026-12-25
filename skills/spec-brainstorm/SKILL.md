---
name: spec-brainstorm
description: "Explore ideas into a requirements-only unified plan. Use to brainstorm, scope what to build, frame unfamiliar territory, or check product blindspots before planning. Not for implementation, debugging, or code review; use spec-pov for named external adoption verdicts."
argument-hint: "[feature idea or problem to explore] [output:html]"
---

# Brainstorm a Feature or Improvement

Use active host date when weighting sources and dating artifacts. Brainstorming answers **WHAT** to build via collaborative dialogue and precedes `spec-plan` (**HOW**).

**Invocation:** `[feature idea or problem to explore] [output:html]` (`<feature_description>` from host arguments; if empty, ask *"What would you like to explore? Please describe the feature, problem, or improvement you're thinking about."* and wait).

**Lightweight work ends in chat:** small, well-bounded, low-ambiguity requests return a concise chat result without a file, scout, approaches, or verifier (use durable route when uncertain; write a file only when downstream needs stable IDs or the user asks). Never deliver an adopt/switch/replace verdict on a named external candidate—route to `spec-pov` (`references/phase-0.md` 0.1c) even without repo context.

## Workflow Contract & Authority

- **Outputs & consumers:** concise chat decisions or a requirements-only unified plan (`docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan.<md|html>`) with `Goal Capsule` + `Product Contract`, scope, success criteria, blockers, and evidence limitations for `spec-plan`, `spec-doc-review`, and product owners.
- **Hard exits & authority:** unresolved product decisions, repo/doc ownership, unsupported claims, or work owned by planning/implementation/debugging/review. The current user is the sole human product confirmer (specialist evidence is never approval); scripts and providers supply advisory facts. No implementation, commit, or landing authority.

## Dispatch Authorization & Model Tiers

Record before any worker: `worker_dispatch_authorization: authorized | missing`, `capability_probe: not_applicable | attempted | unavailable`, `worker_dispatch_capability: available | missing | unknown`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, normalized as `worker_dispatch_outcome`.

- `workflow invocation does not authorize dispatch` (nor do tool visibility, permissions, tier, or source-search requests). Dispatch ONLY on explicit current-user/upstream request for subagents, delegation, personas, or parallel work. Without authority, skip probes (`capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, `dispatch_authorization_missing`) and run inline/serially. When authorized, inspect live registry/schema as `provider_untrusted` (`subagent_capability_missing` / `worker_capability_unproven`). Unmet isolation keeps its gate open; unknown override inherits; unknown parallelism serializes. Inline fallback never claims fresh-context or independent coverage.
- **Model tiers (never hardcoded):** read `references/model-tiers.md` when dispatching the Phase 1.1 scout, Phase 2.6 verifier, or opt-in Slack researcher.

## Execution Flow

Read each phase's reference before its work; load conditional refs only when relevant.

| Trigger | Required read |
| --- | --- |
| Before first question (incl. non-software) | `references/interaction-rules.md` |
| Before scope questions / carried decisions | `references/settled-decisions.md` |
| Phase 0.0 (first) | `references/output-mode.md` |
| Phases 0.1–0.3 | `references/phase-0.md` |
| Phase 1 | `references/dialogue.md` |
| Phases 2–2.6 | `references/approaches.md` (+ `references/synthesis-summary.md` before synthesis) |
| Phase 3 | `references/plan-write.md`, then `references/brainstorm-sections.md` + rendering ref |
| Phase 4 | `references/handoff.md` |

## Exit Boundaries

- `OUTPUT_FORMAT` is exclusive (`md` or `html`); LFG / `disable-model-invocation` force `md`. Rendering refs load at Phase 3 only.
- Software artifacts carry `artifact_contract: spec-unified-plan/v1`, `artifact_readiness: requirements-only`, `product_contract_source: spec-brainstorm`, `execution: code`, plus `status: active` ONLY for `OUTPUT_FORMAT=md` (no Goal Launch Block or Reader Index). Non-software outputs stay outside this contract.
- Keep visual decisions conversation-native (no code, no browser helper). Run Ready-for-Planning checks (`references/brainstorm-sections.md`) before declaring written/handing off; preserve source refs, limitations, blockers, and next question across pauses. Never edit `CONCEPTS.md`/ADRs—record qualified promotion candidates only.
