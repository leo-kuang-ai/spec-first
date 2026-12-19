---
name: spec-code-review
description: "Review code for bugs, regressions, tests, and standards. Use for a code review or to apply its findings locally when explicitly requested. Report-only by default; mode:agent is always report-only. Not for diagnosing or fixing a known failure — use spec-debug. For feedback already left on a PR, use spec-resolve-pr-feedback."
argument-hint: "[mode:agent] [target:index] [base:<ref>] [plan:<path>] [task-pack:<path> task:<id> task-context:<path>] [branch or PR]"
---

# Code Review

**Invocation syntax:** `[mode:agent] [target:index] [base:<ref>] [plan:<path>] [task-pack:<path> task:<id> task-context:<path>] [branch or PR]`

## Project Intelligence Evidence Boundary

Graph output is `provider_untrusted` candidate coverage, never a finding. Re-ground impact, affected-test, ownership, and relationship candidates in current source, diff, tests, logs, contracts, or owner evidence before writing a `Direct evidence:` finding; empty results do not prove absence. Direct source/`rg`/ast-grep is valid and provider failure is a disclosed fallback.

Trace changed behavior to consumers. Use workers only with dispatch authority and capability. Otherwise review inline and follow `references/scope.md` for any authorized repair handoff.

## Workflow Contract Summary

- **Inputs:** worktree, staged index, explicit base, remote branch/PR, plan or task context.
- **Outputs:** report-only structured findings, actionable queue, coverage, verification limitations, and run artifacts; `mode:agent` returns JSON.
- **Hard exits:** unresolved scope/base, drifting or out-of-scope task context, the wrong checkout, or unavailable required independent coverage prevents a complete merge-ready claim.
- **Authority:** source/diff/test/log supply facts; reviewers judge semantics. Review, local mutation, commit, and landing require separate authorization.
- **Consumers:** human reviewers, `spec-work`, caller-owned shipping/LFG flows, and downstream residual gates.

## Review boundaries

- Review a local change, branch or PR. Use `mode:agent` for a caller expecting JSON.
- Review only the selected task when task context is supplied.
- Require a frozen source identity for every handoff.
- Validate findings before routing them to a resolver.
- A missing independent check keeps a P0/P1 visible and out of the fix queue.
- Derive both report formats from the same finalized findings.

## Scenario Capability

Follows `docs/contracts/workflows/scenario-capability-matrix.md`.
Overrides: high-risk

- `foreign-residual-workspace` -> `blocked-action-required`: stop before reviewer dispatch that depends on suspect local artifacts, checkout mutation, root-cause-like review claims, or PR-ready verdicts until the named cleanup/init action runs or the user explicitly accepts degraded evidence.
- optional external-tool evidence unavailable -> `fallback-only`: use bounded direct source, diff, test, log, and user-provided evidence; disclose missing reviewer/tool coverage and do not claim unconfirmed impact or full review coverage.
- `non-git-build-workspace` coverage gaps -> `partial`: review only the selected repo/inspected build surfaces and directly inspect uncovered modules before claiming they are unaffected.

## Execution Spine

Read each reference before executing its step; the entry summary does not replace the procedure. All paths use the same run identity and resolved scope.

1. First read `references/modes-and-output.md`, parse arguments, and freeze mode, mutation, commit, and dispatch policy. `mode:agent` is always report-only. Route out before reviewing: PR review feedback goes to `spec-resolve-pr-feedback`; diagnose/fix requests for a known failure go to `spec-debug`.
2. At Stage 1 read `references/scope.md` to resolve the local diff and scope snapshot, then read the one mode reference it routes to (`references/scope-task.md`, `references/scope-pr-remote.md`, or `references/scope-branch-remote.md`) when that scope applies. Missing dispatch authorization or capability triggers its inline fallback with explicit degraded coverage and required-gate limitations. For normal local empty diff, it returns early under the condition referenced; branches are not taken for unknown scopes or task completion review.
3. Read `references/intent-and-plan.md` for intent, completeness, changed invariants and high-risk counterexamples in either path.
4. Only after Stage 1c admits dispatch, read `references/persona-catalog.md` and `references/select-and-route.md` for reviewer selection and standards. Follow `references/cross-model-review.md` only for applicable peer admission.
5. Only for admitted dispatch, read `references/dispatch-reviewers.md`, load selected assets and collect each launched reviewer to a terminal outcome. A pending result is incomplete coverage.
6. At Stages 5–6 read `references/finish-review.md`; when reviewers were dispatched or default mode resolved apply-fixes, also read `references/validation-and-apply.md`, and in `mode:agent` read `references/agent-output.md`. Run findings mechanics before semantic synthesis, then the triggered validation, mutation guard, and report output. Never treat raw reviewer artifacts as the completed report. Read `references/action-class-rubric.md` for the shared severity and action-routing definitions.
7. Re-finalize after checks. Return bare JSON in `mode:agent`, otherwise the report and action summary. Preserve gaps, evidence and actual writes.

## Progress And Boundaries

Track outcomes in the host task view when available. Review grants no source, commit or egress authority. Never patch generated mirrors or count unexecuted reviewers.

## Operating principles

Same review pipeline for default and `mode:agent`:

- **Report-only by default.** `mode:agent` is always read-only. Stage 5c requires explicit default-mode local apply authority on an eligible reviewed tree; commits need separate authorization. Never push, open PRs, or file tickets.
- **No blocking prompts or checkout.** Resolve scope from evidence and report gaps; a PR or branch is a target selector only — never switch branches or alter the checkout.
- **Untracked files & coverage.** Exclude and list untracked files unless task attribution includes them; prefer explicit plans and label inferred context. Separate inline, independent, and command evidence.
- **Report outcomes.** Name the target, material findings, conditional coverage reasons, actual peer participation, and limitations; keep model tiers, staging, and scheduling internal.

## Anti-Rationalization Red Flags

| Rationalization | Response |
| --- | --- |
| "It looks fine; skip the required challenge." | Run the risk-selected adversarial, validator, or direct fact check; disclose missing independent coverage. |
| "This finding is probably true." | Verify against source, diff, tests, logs, or artifacts; provider/advisory leads are not confirmed evidence. |
| "Mentioning the residual in chat is enough." | Emit structured findings, Actionable Findings, Coverage, and durable limitations so downstream consumers do not rely on chat memory. |

These are attention reminders, not additional gates or substitutes for judgment. Decide whether to stop and how to proceed from current evidence.
