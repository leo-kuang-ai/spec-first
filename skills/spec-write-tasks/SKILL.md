---
name: spec-write-tasks
description: "Compile a settled local spec-plan into an optional derived task pack for spec-work, or validate an existing local task pack. Use for explicit plan-splitting or high-complexity plans; not for plan authoring, execution, unresolved scope, or small plans."
---

# `spec-write-tasks`

Optional derived layer between `spec-plan` (single source of truth) and `spec-work`. Never executes code. Compiles a settled local source plan into a derived task pack, validates an existing task pack, or returns a no-task-pack decision.

## Workflow Contract

- **Inputs:** one local source plan path, existing local task-pack path, or bare task-splitting request resolving to one local plan (if ambiguous, ask). Reject remote repos, packages, marketplace IDs, generic task lists, and unresolved scope.
- **Outputs:** one branch (`compile`, `skip`, `return-to-plan`, `draft-only`, `validate-only`) + final decision envelope. Executable packs live under `docs/tasks/` with artifact-root-relative POSIX `source_plan`, canonical `source_plan_hash`, `generated_by: spec-write-tasks`, `mode: derived`, and one `Task Pack Contract` JSON block. Executable identity is `source-plan-path+body-hash` (`spec_id` is an optional compatibility trace).
- **Failure reason codes:** `source_plan_missing`, `ambiguous_plan`, `wrong_chain`, `stale_hash`, `unverifiable_hash`, `invalid_contract`, `repo_scope_missing`, `scope_gap`.
- **Consumers:** `spec-work`, high-risk `spec-doc-review` handoff, human reviewers, downstream review/compound workflows.
- **Scenario capability:** follows `docs/contracts/workflows/scenario-capability-matrix.md` (default, overrides: none).

## Core Rules

1. `spec-plan` is always the single source of truth; a task pack never alters scope, acceptance criteria, non-goals, repo ownership, or product decisions, and is never progress/approval state.
2. Compile executable tasks ONLY from `status: active` formal plans (`completed`/`partially-shipped`/`superseded` return `source_plan_non_active` to `spec-plan` Phase 0.1 without touching old pins; legacy plans without managed status emit `source-plan-lifecycle-unmanaged`; `type: design-review` drafts are never executable sources).
3. `--repo <artifact-root>` selects artifact/source resolution root only—never downstream mutation `target_repo`. In parent workspaces, plan or task pack must name `target_repo` (missing → `return-to-plan`).
4. `context_refs` are bounded reading pointers (not scope authority); source orientation is advisory and bounded. Scripts validate identity, freshness, structure, hashes, concrete paths, and same-wave overlap; LLM/reviewers judge semantic quality.
5. Never assign or hand-edit generated host runtime mirrors (`.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`) as source fixes. Never list maintainer-only `evals/` or repo-local validation reports as runtime dependencies.

## Execution & References

- Read [Task Quality Guide](references/task-quality-guide.md) for input/source-plan readiness, bounded orientation, traceability, vertical slices, fan-out, and field quality.
- Read [Task Pack Schema](references/task-pack-schema.md) when compiling (10 body sections + canonical `Task Pack Contract` JSON block).
- Read [Execution Handoff Contract](references/execution-handoff-contract.md) for branch outputs, hash rules, high-risk review handoff, and the required final decision envelope.

## Final Decision Envelope Gates

Every run emits the compact envelope (`decision`, `reason_code`, `identity_basis`, `artifact_root`, `repo_root`, `reason`, `source_plan`, `task_pack`, `task_pack_validity`, `deterministic_handoff`, `validity_scope`, `semantic_posture`, `dispatch_authorization`, `validation`, `orientation`, `next_action`):
- **CLI validation gate:** run `spec-first tasks validate <task-pack-path> --repo <artifact-root> --json` and `spec-first tasks hash <plan-path> --repo <artifact-root> --json` before reporting `deterministic_handoff: true` or populated `validation` (copy portable `source_plan`; without usable CLI JSON, report `deterministic_handoff: false` and `validation: null`).
- **Handoff gate:** allow `next_action: spec-work-task-pack` ONLY when `deterministic_handoff: true` AND `semantic_posture` is `generated-this-run` or `reviewed-existing` (with current evidence metadata/verifiable review ref—never a bare claim).
- **Dispatch gate:** set `dispatch_authorization: authorized` ONLY with a bounded continuation or doc-review outcome ref; otherwise `missing`.
- **High-risk packs:** return `next_action: review-task-pack` with one reason and copy-ready `spec-doc-review mode:headless mutation:report-only output:json roster:full <task-pack-path>` (byte-preserving; parse `task_pack_outcome` fail-closed; `Review complete` alone never establishes `reviewed-existing`; never auto-dispatch unless all bounded continuation conditions in `references/execution-handoff-contract.md` hold).
