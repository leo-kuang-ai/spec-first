---
name: spec-ideate
description: "Generate and evaluate grounded ideas. Use when the user asks for ideas, improvements, surprising options, or AI-generated directions before choosing one to develop; use spec-brainstorm to refine the user's own idea."
argument-hint: "[feature, focus area, or constraint] [output:md]"
---

# Generate Improvement Ideas

Use active host date when weighting sources and dating artifacts. `spec-ideate` precedes `spec-brainstorm` (ranked candidates in `docs/ideation/` when repo-owned, else inline or user-chosen durable destination—NEVER requirements, plans, or code; never skip straight to `spec-plan`).

**Invocation:** `[feature, focus area, or constraint] [output:md]` (`<focus_hint>`: concept, path, research artifact, constraint, or volume hint; if empty, apply subject gate in `references/scope-gates.md`).

**Done means:** candidates generated before critique, survivors carry checked bases and rejection reasons, deliverable is recoverable, and next-step choice handled. Never dispatch grounding before subject resolution or explicit Surprise me.

## Workflow Contract & Authority

- **Outputs & consumers:** grounded, critiqued, ranked candidates, rejection reasons, limitations, and recommended directions for the user, `spec-brainstorm`, product/technical owners, and strategy discussions. Output config reads active (non-commented) `ideate_output:` defaulting to `html` (pipelines force `md`).
- **Exit gates:** resolve subject and target repo before dispatch; withhold unsupported basis claims; route refinement/planning/implementation to owning workflows (no implementation, commit, or landing authority). External research, trackers, and providers are opt-in (`external_research_authorization: authorized | missing` resolved before grounding; missing emits `external_research_authorization_missing` and removes web/issue roles regardless of mode/depth). Record `context_facts_adapter/v1` (`source_identity`, `freshness`, `limitations`). Any `spec-write-skill` handoff stays explicit and source-first.
- **Blocking question tool:** match host blocking question tool by capability (pre-load if unloaded); fall back to numbered chat options ONLY when unavailable/errored; ask one concise question at a time.

## Dispatch Authorization & Model Tiers

Record before any worker: `worker_dispatch_authorization: authorized | missing`, `capability_probe: not_applicable | attempted | unavailable`, `worker_dispatch_capability: available | missing | unknown`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, normalized as `worker_dispatch_outcome`.

- `workflow invocation does not authorize dispatch` (nor do depth, mode, cost notices, research requests, permissions, or callable tools). Dispatch ONLY on explicit current-user/upstream request for subagents, delegation, personas, or parallel work. Without authority, skip probes (`capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, `dispatch_authorization_missing`) and run contracts inline/serially. When authorized, inspect live registry/schema as `provider_untrusted` (`subagent_capability_missing` on confirmed absence; `worker_capability_unproven` on unavailable/ambiguous). Never claim agent diversity, independent verification, or fresh-context coverage under fallback.
- **Model tiers (no hardcoded names):** **Extraction** (scouts/retrieval → cheapest capable when `worker_model_override: supported`, escalate on large/obscure repos), **Generation** (evidence frames + basis verifier → balanced mid-tier when supported), **Ceiling** (ceiling frames, synthesis, arbitration, and full fleet on surprise-me or `go deep` → inherit orchestrator model). If override unsupported/unknown, inherit orchestrator model and keep read/dossier caps.

## Execution Spine

1. Read `references/output-mode.md` (format & resume) and `references/scope-gates.md` (subject, mode, substance, scaling, cost notice) before Phase 0.
2. Read `references/grounding.md` before Phase 1 (directive-vs-evidence routing before grounding; await results and disclose failed/thin grounding).
3. Read `references/decomposition.md` before deciding whether the subject is atomic (only Surprise me may skip in advance with recorded reason; else run Phase 1.5 before generation).
4. Read `references/divergent-ideation.md` (software) OR `references/universal-ideation.md` (elsewhere non-software).
5. Read `references/post-ideation-workflow.md` after generation/merge and before critique, persistence, or handoff (rendering references load at write time only).
