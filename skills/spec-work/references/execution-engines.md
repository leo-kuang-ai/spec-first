# Execution Engines

Chosen once after Phase 0 confirms `implementation-ready` + `execution: code` or task-pack intake passes (legacy -> `references/execution-strategy.md`; knowledge-work -> `references/non-code-execution.md`). Engines control *how* implementation runs, never tail ownership, dispatch/commit/landing authority, or task-pack checkpoints.

## 1. Probe & Select (Recommend One Path)

Non-default engines require **both** explicit user/upstream selection and live current-session callable capability (docs/host names are advisory):
- **Inline / authorized workers (default):** Always available inline; workers need `worker_dispatch_authorization: authorized` + `worker_dispatch_capability: available` (else inline with `dispatch_authorization_missing` / `subagent_capability_missing` / `worker_capability_unproven`). Default for sequential/modest U-IDs, shared files, and validated task packs (non-default engines may run task packs only if they return control at each task boundary for pin/delta/review gates).
- **Goal-mode:** Callable goal primitive + explicit selection (never in Return-to-Caller or when a goal already owns the run; fallback = inline).
- **Dynamic-workflow:** Callable orchestration primitive with structured checkpoints/returns + explicit selection (fallback = inline/authorized workers). Fits large fan-out (disjoint U-IDs, sweeps, migrations).

## 2. Run, Copyable Prompts, And Tail Ownership

Standalone without callable primitive: recommend non-default only when warranted; continue inline unless selected. Return-to-Caller: never emit copyable prompts (strands caller); run inline/authorized workers or block. Plan-agnostic standalone prompts (substitute only `<plan-path>`, `<4,000` chars; never copy plan commands/files/U-IDs/DoD or hard-code PR policy):

```text
/goal Implement <plan-path> to its Definition of Done.

The plan is the authority — scan headings, read the Goal Capsule, and execute units in dependency order (reading each unit plus cited R/F/AE/KTD as you go). Run Verification Contract gates and satisfy unit test scenarios. Track progress outside the plan body.

Own the implementation and quality-check tail: run simplification and code review when criteria apply, apply authorized eligible fixes, and surface residuals. Commit/landing need separate explicit authorization (plan preferences alone do not grant it). Surface genuine scope/plan blockers instead of guessing.

Done when every non-deferrable Per-Unit DoD row has observed verification, required Verification Contract checks pass or state N/A, simplify/review ran or skipped with reason, dead-end code is removed, plan body is untouched, and standalone shipping handled Markdown lifecycle closeout. State uncommitted/landing status honestly and re-check plan units, Verification Contract, and DoD against the final diff.
```

```text
ultracode: Execute <plan-path> as an end-to-end dynamic workflow.

Use the plan as authority around Implementation Units and Definition of Done. Parallelize only independent U-IDs with disjoint file ownership, keep intermediate results inside the workflow, run simplify/review/verification inside the workflow tail, and return changed files, completed U-IDs, verification results, residuals, and blockers.
```

Standalone resumes `references/shipping-workflow.md` Phase 3–4 (`plan-status complete` if eligible; commits/landing only if authorized). Return-to-Caller ends at `references/return-to-caller.md` (`standalone_shipping_skipped: true`, no status write/commit/push/PR). Track progress outside the plan body.
