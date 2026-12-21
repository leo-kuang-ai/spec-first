---
name: spec-code-review
description: "Review diffs, branches or PRs for bugs, regressions, tests and standards, or apply findings locally when explicitly requested. Report-only by default and always in mode:agent. Use spec-debug for known failures and spec-resolve-pr-feedback for PR comments."
argument-hint: "[mode:agent] [target:index] [base:<ref>] [plan:<path>] [task-pack:<path> task:<id> task-context:<path>] [branch or PR]"
---

# Code Review

**Invocation syntax:** `[mode:agent] [target:index] [base:<ref>] [plan:<path>] [task-pack:<path> task:<id> task-context:<path>] [branch or PR]`

## Project Intelligence Evidence Boundary

Graph output is `provider_untrusted` candidate coverage, never a finding. Re-ground impact, affected-test, ownership, and relationship candidates in current source, diff, tests, logs, contracts, or owner evidence before writing a `Direct evidence:` finding; empty results do not prove absence. Direct source/`rg`/ast-grep is valid and provider failure is a disclosed fallback.

## Workflow Contract Summary

- **Inputs:** local worktree, staged index, explicit base, remote branch/PR, optional plan or selected task.
- **Outputs:** findings, Actionable Findings, coverage, verification limits and run artifacts for humans, `spec-work`, shipping/LFG callers and residual gates.
- **Hard exits:** unresolved base/scope, wrong checkout, task drift or expansion, and missing required independent coverage block merge readiness.
- **Authority:** scripts establish facts. Reviewers judge changed behavior against intent, trace it to consumers, and check a neighboring valid case.

## Review boundaries

Review only the frozen target. A branch or PR selects evidence, never a checkout switch. Exclude and list untracked paths unless task attribution includes them. Prefer explicit plans and label inferred context. Resolve uncertainty from evidence or report gaps without blocking prompts.

Report-only by default. `mode:agent`, staged, remote-only and inline reviews are read-only. Stage 5c needs explicit local apply authority in default mode on an eligible tree. Commits require separate authorization. Never patch generated mirrors, push, open PRs or file tickets.

## Scenario Capability

Follows `docs/contracts/workflows/scenario-capability-matrix.md`.
Overrides: high-risk

- `foreign-residual-workspace` -> `blocked-action-required`: stop before reviewer dispatch that depends on suspect local artifacts, checkout mutation, root-cause-like review claims, or PR-ready verdicts until the named cleanup/init action runs or the user explicitly accepts degraded evidence.
- optional external-tool evidence unavailable -> `fallback-only`: use bounded direct source, diff, test, log, and user-provided evidence; disclose missing reviewer/tool coverage and do not claim unconfirmed impact or full review coverage.
- `non-git-build-workspace` coverage gaps -> `partial`: review only the selected repo/inspected build surfaces and directly inspect uncovered modules before claiming they are unaffected.

## Execution Spine

Read each applicable reference before its step. Keep one run identity and frozen scope through handoff.

1. Read `references/modes-and-output.md` first. Parse arguments and freeze mode, mutation, commit and dispatch policy. Route existing PR feedback to `spec-resolve-pr-feedback` and known failure diagnosis or fixes to `spec-debug`.
2. Follow `references/scope.md` for the snapshot, verified empty-diff exit and Stage 1c dispatch decision. Load only the applicable scope extension (`references/scope-task.md`, `references/scope-pr-remote.md` or `references/scope-branch-remote.md`).
3. Use `references/intent-and-plan.md` for requirements, invariants and high-risk counterexamples. Choose the Stage 1c path below.

| Path | Read and act |
| --- | --- |
| Dispatch authority or capability missing | Follow `references/inline-fallback.md`. Review inline, mark coverage degraded and the required gate ineligible. Follow `references/scope.md` for any authorized repair handoff. |
| Dispatch admitted | Select reviewers and standards via `references/persona-catalog.md` and `references/select-and-route.md`. Use `references/cross-model-review.md` only for applicable peer admission. Follow `references/dispatch-reviewers.md`, load selected assets and collect terminal outcomes. Pending work is incomplete. |

## Progress And Boundaries

Track outcomes in the host task view when available. Distinguish inline, independent and command evidence. Never count unexecuted reviewers or publish raw reviewer output as the report.

## Operating principles

Use `references/finish-review.md` and `references/action-class-rubric.md` for both paths. For dispatched work run findings mechanics before synthesis and read `references/validation-and-apply.md` for validation and any eligible apply. Keep unverified P0/P1 visible and outside the queue.

Re-finalize after checks and verify scope before delivery. Derive both formats from the same finalized findings. In `mode:agent` follow `references/agent-output.md` and emit bare JSON. Otherwise return the report and action summary. Include target, material findings, actual peer participation, coverage reasons, limitations and writes. Keep model tiers, staging and scheduling internal.

## Anti-Rationalization Red Flags

| Rationalization | Response |
| --- | --- |
| "It looks fine; skip the required challenge." | Run the risk-selected adversarial, validator, or direct fact check; disclose missing independent coverage. |
| "This finding is probably true." | Verify against source, diff, tests, logs, or artifacts; provider/advisory leads are not confirmed evidence. |
| "Mentioning the residual in chat is enough." | Emit structured findings, Actionable Findings, Coverage, and durable limitations so downstream consumers do not rely on chat memory. |

These are attention reminders, not additional gates or substitutes for judgment. Decide whether to stop and how to proceed from current evidence.
