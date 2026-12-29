# Task Pack Review Lens

Loaded ONLY when Phase 1 classifies the document as `task-pack`. Reuses `spec-doc-review` without introducing new schemas, approval states, or a second validator.

## Ownership & Deterministic Intake

- `spec-first tasks validate`: identity, freshness, structure, path containment, machine contract shape.
- `spec-doc-review`: task quality, source-plan fidelity, dependency/wave truth, files/side effects, verification/review intent, terminal owner.
- `spec-plan mode:tasks`: task-pack regeneration owner. `source_plan`: sole authority for scope, acceptance, architecture, non-goals, verification.

Resolve existing `artifact_root` containing both task pack and `source_plan` (`--repo` selects resolution root only, no mutation authority) and run:
```text
spec-first tasks validate <task-pack-path> --repo <artifact-root> --json
```
Confirm ALL before semantic review: exit 0, `schema_version: task-pack-validation/v1`, `identity_basis: source-plan-path+body-hash`, `task_pack_validity: valid`, `deterministic_handoff: true`, single concrete artifact-root-relative `source_plan.path`, and all facts read directly from receipt (never forge/infer task-pack digest or hand-hash). On any CLI/validation failure, STOP without dispatching personas and return `review_status: incomplete` with `task_pack_outcome: {review_result: incomplete, task_pack_validity: <value|unverifiable>, deterministic_handoff: false, source_plan: <path|null>, reason_code: <CLI reason>, next_action: spec-plan mode:tasks}`.

## Live Source-Plan Read & Semantic Lens

Read the current `source_plan` pointed to by receipt (unified plans require `artifact_readiness: implementation-ready` + `execution: code`; route requirements-only/knowledge-work/invalid-readiness/missing-decisions to `spec-plan`). Slice bounded by task refs: Goal Capsule, Requirements/Scope Boundaries, relevant KTDs, Verification Contract, Definition of Done, and cited U-ID/R-ID sections.

`Task Pack Contract` JSON is authoritative; human-readable mirrors (Task Cards, Task Graph, Execution Waves, Traceability Matrix) cannot override JSON and contradictions are P1/P0 producer findings:
1. **Source-plan fidelity:** every task traces to `source_unit`/requirement refs; union covers all material units (or documented non-goals/defers); no unauthorized acceptances/contracts/architecture/scope.
2. **Dependency & wave truth:** `dependencies` and `execution_waves` match real ordering; no hidden prerequisites, no shared-file tasks in the same wave, no false isolation claims.
3. **Files & effects:** `files` and `expected_side_effects` match source-plan scope and source/runtime boundaries (never generated runtime mirrors as write owners).
4. **Verification quality:** `test_focus` and `done_signal` are observable and risk-covering (candidate commands, review status, or artifact existence do not prove completion).
5. **Stop/review semantics & parity:** `stop_if` returns owner on scope/architecture/ownership/verification expansion; `review_gate` is review intent (not approval/progress); `review_focus` names specific risks; human mirrors match JSON.

## Packet & Terminal Owner

Set `slices=mixed` with `<task-pack-review-lens>`, `<deterministic-intake>`, `<task-pack>`, and `<source-plan>`. Always `report-only` (`mutation_reason: task-pack-derived-artifact`; confidence-100 `safe_auto` -> `producer_fix_candidates`).

Return ONE `task_pack_outcome`:
- Valid intake + complete coverage + zero unresolved P0/P1 or task-pack blockers -> `review_result: passed`, `reason_code: task-pack-review-passed`, `next_action: spec-work-task-pack` (P2/P3/FYI/residual do not block).
- Unresolved P0/P1 in task-pack coverage/splitting/waves/files/verification/parity while source plan is sufficient -> `review_result: blocked`, `reason_code: task-pack-regeneration-required`, `next_action: spec-plan mode:tasks`.
- Root cause is missing/conflicting decisions in `source_plan` -> `review_result: blocked`, `reason_code: source-plan-revision-required`, `next_action: spec-plan`.
- Incomplete mandatory coverage -> `review_result: incomplete` (no execution-ready implication).

`roster:full` selects qualifying personas only — dispatch still requires explicit authorization (else inline/serial with `dispatch_authorization_missing`).
