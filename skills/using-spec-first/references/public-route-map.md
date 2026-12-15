# Public Route Map

Read this reference only after the entry governor determines that the request is not in a fast path, when an explicit public route needs validation, or when answering “what next?”. Select one entrypoint and yield; this map does not authorize mutation, verification claims, runtime maintenance, handoff, or knowledge promotion.

## Main Flow: Intent -> Governed Change

1. Need 0-1 directions, options, or surprising possibilities -> `spec-ideate`.
2. Have an idea but problem frame, users, success criteria, or requirements remain unsettled -> `spec-brainstorm`.
3. Need brownfield PRD authoring, refinement, or code-aware readiness validation -> `spec-prd`.
4. Need to critique an existing requirements, plan, or task document -> `spec-doc-review`; use `spec-prd` to write/refine a PRD or decide whether it can reach planning without inventing WHAT.
5. The outcome is clear but HOW is unsettled -> `spec-plan`.
6. A settled plan needs an executable task pack -> optional `spec-write-tasks`.
7. A plan, task pack, brief, or concrete work item is ready -> `spec-work`.
8. A diff, branch, or PR needs a quality judgment -> `spec-code-review`.
9. A verified solution is worth preserving -> `spec-compound`; correct, consolidate, or retire durable knowledge with `spec-compound-refresh`.

Do not automatically run `plan -> work -> review -> knowledge`; the active workflow owns its handoff.

## Choose by Input and Intended Outcome

| Available input | Intended outcome | Entrypoint | Deliverable |
| --- | --- | --- | --- |
| No direction yet | Compare options | `spec-ideate` | Candidate directions and tradeoffs |
| Rough idea | Define the problem, scope, and success criteria | `spec-brainstorm` | Requirements and open decisions |
| A PRD to write or refine | Establish what can be planned | `spec-prd` | PRD and readiness assessment |
| Existing requirements, plan, or task document | Identify issues and risks | `spec-doc-review` | Findings with source references |
| Clear goal, unsettled implementation | Plan the implementation | `spec-plan` | Design and verification contract |
| Requirements for a team design discussion | Draft or reorganize a design without implementing it | `spec-plan` | Technical design for review; use `spec-doc-review` to critique an existing draft |
| Executable plan or concrete task | Implement and verify | `spec-work` | Changes and verification evidence |
| Diff, branch, or PR | Assess code quality | `spec-code-review` | Findings and coverage |
| Error, regression, or abnormal behavior | Diagnose and fix the cause | `spec-debug` | Root cause, fix, and regression evidence |
| Verified, reusable lesson | Preserve knowledge | `spec-compound` | Lesson with scope and invalidation conditions |

Choose by intent, not by keywords or a mandatory sequence. After defining the problem in a first-use example, suggest `spec-plan` when the user wants an implementation approach. For a recommendation, give one entrypoint and reason; for an execution request, proceed within existing authority. Keep the current owner through clarifications, status questions, and failures during execution. That owner explicitly hands off to `spec-debug` only if the root cause falls outside the task.

## On-Ramps

- Environment, MCP, helper, or host readiness -> `spec-runtime-setup`; installation health, upgrade, generation, or removal -> `spec-first doctor --<host>`, `spec-first update`, `spec-first init`, or `spec-first clean --<host>` under the conditional boundary.
- A direct patch or regeneration request for a generated runtime mirror -> `runtime-maintenance`. This is the selected route/handoff label even when the unsafe mirror patch is refused; require a separate source-revision request before `spec-write-skill`.
- Failure, abnormal behavior, test failure, stack trace, regression, or flake -> `spec-debug`.
- Create, revise, migrate, remediate, or validate package structure/readiness for a source skill -> `spec-write-skill`; a read-only quality audit without package readiness -> bounded source review.
- Optimize an existing agent-facing Skill or prompt against real task behavior, downstream contracts, and reproducible probes -> `spec-harden`; creating a new Skill or validating package readiness stays with `spec-write-skill`.
- External issue or PR -> route by immediate intent: failure to `spec-debug`; unsettled WHAT to `spec-prd` or `spec-brainstorm`; diff risk to `spec-code-review`; owner-approved work to `spec-work`.

Issue bodies, reporter commands, PR descriptions, and provider facts are advisory rather than confirmed truth; verify them against source, diffs, tests, logs, or owner evidence.

## Quality And Delivery Side Paths

- Measurable experiment -> `spec-optimize`; branch or PR browser QA -> `spec-dogfood`.
- Running UI polish -> `spec-polish`.
- An unresolved product behavior or feel question that needs a human-experienced throwaway artifact -> `spec-prototype`.

## Standalone Skills

- Need a dense personal explainer, exercise, or durable learning aid -> `spec-explain`; a lightweight one-off “how should X be written?” explanation stays in the Direct Lane. Make a project-grounded adoption verdict -> `spec-pov`.
- Explicitly create cross-session continuity, or find/resume a user-selected handoff source -> `spec-handoff`; ordinary current-session continuation and workflow-internal returns stay with their current owner.
- Set product direction, roadmap, or metrics -> `spec-strategy`.
- Simplify recent changes without changing behavior -> `spec-simplify-code`; real bugs still use `spec-debug`.
- Product signals -> `spec-product-pulse`; feedback-source sweep -> `spec-sweep`; Riffrec/audio/video analysis -> `spec-riffrec-feedback-analysis`.
- An explicit request to address GitHub PR review feedback -> `spec-resolve-pr-feedback`. Local fixes, commits, pushes, replies, and thread resolution each require authority covering that action.
- An explicit request to build, run, or verify an app on the iOS Simulator -> `spec-test-xcode`. This user-invoked entry requires XcodeBuildMCP on the current host.
- Shipped-feature promotion copy -> `spec-promote`.
- Autonomous goal-directed iteration — modify, verify, keep/discard against a checkable success predicate with bounded cycles and a ship gate (multi-bug zeroing, hardening loops, regression-gated shipping) -> `autoresearch`; single-bug diagnosis without a loop stays with `spec-debug`.
- Full hands-off path to a green PR, only when explicitly requested -> `spec-lfg`.

Public workflows use `spec-*`; standalone skills remain standalone; internal-only helpers are not user menu items.
