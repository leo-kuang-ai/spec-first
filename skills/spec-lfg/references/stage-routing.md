# Browser And Final Verification (Steps 6–6.5)

## Step 6 — Browser Applicability & Verification

Decide `browser_applicability: applicable | not_applicable` from the settled plan and actual changed flow (changed user-visible route/form/navigation/client state or explicit browser obligation → `applicable`; docs/library/CLI/backend-only without user-visible flow → `not_applicable`, record reason and continue).

When `applicable`:
- Validate `caller_target_origin`: malformed/repeated → `target-origin-invalid`; missing → `not_run / target-origin-missing` (blocks applicable flow). Never infer origins or start/stop/inspect project servers (caller owns server lifecycle).
- If the browser plan involves durable/external effects without named authorization for that origin/flow/effect, record `not_run / browser-mutation-authorization-required` and stop before lifecycle/landing.
- Invoke `spec-test-browser mode:pipeline target-origin:<origin>` and check origin provenance, wrapper probe, `capabilities.exact_origin_confirmed`, `conformance_status`, `repair_scope`, `next_action`, every route/step status, `action_process_calls`, and browser cleanup `status`/`reason_code`. Any `not_supported`, `not_run`, `failed`, missing, or indeterminate result (including cleanup failure) blocks lifecycle mutation and shipping.

## Step 6.5 — Final Working-Tree Verification (Required After All Mutations)

1. Resolve `SKILL_DIR` from the loaded `SKILL.md` and run `node "$SKILL_DIR/scripts/working-tree-fingerprint.cjs"` (never via repo-checkout `skills/` path) → store as `pre_final_verification_fingerprint`.
2. Re-invoke `spec-work mode:return-to-caller <plan-path>` (idempotent full Verification Contract rerun, no reimplementation).
3. **Gate (all required before Steps 7–9):**
   - `status: complete`, matching `plan_path`, all in-scope units/tasks accounted for, empty `blockers`, all required checks passed or N/A;
   - non-null `verification_run_summary_ref !== initial_verification_run_summary_ref`;
   - `verified_worktree_fingerprint.fingerprint === pre_final_verification_fingerprint.fingerprint`;
   - read the new summary and verify `checked_worktree_fingerprint` equals that same fingerprint;
   - immediate post-return `working-tree-fingerprint.cjs` invocation matches the same fingerprint.
4. Any mismatch, mutation, helper failure, or missing field stops with `final-verification-stale` (check managed `.gitignore` block for `.spec-first/workflows/` before assuming tree mutation; report missing helper for `spec-first init` repair instead of hand-estimating; remediate and re-enter Step 6.5 from fresh pre-capture).
