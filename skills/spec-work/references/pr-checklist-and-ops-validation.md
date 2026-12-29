# Simplify Handoff, Operational Validation Plan, And PR Quality Checklist (On-Demand)

Loaded from `references/shipping-workflow.md` for pre-review Simplify (`>=30` lines), `## Post-Deploy Monitoring & Validation`, and pre-PR checks.

## Simplify Pass (Step 2)

Invoke `spec-code-review mode:simplify` before full code review for non-mechanical diffs `>=30` lines (skip pure formatting, dep bumps, lint-only, generated artifacts), passing `plan:<path>` or scope hint (if unavailable, do brief manual duplicate/dead-code scan). Apply `references/test-design-and-proof-catalog.md` § Preserve Proof Through Cleanup (`proof-test:<path>` with unit/task, seams, command/log refs, byte hash) and rerun original symptom + proof tests after edits.

## Operational Validation Plan (Step 6 — REQUIRED)

Include `## Post-Deploy Monitoring & Validation` in PR description or verified handoff: log queries/search terms, metrics/dashboards, expected healthy signals, failure signals + rollback/mitigation trigger, validation window + owner — or `No additional operational monitoring required` + one-line reason.

## Pre-PR Quality Checklist

- [ ] Clarifications resolved; all tasks done; tests + coverage (or justification), lint, repo patterns, and Figma (if any) verified
- [ ] Validation/evidence context preserved (passed to PR only when landing authorized)
- [ ] `commit_authorization` checked before staging/commit (unrelated dirty paths excluded; conventional commits)
- [ ] `landing_authorization` checked before push/PR (no outward action inferred)
- [ ] Simplify (`>=30` lines) and Code Review posture recorded per Step 3; Residual Work Gate closed
- [ ] Authorized PR carries summary, testing notes, `## Post-Deploy Monitoring & Validation`, accepted `Known Residuals`, evidence, and accurate attribution
