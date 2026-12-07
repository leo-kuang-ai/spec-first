# Simplify Handoff, Operational Validation Plan, And PR Quality Checklist (On-Demand)

Load this reference from `references/shipping-workflow.md` when running a pre-review Simplify pass (`>=30` changed lines), preparing the `## Post-Deploy Monitoring & Validation` section, or completing the pre-PR Quality Checklist.

## Simplify Pass Details (Step 2)

Invoke **`spec-simplify-code`** before code review when the diff is non-mechanical and `>=30` changed lines (skip for mechanical formatting, dependency bumps, lint-only fixes, or generated artifacts). Pass `plan:<path>` or a scope hint. If unavailable on the harness, skip or perform a brief manual duplicate/dead-code scan and continue to Step 3.

Apply `references/feedback-and-tests.md` / `references/test-design-and-proof-catalog.md` § Preserve proof through cleanup: pass every evidence-bound test as `proof-test:<path>` with its unit/task, test-only seams, command/log refs, and current byte identity. Consume the preservation comparison and rerun the original symptom and proof tests after edits before final-tree closeout.

## Operational Validation Plan (Step 6 — REQUIRED)

Add a `## Post-Deploy Monitoring & Validation` section to the PR description for every change (or carry it in the verified handoff summary when no PR is authorized):
- Log queries/search terms
- Metrics or dashboards to watch
- Expected healthy signals
- Failure signals and rollback/mitigation trigger
- Validation window and owner

If there is truly no production/runtime impact, still include the section with: `No additional operational monitoring required` and a one-line reason.

## Pre-PR Quality Checklist

- [ ] All clarifying questions asked and answered
- [ ] All tasks marked completed
- [ ] Testing addressed -- tests pass AND new/changed behavior has corresponding test coverage (or explicit justification)
- [ ] Linting passes
- [ ] Code follows existing patterns
- [ ] Figma designs match implementation (if applicable)
- [ ] Validation/evidence context preserved in the verified handoff and passed to a PR workflow only when landing was authorized
- [ ] `commit_authorization` checked before staging/commit; unrelated dirty files excluded
- [ ] `landing_authorization` checked before push/PR; no outward action inferred from skill invocation
- [ ] Commit messages follow conventional format when commits were authorized
- [ ] PR description includes Post-Deploy Monitoring & Validation section (or explicit no-impact rationale) when a PR was authorized
- [ ] Simplify: `spec-simplify-code` when diff >=30 lines (or skipped with reason)
- [ ] Code review: specialized review, low-risk targeted review, or mechanical/unavailable reason recorded per Step 3; Residual Work Gate closed
- [ ] Authorized PR description includes summary, testing notes, evidence when captured, and accurate attribution
