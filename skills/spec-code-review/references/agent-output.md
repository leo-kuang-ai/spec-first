# JSON Output (`mode:agent` only)

Use the result from `finish-review.md` after shared finalization. Keep the validation records private. Independent review and validation requirements apply in this mode.

### Serialization

Emit one bare JSON object with no preamble, progress, code fence or trailing text. When the artifact directory is writable, save the identical payload as `review.json`.

`mode:agent` does not apply fixes — the caller does — so there is no `applied_fixes` field; the handoff is `actionable_findings`. Applied work surfaces only in the default-mode markdown Applied section (Stage 5c/6).

Use the following fields for completed and degraded reports. Substitute actual JSON values for placeholders.

```json
{
  "status": "complete | degraded",
  "verdict": "Ready to merge | Ready with fixes | Not ready",
  "mutation_policy": "report-only",
  "commit_authorization": "authorized | missing",
  "scope": {
    "base": "<resolved base SHA or PR marker with base_ref_oid>",
    "branch": "<reviewed branch or null>",
    "head_sha": "<reviewed commit or null for unborn HEAD>",
    "diff_sha256": "sha256:<64-hex>",
    "pr_url": null, "target": "worktree", "changed_files": [], "files_changed": 0
  },
  "intent": "<2-3 line summary>",
  "intent_confidence": "explicit | inferred | uncertain",
  "reviewers": ["correctness", "security"],
  "findings": [],
  "actionable_findings": [],
  "triage_groups": [],
  "pre_existing_findings": [],
  "requirements_completeness": null,
  "learnings": [],
  "agent_native_gaps": [],
  "deployment_notes": [],
  "residual_risks": [],
  "testing_gaps": [],
  "coverage": {
    "task_scope": null, "reviewed_files": [], "high_risk": false, "behavior_checks": [], "required_gaps": [], "validation": {"dispatched": 0},
    "dispatch_reason_code": null,
    "scenario_capability": "full | bounded | partial | fallback-only | blocked-action-required",
    "verification_evidence": {
      "status": "recorded | not-produced | degraded",
      "run_summary_ref": "<repo-relative ref or null>",
      "closeout_verdict": "verified | degraded | unsupported | not-run",
      "reason_code": "<structured reason code>",
      "checks": [],
      "limitations": []
    }
  },
  "artifact_path": "<absolute path or null>",
  "artifact_write_status": "written | unavailable | partial",
  "run_id": "<run-id>"
}
```
Use the frozen scope count and identity. Preserve target, rename pairs and index differences where applicable. Populate the coverage arrays from actual review and command results. Include `scope.base_ref_oid` for PRs and the actual merge base when known. In task mode bind `scope.task_id`, `scope.task_pack_digest` and the attributed bundle digest. Keep checkout and guard facts distinct. On degraded coverage set `verdict: Not ready` and mark the required gate ineligible.
When task context is active, `coverage.task_scope` is an object with `task_id`, `task_pack`, `expected_task_pack_digest`, `observed_task_pack_digest`, `source_plan`, `source_plan_section_titles`, `plan_context_mode`, `work_run_base`, `declared_files`, `task_delta_files`, `task_owned_untracked_files`, `pre_task_dirty_files`, `pre_task_untracked_files`, `pre_task_overlap`, `review_focus`, per-file isolation, aggregate `task_diff_isolation`, `required_gate_eligible`, and `limitations`. Outside task mode it remains `null`.

`coverage.verification_evidence` is always present in `mode:agent`. It reports a repo-relative `run_summary_ref` and `closeout_verdict` only when Stage 5d recorded commands this review actually executed. Pure review judgment uses `status: not-produced` with `reason_code: no-targeted-command-executed`; never turn persona/validator coverage into a fake check.

After verification, the `findings` shall retain `validation_status`, `protected_subject`, and `validation_reason`; unresolved items are for reporting purposes only, and the original reviewer shall not self-verify them.

Each `findings` entry carries `#`, `title`, `severity`, `file`, `line`, `confidence`, `autofix_class`, `owner`, `requires_verification`, `pre_existing`, `first_evidence`, `why_it_matters`, nonempty `evidence` array, `reviewers`, validation fields and an optional `suggested_fix`. Only the `--finalize` result can supply the queue. Each entry requires `confirmed`, including independent confirmation for P0/P1. Preserve any `conflicting_subjects` categories as unresolved and report-only until source evidence supports splitting or reclassifying the claims, then revalidate.

`actionable_findings` includes only items with `gated_auto` or `manual` and owner set to `downstream-resolver`, excluding `unresolved` and `rejected`; retains the same fields and stable `#`.

Each `triage_groups` entry has `title`, `findings` (stable numbers), `context`, `preferred_resolution` and `why`. References must resolve in `findings`, which can include human or release owners. Intersect with `actionable_findings` before planning any action. `grouping:off` returns `[]`.

Return `status: failed` and `reason` for an unsuccessful review when a valid report shape cannot be produced. Include any collected findings and drift facts on mutation failure, but do not send that response through `--finalize`. All reviewers failing, or an interrupted/incomplete review with valid scope, reviewers, and coverage structure, returns top-level `status: degraded` with collected findings, `verdict: Not ready`, and concrete missing scope/reviewers in `coverage.required_gaps`. Never introduce a non-standard top-level `partial` status or mark `pending` work as `completed`. For a skipped PR or verified empty local scope use `status: skipped`, the specific reason and applicable exclusions. Failed or skipped outcomes never authorize action.
