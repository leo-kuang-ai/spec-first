# Post-Fix Tail, Verification Closeout & Handoff (On-Demand)

Load only when Phase 3 edited files and execution enters Phase 4. Diagnosis-only runs skip this file.

## 1. Post-Fix Polish & Review Tail

- **Overrides & mechanical skip:** Honor user/project directives ("minimal hotfix only", "do not run review", "smallest diff") and state skips. Skip dedicated simplify/review only for mechanical fixes (typo/import, lint/format, dep/version, generated, docs-only, or `<10` lines on non-sensitive surfaces), keeping Phase 3 checks and stating why.
- **Simplify (`spec-code-review mode:simplify`):** Run before full review when non-mechanical and (`>=30` lines, multi-file impl, new helper/abstraction, or auth/contracts/persistence/concurrency/jobs/external services). Scope to fix-owned files; skip files with overlapping pre-existing edits (`Simplify: skipped for overlapping pre-existing edits`). Pass reproducer and regression paths as `proof-test:<path>` with seams, logs, and current byte identity.
- **Review:** Run `spec-code-review mode:agent base:<pre-fix-HEAD>` only on a fix-only diff (report-only; debug caller chooses fixes). On dirty branches with unrelated/overlapping work, run a file-scoped reviewer or targeted manual review (`Code review: targeted manual due to unrelated branch work`). Never claim unrun coverage.
- **Residuals & re-verification:** Fix in-scope Actionable Findings under existing auth and rerun affected checks; ask only on new product/design, scope, permission, or material decisions. Never commit/PR with unresolved P0/P1 or a red tree. Pass risk-accepted low-severity residuals as "Known Residuals" to `spec-git-landing` (`mode:full-pr`, if PR authorized) or write `docs/residual-review-findings/<branch-or-head-sha>.md`.

## 2. Structured Verification Closeout

After fix-owned mutations stop, create one fresh safe `run-id` under `.spec-first/workflows/spec-debug/<workspace-slug>/<run-id>/` separating original reproducer, regression test, and broader checks with secret-stripped logs under `logs/` (repo-relative `log_path`). Map dry-run -> `not-run` (`reason_code: schedulable`); missing tools -> `not-run` (`reason_code: missing_dependency` + `missing_tools`); failed -> `failed`.

```bash
spec-first internal verification-run-summary record --workflow spec-debug --input <input.json> --run-id <run-id> --target-repo <repo-root> --json
spec-first internal honest-closeout validate --input <claims.json> --target-repo <repo-root> --json
```

Failed or not-run required reproducer/regression evidence blocks a verified fix claim. `spec-debug` owns diagnosis/fix evidence only and never creates a `spec-work` run artifact.

## 3. Output Blocks (Assemble After Tail & Closeout)

```
## Debug Summary
**Problem**: [What was broken]
**Root Cause**: [Confirmed causal chain with file:line refs, or unknown with competing explanations and next check]
**Target Repo / Scenario**: [selected repo/surface and any bounded/degraded capability]
**Recommended Tests**: [Tests to add/modify with file and assertion guidance]
**Fix**: [What changed]
**Prevention**: [Coverage added; defense-in-depth if applicable]
**verification_run_summary_ref**: [repo-relative `spec-debug` summary ref, or null with reason]
**honest_closeout_verdict**: [verified/degraded/unsupported + overall_reason_code]
**claim_limitations**: [not-run, missing evidence, bounded coverage, or none]
**Confidence**: [High/Medium/Low]

## Post-Fix Quality
**Scope**: [fix-only branch / base:<pre-fix-HEAD> / fix-owned files only / targeted manual due to unrelated branch work]
**Simplify**: [ran/skipped + reason]
**Review**: [ran/skipped/manual + outcome]
**Residuals**: [none / Known Residuals for PR / docs/residual-review-findings/<branch-or-head-sha>.md / blocked pending user decision]
**Re-verification**: [checks rerun after tail edits]
**verification_run_summary_ref**: [repo-relative `spec-debug` summary ref]
**honest_closeout_verdict**: [verified/degraded/unsupported + overall_reason_code]
**claim_limitations**: [structured list or none]
**Commit / Landing**: [authorization and actual uncommitted/committed/pushed/PR state]
```

## 4. Commit, Landing & Learning Capture

Resolve independently (`Fix it now`, skill branch, clean tree, issue ref, or landing tools grant neither):
- `commit_authorization: authorized` -> explicit local commit request only (commit verified fix-owned files only; never stage unrelated dirty paths; no push/PR). Otherwise return verified uncommitted fix + commit candidate.
- `landing_authorization: authorized` -> explicit push/PR/outward handoff request only (after quality/re-verification gates close); run only the requested landing action.
- **Learning capture (unit completion, not PR creation):** Skip silently for mechanical fixes (default skip if unsure); offer `spec-compound` neutrally for a one-sentence reusable insight with invalidation condition, or lean in for `>= 3` sites / broken shared assumption. Commit/push only written artifacts under existing auth.
