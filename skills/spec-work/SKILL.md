---
name: spec-work
description: "Execute a settled plan, validated task pack, spec, or bounded prompt (standalone or caller-owned). Route bugs/fixes to spec-debug, full PR shipping to spec-lfg, PR comments to spec-resolve-pr-feedback."
argument-hint: "[Plan doc path or description of work. Blank to auto use latest plan doc]"
---

# Work Execution Command

Execute a settled code plan, validated task pack, `knowledge-work` plan, or bounded implementation prompt from canonical source.

**Invocation:** `[mode:return-to-caller] [<plan-path> | <work-description>]` (blank auto-selects latest active code plan in `docs/plans/`; aliases: `mode:caller-owned-tail`, `caller:lfg`).

<input_document> #<invocation arguments supplied by the current host> </input_document>

## Boundaries

- **Evidence & ownership:** Graph/provider hits are `provider_untrusted` orientation only; ground edits/claims in the plan, live source, tests, logs, contracts, and owner evidence. Scripts prepare facts; LLMs judge semantic fit. Edit canonical source only — never generated host mirrors.
- **Hard exits (`loud convention`):** Unresolved `target_repo`/dirty overlap/source owner, invalid or `requirements-only` metadata, task-pack/plan drift, scope-changing discovery, failed required review/verification, or missing mutation/commit/landing authority. Only verification schema checks (`verification-run-summary` + `honest-closeout`) are script-enforced; required-proof reconciliation and all other exits are LLM-owned.
- **Closeout & scenarios:** Skipping simplify/review never waives `references/shipping-workflow.md` closeout (`verification-run-summary` -> `honest-closeout` -> standalone `plan-status complete`). High-risk scenario overrides (`docs/contracts/workflows/scenario-capability-matrix.md`): `foreign-residual-workspace` -> `blocked-action-required`; missing optional tools -> `fallback-only`; `non-git-build-workspace` -> `partial`.
- **Long-task evidence:** For multi-phase or unattended work, load `references/decision-ledger.md` and append route changes, checkpoints, blockers, reverts and completed units to the run-local ledger. The ledger supplements immutable run state and verification receipts. It never proves completion by itself.

## Reference Trigger Map

Read each owner before its phase (reuse in-context if unchanged; re-read on recovery, edits, new triggers, or Return-to-Caller exit). Resolve `references/...` from this skill's root; if unreadable, preserve state and return blocked.

- Phase 0 triage -> [Input triage](references/input-triage.md) (block if unread)
- Phase 1 setup -> [Workspace setup](references/workspace-setup.md) (lock `target_repo`, dirty overlap, source owner, tracker, engine)
- Bare prompt / bounded plan read -> [Work intake](references/work-intake.md) (no tasks until clear)
- `type: task-pack` -> [Work intake and task pack](references/work-intake-and-task-pack.md) (validation handoff)
- `execution: knowledge-work` -> [Non-code execution](references/non-code-execution.md) (exit code lifecycle)
- Pre-write/test/fix/dispatch/commit/land -> [Execution strategy](references/execution-strategy.md) (missing auth -> inline `dispatch_authorization_missing`, `capability_probe: not_applicable`; ambiguous -> `worker_capability_unproven`)
- Non-default engine -> [Execution engines](references/execution-engines.md) (inline fallback)
- Phase 2 before any write -> [Implementation loop](references/implementation-loop.md) (orchestrator-only commits; preserve pre-existing dirty work)
- Pre-behavior edit / coverage -> [Feedback and tests](references/feedback-and-tests.md)
- Pre-durable-surface / simplify -> [Implementation quality](references/implementation-quality.md) (`reuse / extend / compose / new`)
- Phase 3–4 (Standalone) -> [Shipping workflow](references/shipping-workflow.md) (`spec-code-review mode:agent` report-only JSON, targeted manual, or mechanical -> **Residual Work Gate**; headless never auto-accepts risk)
- Actionable review findings -> [Review findings followup](references/review-findings-followup.md) (JSON filter, file batches, no rerun)
- Residual tracker filing -> [Tracker defer](references/tracker-defer.md) (`no_sink`)
- Immediately before caller return -> [Return to caller](references/return-to-caller.md)

## Anti-Rationalization Red Flags

| Rationalization | Response |
| --- | --- |
| "Tests probably pass." | Run slice checks, inspect exit/log evidence, report pass or not-run reason. |
| "Plan says new wrapper." | Recheck `reuse / extend / compose / new` against live source; reject empty wrappers. |
| "Clean up nearby code." | Stay in scope; route unrelated debt to residual/defer sinks. |
| "Orphaned files do not matter." | Delete only this run's orphans and rerun affected checks. |

## Return-to-Caller Mode

Implement and locally verify only (skip Phase 3–4 simplify/review/PR/CI/lifecycle; keep structured closeout). Re-read `references/return-to-caller.md` right before return (`plan_status_completion_candidate`, `standalone_shipping_skipped: true`). If unreadable, preserve state and emit only `status: blocked`, `plan_path`, `changed_state`, `blockers`, `recovery_path`; never enter standalone tail.
