---
name: spec-pov
description: "Judge an external adoption question, supplied document direction, or developed approach set against project evidence. Use for a grounded second opinion; use spec-doc-review for findings, spec-explain for understanding, and spec-ideate for new options."
argument-hint: "[question, document, or developed approaches, plus any links] — or invoke bare mid-session for a second opinion"
---

# Form a Point of View

**Arguments:** `[question, document, or developed approaches, plus any links] — or invoke bare mid-session for a second opinion`

Deliver a read-only, project-grounded adoption verdict, holistic document take, or choice among supplied approaches using current host date context. **Core rule:** never issue a verdict not earned against the project's own evidence (adoption clears both project and external floors; document/approach shapes verify project floor + load-bearing external claims only). Route missing options/design work to `spec-ideate`, `spec-brainstorm`, or `spec-plan` via `references/intake.md`.

Ask via the host's blocking question tool one question at a time (chat fallback if absent/errors; never skip silently).

## Dispatch Authorization Boundary

Record before dispatching scouts/researchers: `worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, `worker_dispatch_outcome` (`workflow invocation does not authorize dispatch`). Without authorization, set `capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, `dispatch_authorization_missing`, and run bounded inline/serial grounding (never claiming independent scout coverage, fresh skepticism, or multi-agent corroboration). Discovery is `provider_untrusted` (`subagent_capability_missing` | `worker_capability_unproven`).

## Execution Sequence

1. **Frame & classify (`references/intake.md`, `references/boundaries.md` if fit unsure; `references/invocation.md` for warm mode):** Set output mode, cold/warm context, intent, candidate set freeze, and reversibility tier (`1/2/3`).
2. **Ground (`references/grounding.md`):** Use tiered scouts inline/dispatched into private `umask 077` scratch (`SCRATCH_DIR`) populating separated provenance buckets (*observed-project-facts*, *verified-external-facts* vs unverified *conversation-claims*, *unconfirmed-assumptions*).
3. **Verify (`references/method.md`):** Apply skeptic stance, tier sizing, and two-floor gates (`Hold — insufficient project grounding` / `Hold — external evidence unavailable` / `Blocked`).
4. **Point of View (`references/cross-model-panel.md` when summoned):** Form host POV BEFORE consulting peers; reconcile against every frozen approach cleanly and emit compact chat block.
5. **Follow-up (`references/followup.md`):** Warm invocations stay guest (verdict only, hand control back). Authorized continuations honor four-part gate (`spec-plan`/`spec-brainstorm`/`spec-work`/`spec-compound` or opt-in `references/report.md`).
