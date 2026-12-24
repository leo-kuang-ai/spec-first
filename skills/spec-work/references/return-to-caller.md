# Return To Caller

Resolve `references/...` from the `spec-work` skill root. Re-read in full right before every return; if unreadable, emit only the entrypoint's minimum blocked envelope and never enter the standalone tail.

`mode:return-to-caller <plan-path>` (aliases: `mode:caller-owned-tail`, `caller:lfg`; parsed in `references/input-triage.md`) serves orchestrators (e.g., `spec-lfg`) owning simplify, code review, PR, CI, and plan lifecycle. `spec-work` implements and locally verifies only. Keep any human prose status outside JSON-only output (changed, verified, uncommitted/unshipped, next actor; never cite an unused plan).

## Required Envelope

- `status`: `complete` | `blocked` | `failed`; `plan_path`: direct plan or task pack's `source_plan`; `task_pack_path`, `task_pack_digest` (or `null`)
- `changed_files`, `u_ids_attempted`, `u_ids_completed`, `task_ids_attempted`, `task_ids_completed`, `verification_results`
- `verification_evidence`: per attempted behavior-bearing unit (plus non-behavioral units skipping tests): unit/task, `behavior_changed`, `existing_tests_inspected`, `tests_added_or_changed`, unchanged tests, observed RED/characterization, commands/results, exception reason, and proof-test context (`proof-test` paths, test-only seams, unit/task, command/log refs, byte identity or missing/stale limitations — protection intent only). Assemble delegated units from worker returns; never reconstruct unreported RED from diffs.
- `verification_run_summary_ref`: repo-relative `verification-run-summary.v1` ref produced by actual CLI calls (`spec-first internal verification-run-summary record` -> `spec-first internal honest-closeout validate`), or `null` + limitation (never hand-author summary or verdict).
- `verified_worktree_fingerprint`: complete `spec-work-working-tree-fingerprint/v1` JSON from `scripts/working-tree-fingerprint.cjs` (`SKILL_DIR`) run **after** final checks and right before return (HEAD, tracked/staged/unstaged diff, untracked paths/bytes). Required for behavior-bearing `status: complete`; include on non-behavior returns when runnable. Unrunnable -> `fingerprint-helper-unavailable` blocker (never fabricate or omit silently).
- `honest_closeout_verdict`: `verified` | `degraded` | `unsupported` + `overall_reason_code` (or `null` + limitation; never guess). Current-tree pass accepts only `validation_scope: current-worktree` (`recorded-run` is historical only).
- `run_artifact_path`, `run_artifact_reason_code` (`spec-work-run-artifact/v2` path or `null` + trigger/`no-trigger-matched`/`not-written`), `claim_limitations`, `blockers`, `behavior_change`
- `commit_authorization: missing`, `landing_authorization: missing`
- `plan_status_completion_candidate` (eligible repo-relative `docs/plans/*.md` or `null`), `plan_status_completion_degraded_reason` (`null` if candidate present, else `html-plan-lifecycle-degraded` | `legacy-plan-lifecycle-degraded` | `read-compatible-status-unmanaged` | `source-plan-path-lifecycle-degraded`; malformed/duplicate = blocker)
- `standalone_shipping_skipped: true`

## Gate, Idempotency, And Engines

- **`complete` gate:** All in-scope units/tasks done, task-pack pins valid, required task reviews closed, `blockers` empty, required checks passed (or explicit N/A), plus behavior-bearing `verification_evidence` and `verified_worktree_fingerprint`.
- **Re-entry idempotency:** After missing evidence or caller simplify/review edits, do not reimplement — re-read plan/tree, rerun full applicable Verification Contract on current tree, record fresh `verification-run-summary` ref, and capture fresh `verified_worktree_fingerprint` afterward (never reuse earlier refs/fingerprints).
- **Closeout & engines:** `standalone_shipping_skipped: true` never skips `references/shipping-workflow.md` Step 5.1 for executed commands. Engines (`references/execution-engines.md`) apply to implementation only: never emit a copyable goal/workflow prompt, commit, push, open PRs, run `plan-status complete`, or bypass caller gates.
