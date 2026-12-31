# JSON Output (`mode:agent` only)

Use finalized output from `references/finish-review.md` (keep validation records private). Emit ONE bare JSON object (no preamble, progress, fence, or trailing text) and save identical payload to `review.json` when writable. No `applied_fixes` field (caller acts from `actionable_findings`).

```json
{
  "status": "complete | degraded", "verdict": "Ready to merge | Ready with fixes | Not ready",
  "mutation_policy": "report-only", "commit_authorization": "authorized | missing",
  "scope": {"base": "<sha|pr-marker>", "branch": "<name|null>", "head_sha": "<sha|null>", "diff_sha256": "sha256:<64-hex>", "pr_url": null, "target": "worktree", "changed_files": [], "files_changed": 0},
  "intent": "<2-3 lines>", "intent_confidence": "explicit | inferred | uncertain", "reviewers": ["correctness"],
  "findings": [], "actionable_findings": [], "triage_groups": [], "pre_existing_findings": [],
  "requirements_completeness": null, "learnings": [], "agent_native_gaps": [], "deployment_notes": [], "residual_risks": [], "testing_gaps": [],
  "coverage": {
    "task_scope": null, "reviewed_files": [], "high_risk": false, "behavior_checks": [], "required_gaps": [],
    "validation": {"dispatched": 0}, "dispatch_reason_code": null,
    "scenario_capability": "full | bounded | partial | fallback-only | blocked-action-required",
    "verification_evidence": {"status": "recorded | not-produced | degraded", "run_summary_ref": "<ref|null>", "closeout_verdict": "verified | degraded | unsupported | not-run", "reason_code": "<code>", "checks": [], "limitations": []}
  },
  "artifact_path": "<abs-path|null>", "artifact_write_status": "written | unavailable | partial", "run_id": "<run-id>"
}
```

- Bind frozen scope identity/count, target, rename pairs, index delta, PR `scope.base_ref_oid` + merge base, and task `scope.task_id`/`task_pack_digest`/bundle digest. Degraded coverage -> `verdict: Not ready`, `required_gate_eligible: false`.
- Task mode populates `coverage.task_scope` (`task_id`, `task_pack`, `expected_task_pack_digest`, `observed_task_pack_digest`, `source_plan`, `source_plan_section_titles`, `plan_context_mode`, `work_run_base`, `declared_files`, `task_delta_files`, `task_owned_untracked_files`, `pre_task_dirty_files`, `pre_task_untracked_files`, `pre_task_overlap`, `review_focus`, per-file isolation, `task_diff_isolation`, `required_gate_eligible`, `limitations`); `null` otherwise.
- Always include `coverage.verification_evidence`: `run_summary_ref` + `closeout_verdict` only for executed Stage 5d commands; pure review uses `status: not-produced`, `reason_code: no-targeted-command-executed`.
- `findings` items carry `#`, `title`, `severity`, `file`, `line`, `confidence`, `autofix_class`, `owner`, `requires_verification`, `pre_existing`, `first_evidence`, `why_it_matters`, non-empty `evidence`, `reviewers`, `validation_status`, `protected_subject`, `validation_reason`, optional `suggested_fix`. Queue comes solely from `--finalize`: `actionable_findings` includes only `confirmed` (`gated_auto`/`manual`, `owner: downstream-resolver`, P0/P1 independently confirmed, `conflicting_subjects` held unresolved). `triage_groups` (`{title, findings, context, preferred_resolution, why}`) resolve in `findings` (`grouping:off` -> `[]`).
- **Non-complete:** invalid shape -> `status: failed` + `reason` (skip `--finalize`; include findings/drift on mutation failure). Interrupted/all-failed with valid shape -> `status: degraded`, `verdict: Not ready`, concrete `coverage.required_gaps` (never top-level `partial` or `pending` as `completed`). Skipped PR/empty diff -> `status: skipped` + reason + exclusions. Failed/skipped never authorize action.
