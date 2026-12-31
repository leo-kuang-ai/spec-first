# Execution Handoff Contract

Defines the final decision envelope, deterministic validation rules, hash rules, and high-risk review handoff for `spec-plan mode:tasks` (`task-pack-schema.md` owns document/card schema).

## Final Decision Envelope (Run Summary, Not Persisted State)

```yaml
decision: compile | skip | return-to-plan | draft-only | validate-only
reason_code: source_plan_missing | ambiguous_plan | wrong_chain | stale_hash | unverifiable_hash | invalid_contract | repo_scope_missing | scope_gap | small_plan | task_pack_compiled | task_pack_validated | not_applicable
identity_basis: source-plan-path+body-hash
artifact_root: <canonical artifact/source resolution root> | null
repo_root: <compat alias equal to artifact_root> | null
source_plan: docs/plans/... | null
task_pack: docs/tasks/... | null
task_pack_validity: valid | draft | stale | wrong-chain | invalid | unverifiable | not-applicable
deterministic_handoff: true | false
validity_scope: identity-freshness-structure-only
semantic_posture: generated-this-run | reviewed-existing | unchecked-existing | not-applicable
reason: <one sentence>
dispatch_authorization: authorized | missing | not_required | not_applicable
validation:
  spec_id: matched | missing | mismatch | not_checked
  source_plan_hash: matched | missing | mismatch | unavailable | not_checked
  hash_tool: available | unavailable
  source_plan_path: resolved | missing | invalid | not_checked
  task_pack_contract: valid | invalid | not_checked
orientation:
  provider: direct-repo-reads | lsp | mixed | skipped
  posture: bounded | degraded | skipped-small-plan | unavailable
  evidence_refs: []
  limitations: []
next_action: spec-work-task-pack | review-task-pack | spec-work-plan | revise-plan | stop
```

Always emit a Failure Mode `reason_code` on stop/downgrade/rejection (`small_plan`, `task_pack_compiled`, `task_pack_validated`, `not_applicable` only when no failure mode applies).

## Branches

- `compile`: task-ready settled plan where slicing reduces risk/context → executable pack + envelope (`next_action: spec-work-task-pack`, or `review-task-pack` if high-risk).
- `skip`: small/low-risk plan → no pack, `reason_code: small_plan`, `next_action: spec-work-plan`.
- `return-to-plan`: missing scope/acceptance/architecture/repo/verification → no executable pack, failure `reason_code`, `next_action: revise-plan`.
- `draft-only`: non-executable outline → `next_action: revise-plan | stop`.
- `validate-only`: checks existing pack → `spec-work-task-pack` only when valid + semantically reviewed.

## Deterministic Validation & Hash Rules

Run against one explicit `--repo <artifact-root>` (artifact resolution root only, never mutation authority):
```bash
spec-first tasks validate <task-pack-path> --repo <artifact-root> --json
spec-first tasks hash <plan-path> --repo <artifact-root> --json
```
- Transcribe `identity_basis`, `artifact_root`, `repo_root`, portable `source_plan`, `deterministic_handoff`, and complete `validation` directly from CLI JSON (never replace real failed results with `null`).
- When validation was not performed or returned no usable CLI JSON, emit `validation: null` and `deterministic_handoff: false` with the exact reason in `orientation.limitations` and `reason` (never fabricate `hash_tool: unavailable` on an unprobed prohibited tool, or `source_plan_path: resolved` from direct reads). If `tasks` subcommand is missing/unknown, emit `unverifiable_hash`, `deterministic_handoff: false`, downgrade to `draft-only`.
- `next_action: spec-work-task-pack` requires `deterministic_handoff: true` + `semantic_posture: generated-this-run` (current-run hash) or `reviewed-existing` (with current evidence metadata/verifiable review ref; bare claim degrades to `unchecked-existing`).
- `dispatch_authorization: authorized` requires a bounded continuation or doc-review outcome ref; else `missing`.
- **Canonical body hash (`sha256:<64-hex>`):** UTF-8 text, normalize `CRLF`/`CR` → `LF`, strip complete leading `---` frontmatter block (fail closed if unclosed), hash remaining Markdown body verbatim. `spec_id` is an optional compatibility trace (mismatch when both present → `wrong_chain`; missing on either side → `validation.spec_id: missing` + limitation `task-pack-spec-id-trace-missing`, still executable). Never use `pending-tooling`, `unknown`, empty, or guessed hashes.
- **Lint boundary:** scripts check frontmatter, `source_plan` existence, hash format, `Task Pack Contract` JSON, unique `task_id`, valid dependencies, concrete repo-relative paths, and same-wave overlap. Scripts never judge semantic splitting or `review_gate` necessity.

## High-Risk Review Handoff

Select `next_action: review-task-pack` for packs with `review_gate: required`, shared contracts, public workflow prose, source/runtime boundaries, security/release/CI surfaces, or high task/dependency complexity. Emit one concrete reason + copy-ready `spec-doc-review mode:headless mutation:report-only output:json roster:full <task-pack-path>`.

Auto-continue into `spec-doc-review` ONLY when ALL hold: (1) `deterministic_handoff: true` and high-risk criteria matched, (2) parent workflow or user explicitly authorized this single bounded continuation (invoking `spec-plan mode:tasks` alone does not), (3) interactive host exposes its doc-review entrypoint, (4) targets ONLY this pack without further chaining or worker/persona dispatch.

Parse exactly one JSON object fail-closed: require `output_mode: json`, `mutation_policy: report-only`, `mutation_reason: task-pack-derived-artifact`, `review_status: complete`, `fixes_applied: 0`, `terminal_signal: Review complete`, and `task_pack_outcome.source_plan === source_plan.path` (any mismatch/missing field → `incomplete`, stop). Promote to `semantic_posture: reviewed-existing` + `spec-work-task-pack` ONLY when `task_pack_outcome` also has `review_result: passed`, `next_action: spec-work-task-pack`, `deterministic_handoff: true`, `task_pack_validity: valid`. `blocked` routes back per outcome; `incomplete` halts.
