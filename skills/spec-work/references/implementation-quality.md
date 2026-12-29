# Implementation Quality And Architecture Fit

Verify plan/task fit against current canonical source before durable-surface edits — never redesign the plan during `spec-work`. Read before adding/substantially modifying dependencies, files, abstractions, helpers/wrappers/adapters, orchestrators, public/schema/config/runtime/source-of-truth/provider/repo boundaries, handoffs, generators, templates, prompts, or artifact contracts (skip full lens and matrix for typos, changelog/copy, bounded test updates, localized owned edits, or pure formatting).

## 1. Inventory & Four-Posture Recheck

Inspect bounded live source until fit is clear (provider/graph hits are advisory; generated runtime mirrors are never candidate owners) to check whether an existing owner/extension point/config suffices or renders a planned `compose`/`new` obsolete:
- **`reuse`:** Existing capability/contract suffices directly — no wrapper.
- **`extend`:** Existing owner holds this boundary and absorbs the behavior cleanly.
- **`compose / thin-glue`:** Independent authoritative capabilities joined by a narrow seam.
- **`new`:** Reuse/extend/compose blurs ownership, distorts contracts, hides coupling, or splits truth — justified by current requirements only.

Never force rules into a wrong owner just to cut file count, or invent abstractions for imagined future consumers or a single suspicious pattern. Conflict order: `confirmed active standard/source-of-truth > explicit plan/task decision > owner/source module boundary > nearby pattern`. Adopt valid posture + Material Deviation Note when owners drifted without changing public boundaries; stop back to `spec-plan` (or `spec-plan mode:tasks`) if acceptance/public boundaries change.

## 2. Thin-Glue, Stop-Back, And Material Deviation

- **Thin glue owns:** translation, sequencing/orchestration, participant failure propagation, partial-failure aggregation, rollback/fallback/degradation routing, cross-seam observability/evidence (`logs`/`metrics`/`artifacts`/`reason_code`), explicit safety/auth seam.
- **Thin glue excludes:** duplicated domain policy/validation, parallel durable state/second truth, swallowed errors/owner identity, future-only options. Delete/skip empty wrappers; keep participant authority, failure propagation, and visible degradation explicit.
- **Stop-back:** If the plan/task did not authorize a new public contract, cross-module abstraction, or schema/runtime/config/truth/handoff/provider/repo/runtime-delivery surface, halt before mutation and return direct evidence, four-posture analysis, impact, and `spec-plan` (`mode:tasks`) repair path.
- **Material Deviation Note** (only when recheck materially alters posture, rejects overbuild, retains non-obvious protected code, or changes owner/seam): `question`, `planned_posture`, `current_posture`, `existing_capabilities_inspected`, `source_of_truth`, `direct_evidence`, `chosen_answer`, `consequence`, `limitations`/`deferred_reason`.

## 3. Phase-Boundary Simplification

Run once per behavior cluster/dependency wave or before final review; classify first:
- **`remove-now`:** Delete current-run dead code, duplicate wrappers, unused files/imports/tests, speculative options; rerun feedback loop.
- **`minimality-debt`:** Route real out-of-scope debt to existing `deferred_follow_up[]`/residual/tracker sink (title, reason, evidence, owner; no new schema, no scope creep).
- **`protected`:** Retain security, data integrity, privacy, a11y, observability, rollback, compatibility, required checks, confirmed owner constraints (gaps -> `protected-gap` residual).
- **`architecture-mismatch`:** Fix authorized in-scope wrong-layer/duplicate-owner/source-runtime issues; halt if new architecture is needed.

Extract helpers only for stable owners with current semantic repetition, clear contracts, and lower coupling without hidden control flow. Never strip required checks, error propagation, a11y, observability, or security for LOC. Scripts validate paths/git/schemas/hashes; LLMs own semantic fit and simplification judgment.
