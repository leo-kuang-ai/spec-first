# Apply Code Review Findings (After `spec-code-review`)

Loaded after `spec-code-review mode:agent` (report-only JSON — never edits/commits/pushes/files tickets) so caller applies authorized fixes before the Residual Work Gate.

## 1. Consume Review & Task-Gate Cap

- Reuse completed same-run JSON (`status`, `actionable_findings`, `findings`, `artifact_path`, `run_id`) matching current scope; never derive artifact dir from `run_id` or rerun just to recreate temp artifacts. `failed` -> stop + surface `reason`; `degraded` -> note partial coverage; unreadable `artifact_path` -> use complete in-band JSON + `review-artifact-unavailable` (never invent `why_it_matters`). Markdown-only or older-run JSON -> keep as residuals; never apply or clear gate.
- **Cold-caller fallback only** (no review ran yet): `spec-code-review mode:agent plan:<plan-path> base:<merge-base-or-ref>` (omit absent flags; never `mode:autofix`; required task reviews add `task-pack:<path> task:<task_id> task-context:<path>`).
- **Durable evidence:** `artifact_path` is session-temp; materialize sanitized repo-local copies in the `spec-work` run artifact (or keep structured summary + limitation) before cross-session handoff.
- **Required task review (`review_gate: required`):** Block dependents until closed. Apply eligible fixes, rerun checks, refresh task-context digests, max **2 rounds** (round-2 `failed`/`degraded`/`required_gate_eligible: false`/P0/P1/design-decision stops; non-blocking P2/P3 -> final Residual Work Gate; final full-branch review still runs).

## 2. Eligibility Filter & Orchestrator Batching

- **Exclude:** `validation_status: rejected`/`unresolved`, unknown/malformed status, unconfirmed legacy findings -> record as residuals with reason.
- **Apply by default:** Validated actionable findings with concrete `suggested_fix` clearly improving code (`autofix_class`/`confidence` prioritize, never authorize; push back with reason if wrong). Sensitive claims (auth/authz, public/cross-service contracts, concurrency) require source-confirmed authorized fixes + invariant proof, else stay residual.
- **Defer (never drop):** `autofix_class: advisory`, no concrete `suggested_fix`, or design/product/contract sign-off needed.
- **Orchestrator loop:** Filter on JSON without pre-reading cited files -> sort P0 first, group by `file` (1 worker/file; split `>~8` findings serially; disjoint files may run bounded parallel under `references/execution-strategy.md`; missing auth -> inline `dispatch_authorization_missing`; missing cap -> `subagent_capability_missing`; ambiguous -> `worker_capability_unproven`; unknown isolation -> shared-directory; inline shortcut only for **1** finding already in Phase 2 context). Worker checks `file:line` (skips with reason if stale/design-dependent), never re-runs `spec-code-review`, never stages/commits, returns `#` applied/skipped + files.
- **Verify & summarize:** Inspect actual diffs (scope = assigned `#`; staged-only reports are read-only), test failure + adjacent valid case + consumers (`requires_verification: true` -> targeted tests; multi-file -> broader suite), keep staged/commit bytes aligned with verified diffs, commit only with `commit_authorization: authorized`, block readiness on unresolved P0/P1 or failed mandatory checks. Summarize dispatch posture/reason, batches, `#` applied/skipped, `artifact_path`/limitation, tests, commit posture -> Residual Work Gate.
