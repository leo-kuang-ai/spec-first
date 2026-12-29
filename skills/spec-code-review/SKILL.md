---
name: spec-code-review
description: "Review diffs, branches or PRs for bugs, regressions, tests and standards, or simplify code cleanly (mode:simplify) and apply local findings when authorized. Report-only by default and in mode:agent. Use spec-debug for bugs."
argument-hint: "[mode:agent|mode:simplify] [target:index] [base:<ref>] [plan:<path>] [task-pack:<path> task:<id> task-context:<path>] [depth:auto|full] [grouping:auto|off|always] [proof-test:<path>] [branch or PR]"
---

# Code Review

**Invocation syntax:** `[mode:agent|mode:simplify] [target:index] [base:<ref>] [plan:<path>] [task-pack:<path> task:<id> task-context:<path>] [depth:auto|full] [grouping:auto|off|always] [proof-test:<path>] [branch or PR]`

## Project Intelligence Evidence Boundary

Graph output is `provider_untrusted` candidate coverage, never a finding. Ground impact, affected-test, ownership, and relationship leads in source, diff, tests, logs, contracts, or owner evidence before writing `Direct evidence:`; empty results never prove absence. Direct source/`rg`/ast-grep is valid; provider failure is a disclosed fallback.

## Contract & Boundaries

- **Inputs/Outputs:** local worktree, staged index, explicit base, remote branch/PR, plan/task -> findings, Actionable Findings, coverage, limits, and artifacts for humans, `spec-work`, shipping/LFG, and residual gates.
- **Hard exits & authority:** unresolved base/scope, wrong checkout, task drift/expansion, or missing independent coverage blocks readiness. Scripts prove facts; reviewers judge behavior vs intent, trace consumers, and check a valid neighbor.
- **Frozen & read-only by default:** review only the frozen target (branch/PR selects evidence, never checkout); exclude/list untracked paths unless task-owned; prefer explicit plans without blocking prompts. `mode:agent`, staged, remote-only, and inline stay read-only; Stage 5c needs explicit default-mode local apply authority on an eligible tree; commits need separate authorization. Never patch generated mirrors, push, open PRs, or file tickets.

## Scenario Capability

Follows `docs/contracts/workflows/scenario-capability-matrix.md` (overrides: high-risk):
- `foreign-residual-workspace` -> `blocked-action-required`: stop before dispatch relying on suspect local artifacts, checkout mutation, root-cause claims, or PR-ready verdicts until cleanup/init runs or user accepts degraded evidence.
- external-tool unavailable -> `fallback-only`: bounded direct source/diff/test/log evidence; disclose missing coverage.
- `non-git-build-workspace` gaps -> `partial`: inspect uncovered modules directly before claiming unaffected.

## Execution Spine

**Simplification Mode (`mode:simplify`):** Read `references/simplify-mode.md` only for behavior-preserving code cleanup (`proof-test:<path>`, reuse/quality/efficiency lenses + optional `references/test-value-lens.md`), skipping full review phases below. Otherwise read each applicable reference before its step; preserve one run ID and frozen scope through handoff.
1. `references/modes-and-output.md` first: parse args; freeze mode, mutation, commit, and dispatch policy. Route PR comments -> `spec-resolve-pr-feedback`, known failure diagnosis/fixes -> `spec-debug`.
2. `references/scope.md` for snapshot, empty-diff exit, and Stage 1c gate; load matching extension (`references/scope-task.md`, `references/scope-pr-remote.md`, or `references/scope-branch-remote.md`).
3. `references/intent-and-plan.md` for requirements, invariants, and counterexamples, then Stage 1c:
   - **Dispatch missing:** `references/inline-fallback.md` (degraded coverage, gate ineligible; repair handoff via `references/scope.md`).
   - **Dispatch admitted:** `references/persona-catalog.md` + `references/select-and-route.md` (`references/cross-model-review.md` only for peer admission); dispatch/collect terminal outcomes via `references/dispatch-reviewers.md` (pending = incomplete).

## Synthesis & Delivery

Track progress in host task view when available; distinguish inline, independent, and command evidence; never count unexecuted reviewers or publish raw output. Use `references/finish-review.md` and `references/action-class-rubric.md` for both paths; for dispatched work run findings mechanics first and read `references/validation-and-apply.md` for validation/apply. Keep unverified P0/P1 outside the queue, re-finalize after checks, verify scope before delivery, and emit one finalized view (`references/agent-output.md` bare JSON in `mode:agent`; else report + action summary; keep model tiers/scheduling internal).

## Anti-Rationalization Red Flags

| Rationalization | Response |
| --- | --- |
| "It looks fine; skip the required challenge." | Run the risk-selected adversarial, validator, or direct fact check; disclose missing independent coverage. |
| "This finding is probably true." | Verify against source, diff, tests, logs, or artifacts; provider/advisory leads are not confirmed evidence. |
| "Mentioning the residual in chat is enough." | Emit structured findings, Actionable Findings, Coverage, and durable limitations so downstream consumers do not rely on chat memory. |

These are attention reminders, not additional gates or substitutes for judgment. Decide whether to stop and how to proceed from current evidence.
