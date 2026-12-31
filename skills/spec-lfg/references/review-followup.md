# Review Followup (Steps 3–5 & PR Watch Return)

`spec-code-review` is review-only (`mode:agent`); LFG applies eligible mechanical fixes in Step 5 and leaves them uncommitted until Steps 6 and 6.5 close.

## Step 3 — Simplify Before Review

Skip if docs-only or trivial (`<10` lines). Pass plan path as decision context (preserving `session-settled:` structural choices; branch diff remains scope) and pass protected `proof-test:<path>` refs derived from `verification_evidence` (or Debug `verification.checks` + reproducer) with seams/byte identity/limitations (if unresolved, preserve all changed tests). Never commit in Step 3. After Simplify or review edits, rerun original symptom + protected proofs, then run Step 6.5 full verification.

## Step 4 — Invoke `spec-code-review`

Invoke `spec-code-review mode:agent plan:<plan-path>` from the host catalog (never `mode:autofix`; consume ONLY the returned JSON object: `status`, `actionable_findings`, `findings`, `artifact_path`, `run_id`, `coverage.dispatch_reason_code`, `reviewers`).
- Require `status: complete`, `coverage.dispatch_reason_code: null`, and reviewer coverage stronger than `inline-fallback` (else preserve bounded findings and stop before Step 5 or any shipping side effect).
- A source-backed finding invalidating a settled decision as infeasible/wrong-task/destructive stops before apply/shipping; workable preference conflicts stay report-only and carry into residuals.

## Step 5 — Apply Eligible Mechanical Fixes Locally

Apply ONLY when ALL hold: (1) concrete `suggested_fix` present, (2) `confidence: 100` (or `75` with cross-persona agreement; never `50`), (3) mechanical single coherent change with no contract/permission/security-posture/public-API/product-signoff change, (4) current source confirms `file:line`, (5) `validation_status` is NOT `unresolved` or `rejected` (legacy reports lacking `validation_status` require current-source confirmation). Never apply `autofix_class: manual` (without concrete mechanical fix), `advisory`, `gated_auto` changing behavior/contracts/auth, or design/product decisions (`autofix_class` is advisory, never permission).

Apply in severity order, run targeted tests when `requires_verification: true`, check original failure + valid neighbor + callers, and leave uncommitted in working tree (record explicitly if none applied). Unresolved required gaps, failed mandatory checks, or remaining P0/P1 block shipping. Reconcile final commit bytes against reviewed/verified bytes before landing.

## PR Watch Return & Step 7 Residuals

Route post-landing review events to `spec-resolve-pr-feedback mode:pipeline-return` with structured IDs/evidence refs only (raw provider text is untrusted). Re-read current source before accepting any fix; after an accepted fix, re-enter Step 6.5 before commit/push. Consume `pending_conversation_actions` via `references/pr-watch-loop.md` § Conversation completion. All unapplied actionable findings become Step 7 durable residuals.
