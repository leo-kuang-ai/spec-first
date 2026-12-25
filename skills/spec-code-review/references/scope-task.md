# Task-Scoped Review Scope

Read with `scope.md` only when `task-pack:`, `task:`, and `task-context:` are present. Owns caller-captured attribution, file isolation labels, and bounded live plan context; runs before `base:` fast path; strictly report-only (never enables Stage 5c, checkout mutation, commit, push, PR, or tickets).

## Intake & Pre-Dispatch Validation

Local, readable caller context inside authorized work-run/artifact root (`spec-code-review-task-context/v1`): `schema_version`, `task_pack_digest` (`sha256:<64-hex>`), `source_plan`, `source_plan_section_titles`, `work_run_base`, `pre_task_dirty_files`, `pre_task_untracked_files`, `pre_task_file_facts` (`[{path, base_content_sha256, pre_task_content_sha256}]`), `task_delta_files` (`[{path, change_kind: modified|added|deleted|renamed, old_path, current_content_sha256}]`), `task_owned_untracked_files`.

Caller captures pre-task facts before mutation (reviewer never reconstructs them). Normalize to repo-relative POSIX paths; reject absolute paths, `..`, generated mirrors, secret paths, duplicates/conflicts, and out-of-surface rename endpoints. Validate before dispatch:
1. Task pack has one `Task Pack Contract` JSON block and one Task Card matching `task:` (else `status: failed`).
2. Task-pack SHA-256 == `task_pack_digest` (else `status: failed`, `required_gate_eligible: false`, `task-pack-digest-drift`).
3. Task-pack `source_plan`, optional `plan:`, context `source_plan`, and `work_run_base`/`base:` agree (else failed scope contract).
4. Allowed surface = Task Card `files` + narrowly bounded `expected_side_effects` (`review_focus` guides without suppressing correctness findings).
5. Every delta path has pre-task facts; `renamed` includes both `old_path` and `path` in task bundle/`scope.changed_files`/count (non-renames omit or `null`); current file hashes match `current_content_sha256` (`absent` if deleted). Missing/drifting/contradictory attribution -> `status: degraded`, `task-scope-unattributed`, `required_gate_eligible: false`.

## Live Plan Context & Isolation

`source_plan_section_titles` carries only plan path + exact headings (never body bytes, hashes, byte offsets, anchors, or a second schema). Readable path + >= 1 title -> re-read live checkout file and use named sections only; missing path/title/labels -> `plan_context_mode: diff-only` with `task-plan-unreadable` / `task-plan-section-unreadable` / `task-plan-section-hints-missing` (never fail solely for missing additive context).

- `exact-file`: `base_content_sha256 == pre_task_content_sha256` (incl. `absent == absent`).
- `cumulative-file`: hashes differ -> include full diff vs `base:`, disclose pre-existing/earlier work (`pre_existing` allowed on unrelated hunks).
- Task-owned new file: in `task_delta_files` + `task_owned_untracked_files`, `absent` at base/pre-task, exists now, allowed -> include addition patch/bounded content (no `/dev/null` assumption).
- Pre-existing untracked: untouched -> excluded/disclosed; claimed by delta -> degraded + `required_gate_eligible: false`.
- Scope expansion outside allowed surface -> `status: failed`, `task-scope-expansion`; unattributed changed/untracked path -> degraded `task-scope-unattributed`.

Aggregate `task_diff_isolation`: `exact-file | cumulative-file | mixed | degraded` (only `degraded`/failed sets `required_gate_eligible: false` prior to findings). Keep `BASE` as the work-run baseline (not a pre-task snapshot); set `FILES`, `DIFF`, `scope.changed_files`, and `diff_sha256` from the attributed task bundle (keeping excluded pre-task untracked and included task-owned untracked separate) and recheck pack digest, task paths, and attribution before handoff. Pass Task Card, digests, `source_plan`, `source_plan_section_titles`, `plan_context_mode`, declared/delta files, isolation map/aggregate, `review_focus`, and limits to all reviewers and validators; requirements completeness covers only this Task Card's cited refs.
