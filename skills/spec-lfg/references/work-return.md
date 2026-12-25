# Implementation Return (Step 2)

Invoke `spec-work` with `mode:return-to-caller <plan-path-from-step-1>`.

## Terminal Status Gate

Inspect `status` first: `blocked`, `failed`, missing, unknown, or malformed stops immediately without retry regardless of created files (preserve blockers & recovery facts; if full return owner cannot reload, accept the minimum blocked shape `status: blocked`, `plan_path`, `changed_state`, `blockers`, `recovery_path`). Only `status: complete` enters complete-return validation.

## Complete Return Inventory (All Fields Required, Including Nullable/Empty)

`status`, `plan_path`, `task_pack_path`, `task_pack_digest`, `changed_files`, `u_ids_attempted`, `u_ids_completed` (plus `task_ids_attempted`/`task_ids_completed` and matching task-pack pins when Task Cards drove work), `verification_results`, `verification_evidence`, `verification_run_summary_ref`, `verified_worktree_fingerprint`, `honest_closeout_verdict`, `run_artifact_path`, `run_artifact_reason_code`, `claim_limitations`, `blockers`, `behavior_change`, `commit_authorization: missing`, `landing_authorization: missing`, `plan_status_completion_candidate`, `plan_status_completion_degraded_reason`, `standalone_shipping_skipped: true`.

## Evidence, Lifecycle & Single Recovery Retry

- Preserve proceeded-under-flag decision conflicts from `claim_limitations` into residuals/landing context (invalidating conflict = blocker).
- **Gate:** require files changed beyond the plan, matching `plan_path`, all in-scope U-IDs/tasks completed, all required verification checks passed or explicitly N/A, empty `blockers`, and valid mutually exclusive lifecycle shape (non-null candidate + null degraded reason, OR null candidate + one of `html-plan-lifecycle-degraded`, `legacy-plan-lifecycle-degraded`, `read-compatible-status-unmanaged`, `source-plan-path-lifecycle-degraded`).
- When `behavior_change: true`, require coherent `verification_evidence` (units/tasks, tests inspected/added/changed, red/characterization evidence, run output, deliberate exceptions). If missing/vague, retry `spec-work mode:return-to-caller <plan-path>` **once** (idempotency path fills evidence without reimplementing); stop as blocked if still missing.
- Record `verification_run_summary_ref` as `initial_verification_run_summary_ref` and require complete `verified_worktree_fingerprint` (unless deliberate non-behavior exception documented). These never satisfy Step 6.5.
