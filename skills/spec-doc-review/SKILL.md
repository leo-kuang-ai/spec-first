---
name: spec-doc-review
description: "Review existing requirements, plans, task packs, or specs via reviewer personas. Do not use for code/PR diffs (spec-code-review), authoring new plans (spec-brainstorm/spec-plan), or adoption verdicts (spec-pov). Standard roster <=3; roster:full selects all."
argument-hint: "[mode:non-interactive] [mutation:report-only|mutation:apply-fixes] [output:json] [roster:lite|standard|full] [path/to/document.md]"
---

# Document Review

Review planning documents and derived task packs through reviewer personas (checking task packs against their source plan). `safe_auto` applies only under run-local `markdown-write`.

## Workflow Contract Summary

- **Inputs:** requirements, plans, task packs, or specs. Invocation: `[mode:non-interactive] [mutation:report-only|mutation:apply-fixes] [output:json] [roster:lite|standard|full] [path/to/document.md]`.
- **Outputs:** report-only findings by default, coverage, recommendations, and optional JSON; Markdown fixes require explicit `mutation:apply-fixes`.
- **Hard exits:** unreadable documents, flag conflicts, task-pack/source-plan drift, ambiguous format/ownership, or missing mutation authority block writes.
- **Dispatch boundary:** record `worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_capability_unproven`, `provider_untrusted`, `dispatch_authorization_missing`, `subagent_capability_missing`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, and `worker_dispatch_outcome` before dispatch; direct invocation never authorizes workers, and inline fallback never claims independent coverage.
- **Mutation & authority:** `mode:headless`/`mode:non-interactive` change delivery only; `requested_mutation: default-report-only` stays default (without `mutation:apply-fixes`, writable Markdown resolves to `report-only`; commit/landing remain unauthorized). Producers own derived-artifact repair. Consumers: document owners, `spec-brainstorm`, `spec-plan` (including `mode:tasks`), `spec-work`, humans.

## Execution Spine

1. **Mode & interactive preload:** Read `references/modes.md` before parsing flags or asking interactive questions (owns eager question-tool preload, exact machine-facing error contracts, and delivery-only semantics).
2. **Phase 1 — Intake & classification:** Read `references/document-intake.md` for path, missing-document, classification, and mutation-policy gates. For `task-pack`, load [Task Pack Review Lens](references/task-pack-review-lens.md) before persona selection/dispatch.
3. **Phase 2 — Roster & dispatch:** Read `references/persona-selection.md` for roster budgeting and required `cost-shape:` line, then `references/dispatch.md` for authorization, capability facts, context slices, backpressure, model defaults, and failure semantics. Read only the selected prompt assets under `references/personas/` (used for both authorized dispatch and inline reviews); read [Subagent Template](references/subagent-template.md) only when preparing authorized dispatch (inline reviews do not dispatch). Read [Findings Schema](references/findings-schema.json) before building or validating findings envelopes.
4. **Phases 3–5 — Synthesis, rendering & handoff:** Read `references/rendering-floor.md` before rendering any finding (shared consequence-first, recommendation-visibility, opaque-token, and trace-on-request floor), then read `references/synthesis-and-presentation.md` for the synthesis pipeline, mutation enforcement, structured text/JSON envelopes, and routing handoff. Load `references/walkthrough.md` and `references/bulk-preview.md` ONLY after dispatch completes when `delivery_mode: interactive` AND `mutation_policy: markdown-write` (never for `report-only`).
