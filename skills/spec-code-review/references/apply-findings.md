# Apply reviewed findings

Enter from Stage 5c after explicit default-mode apply authorization on a non-degraded local review. This includes a standalone checkout, explicit `base:` or a still `local-aligned` PR. Remote-only scope stays report-only.

## Before edits

Use only the current `--finalize` result’s `actionable_findings`. Check the claim against current source and the authorized change. Prefer a concrete bounded fix. A `manual` item still needs its decision. Defer disputed, under-specified or conflicting changes with a reason. Revalidate legacy reports against current scope before considering action. Group membership, severity and suggested fixes confer no authority.

Index-only review is report-only. Record the pre-apply HEAD, index, working changes, dirty overlap and affected file content. Run the Stage 5e snapshot check immediately before the first edit. For an aligned PR also recheck both remote OIDs and local cleanliness. Stop on any drift or unknown guard. Protect user-owned changes, generated mirrors and protected artifacts.

## Verification and recovery

- Isolate each fix and run affected tests and lint. Compare the original failure and a nearby valid case before and after the change. Review the new delta against the checkpoint for newly affected consumers, ordering and failure paths. Missing required proof keeps the item open. Rerun affected checks after follow-up edits. Keep auth, public contracts, persistence and concurrency review-sensitive even after green checks.
- On failure restore only the still-matching edit owned by this run. Preserve concurrent changes and report unresolved overlap. Leave failed or unverified work in the queue with its actual state.
- After Stage 5d recapture the worktree with the original base and compare the checked bytes to the final delta. Keep the original draft scope. Supply `applied_numbers` and a private `post_fix` with the new `diff_sha256` and one `rechecked` row per applied number (`finding_number`, original `claim_sha256`, nonempty `check_ids` from the verified post-fix summary). Check each result against the actual delta. Leave unproved numbers open. Report the applied delta and post-apply identity separately. A local repair cannot close a remote finding on the original PR.

## Commit boundary

Leave verified fixes uncommitted unless separate commit authority and a clean pre-review tree permit a commit. Stage only verified review-owned changes and follow repository conventions. Never push, open a PR or file tickets.
