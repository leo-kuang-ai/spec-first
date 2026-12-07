# Post-Fix Quality Tail, Structured Verification Closeout, And Learning Capture (On-Demand)

Load this reference from `skills/spec-debug/SKILL.md` only after **Phase 3 actually modified files** and execution enters Phase 4's post-fix quality tail, structured verification closeout, or learning-capture checkpoint. Diagnosis-only runs do not need to load this file.

## Post-Fix Polish / Review Tail Details

Run after Phase 3 and before commit/PR handoff so the fix is PR-ready, not merely locally green:

- **Contextual overrides first:** Honor explicit user/project instructions such as "minimal hotfix only", "do not run review", "always ask before cleanup", or "ship the smallest possible diff", and state what was skipped.
- **Skip the tail only with a reason:** Skip dedicated simplify/review for purely mechanical/trivial fixes (typo/import-only, formatting/lint-only, dependency/version-only, generated artifacts, docs-only, or `<10` changed lines with no sensitive surface), keeping Phase 3 tests and self-review and recording the skip reason.
- **Simplify before review when useful:** Invoke `spec-simplify-code` when the diff is non-mechanical and `>=30` changed lines, touches multiple implementation files, introduces a new helper/abstraction, or affects shared/risky surfaces (auth/authz, public contracts, persistence, concurrency, background jobs, external services). Scope strictly to fix-owned files; if a fix-owned file had pre-existing user edits, skip `spec-simplify-code` for that file and record `Simplify: skipped for overlapping pre-existing edits`. Pass the original reproducer and regression/characterization test paths as `proof-test:<path>` with seams, command/log refs, and current byte identity.
- **Review the final fix scope:** Review every non-mechanical fix unless review tooling is unavailable. Use `spec-code-review mode:agent base:<pre-fix-HEAD>` only when the resolved diff is fix-only; it stays report-only and this debug caller decides which eligible fixes to apply. On a dirty branch with unrelated work or overlapping pre-existing edits, use a file-scoped native reviewer or targeted manual review and record `Code review: targeted manual due to unrelated branch work`. Never claim independent coverage that did not run.
- **Handle residual findings before shipping:** Continue in-scope repairs under existing authorization, then rerun affected checks. Ask only about new decisions that change product/design, acceptance, scope, permissions, or material consequences. Do not auto-open a PR with unresolved P0/P1 findings or accept failed required verification. For explicitly risk-accepted lower-severity residuals, pass "Known Residuals" to `spec-commit-push-pr` (if PR authorized) or write `docs/residual-review-findings/<branch-or-head-sha>.md`.
- **Re-verify after tail edits:** If simplify or review changed code, rerun the regression test and targeted checks; never proceed to commit or PR with a red tree.

## Structured Verification Closeout Commands

After every fix-owned mutation stops, create one fresh safe `run-id` under `.spec-first/workflows/spec-debug/<workspace-slug>/<run-id>/`, distinguishing original reproducer, regression test, and broader checks. Write each executed command's bounded secret-stripped output under `logs/` with repo-relative `log_path`:
- Dry-run or schedulable -> `not-run` + `reason_code: schedulable`.
- Missing tools -> `not-run` + `reason_code: missing_dependency` + `missing_tools`.
- Failed original reproducer or regression/broader check -> remains `failed`.

```bash
spec-first internal verification-run-summary record \
  --workflow spec-debug \
  --input <verification-run-summary-input.json> \
  --run-id <run-id> \
  --target-repo <repo-root> \
  --json
```

```bash
spec-first internal honest-closeout validate \
  --input <honest-closeout-claims.json> \
  --target-repo <repo-root> \
  --json
```

Carry `run_summary_ref`, `overall`, `overall_reason_code`, and unsupported/degraded reasons into both `Debug Summary` and `Post-Fix Quality`. Failed or not-run required reproducer/regression evidence blocks a verified fix claim. `spec-debug` owns diagnosis/fix evidence only and does not create a `spec-work` durable run artifact.

## Learning Capture Checkpoint

Offer at unit completion (not at PR creation) only when verified reusable insight with applicability and an invalidation condition would otherwise be lost:
- **Skip silently** for localized mechanical fixes (typo, missed null check, missing import). Default to skipping when in doubt.
- **Offer neutrally** when the lesson can be stated in one sentence (e.g., non-obvious API contract or diagnostic path).
- **Lean into the offer** when the pattern appears in 3+ locations or exposes a wrong assumption about a shared dependency/framework/convention.

When accepted, run `spec-compound`, and commit/push only the artifacts it actually wrote under existing commit/landing authorization (otherwise leave as a verified local follow-up).
