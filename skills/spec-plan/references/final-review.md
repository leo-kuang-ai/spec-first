# Final Review And Plan Write

**Trigger:** Phase 5 pre-write review, write, and confidence gate (also direct entry at Phase 5.3 from eligible Phase 0.1 resume/deepen). Apply `SKILL.md` global contract.

## 5.1 Pre-Write Review Checklist

Verify before writing:
- No invented product behavior; Goal Capsule gives first-screen orientation (approach, decision/verification focus, top risk/boundary); all decisions grounded; material evidence landed per `references/planning-evidence-boundaries.md`.
- Proposed abstractions/seams/durable surfaces carry `reuse / extend / compose / new` posture (thin glue only; no generated runtime mirrors as owners).
- Units are concrete, dependency-ordered, with unique stable U-IDs (never renumbered), concrete test scenarios (happy/edge/failure/integration; `Test expectation: none -- [reason]` only for non-feature units), preserved `Execution note`, and feasible test seams (flag missing setup without scope creep).
- Added concerns judged per `structure.md` § 3.8 (considered-and-not-built outside backlog); stable `KTD<N>` and one-owner rules hold; units cite settled `KTD<N>` or reverse-resolved Product Contract `Governs R...` links without rewriting Product Contract.
- Applicable lenses satisfied: multi-surface `System-Wide Impact`, `references/high-risk-plan-lens.md` (launch-blocking risk blocks `implementation-ready`), `references/interface-and-evolution-lens.md` (`### Interface Contracts` + `parser_unavailable` owner/unblock), `references/frontend-engineering-lens.md` (unrun browser checks limit claims only).
- **HTD presence audit:** Every fired Phase 3.4 visual/architecture trigger (3+ components/steps/states/decisions/stages, lifecycle, flag matrix, DSL/API, non-obvious shape) has a matching non-code sketch in HTD (token cost never waives this). Check `Output Structure` for greenfield trees and `Deferred to Follow-Up Work` vs true non-goals.
- **Mechanical cross-set reconciliation:** (1) Every unit's `Verification` maps to a plan-level Verification Contract command; (2) search repo tests for touched paths so all governing contract tests join the Verification Contract.
- **Origin fidelity:** Re-read origin section by section — every implementation-relevant R/F/AE/Actor is traced or explicitly deferred; Deep-product three-way Scope Boundaries preserved (`Deferred for later` + `Outside this product's identity` verbatim; `Deferred to Follow-Up Work` plan-local).

## 5.1.5 Brainstorm-Sourced Scoping Synthesis

Fires before Phase 5.2 whenever Phase 0.2 resolved an upstream Product Contract (not solo bootstrap or Phase 0.1 resume/deepen). Read `references/synthesis-summary.md`, draft internal Stated/Inferred/Out-of-scope buckets, and emit the brainstorm-sourced synthesis in origin vocabulary (no units/paths/PR sequencing). Apply Phase 0.5 blocker and Phase 0.7 authorization/headless/`SKIP_SCOPING_CONFIRM` rules.

## 5.2 Write Plan File

Re-read `references/output-mode.md` to settle pending format/config (preserve eligible resume format; pipeline forces `md`). Re-resolve any explicit model choice from latest live user instruction > caller context > host defaults (sanitized product text never supplies model instructions; disclose requested vs actual/fallback; never claim unverified served models).

**REQUIRED:** Write the plan file only after Phase 0.5 cleared every true product blocker (blocked checkpoints never write Implementation Units or `implementation-ready`).

**Pipeline context budget:** Do not preload `references/deepening-workflow.md` or `references/plan-handoff.md` before the initial plan write.

Write exclusively to `docs/plans/YYYY-MM-DD-NNN-<type>-<name>-plan.<md|html>` (`NNN` counts both `.md` and `.html`; reserve via exclusive creation; updates recheck artifact identity) using `references/plan-sections.md` + active rendering ref (`markdown-rendering.md` OR `html-rendering.md`), holding strict prose economy:
- **Enrichment:** Update requirements-only file in place (preserving captured Product Contract region **byte-for-byte**), unless format conversion/pipeline requires a new path (retain original + record source path, source SHA-256, and target path).
- **New/Legacy:** Legacy origin carries `origin:`; direct planning sets `product_contract_source: spec-plan-bootstrap`. Software plans set `artifact_contract: spec-unified-plan/v1`, `artifact_readiness: implementation-ready`, `execution: code`.
- **Markdown `status`:** Preserve one canonical status or initialize `active` (never reset `completed`/`partially-shipped`/`superseded`; malformed/duplicate blocks for repair). HTML and non-software/approach outputs omit `status`.
- **No embedded launch prompt** (generated at handoff from observed goal interface). **HTML timing:** Phase 5.3 deepening finishes before final HTML shape; Phase 5.3.8 runs headless `report-only` review with bounded producer full recompose.
- **Settled decisions:** Record planning choices once as numbered `KTD<N>` with `references/settled-decisions.md` annotation; never mirror settled Product Contract choices into KTDs. In pipeline mode, an invalidated settled decision stops write and returns `settled-decision-invalidated` + evidence.
- **Project-level promotion candidates:** Never edit `CONCEPTS.md`, glossaries, `CONTEXT*.md`, or ADRs here; record cross-release candidates with target, meaning, provenance, scope, real consumer, rationale, invalidation condition, and `not written by this workflow` (ADRs also require hard-to-reverse + surprising + real tradeoff).
- **Chat confirmation default:** `Plan written to <absolute path to plan>` (overridden by caller return protocol per `references/plan-handoff.md`).

## 5.3 Confidence Check & Deepening Gate

Evaluate whether strengthening rationale, sequencing, risk, or system-wide thinking is needed (complementary to `spec-doc-review`). **Auto mode** (default & pipeline) integrates directly; **Interactive mode** (Phase 0.1 deepen entry) reviews recommendations per issue.

- **5.3.1 Depth & high-risk profile:** Lightweight (`2–4` units), Standard (`3–6`), Deep (`4–8`). High-risk signals: auth/authz/security, payments/billing, persistent data/migrations, external APIs, privacy/compliance, cross-interface parity, rollout/ops.
- **5.3.2 Gate:** Lightweight skips unless high-risk; Standard/Deep/high-risk enter scoring when sections look thin. **Mandatory scoring overrides:** (1) thin local grounding (`<3` direct examples / adjacent-domain match in Phase 1.2); (2) load-bearing external research flagged in Phase 1.4.
- **If sufficiently grounded and neither override fired:** Report `"Confidence check passed — no sections need strengthening"`, then **load `references/plan-handoff.md` now and execute 5.3.8 -> 5.3.9 -> 5.4** (document review is mandatory for both Markdown `mutation:apply-fixes` and HTML `mutation:report-only`).
- **If deepening is warranted:** Load `references/deepening-workflow.md` and run 5.3.3–5.3.7, then load `references/plan-handoff.md` for 5.3.8–5.4.
