# Task Pack Schema

Defines derived task-pack structure and field contracts (`docs/tasks/YYYY-MM-DD-NNN-<type>-<slug>-tasks.md`). Task packs are derived execution inputs, never a second plan.

## Frontmatter

```yaml
---
title: "<Task Pack Title>"
type: "task-pack"
status: "derived" # executable handoff; unverified drafts use "draft"
date: "2026-04-26"
spec_id: "YYYY-MM-DD-NNN-<slug>" # optional compatibility trace
source_plan: "docs/plans/YYYY-MM-DD-NNN-<type>-<slug>-plan.md" # artifact-root-relative POSIX path
source_plan_hash: "sha256:<64-hex>" # canonical body hash from `spec-first tasks hash`
generated_by: "spec-plan" # legacy "spec-write-tasks" also accepted by validator
mode: "derived" # transient slices are non-executable
source_sections: ["Requirements", "Scope Boundaries", "Implementation Units"]
target_repo: "<optional child repo for parent-workspace single-repo work>"
---
```

- **Executable identity:** `source-plan-path+body-hash` via `spec-first tasks hash <plan-path> --repo <artifact-root> --json` (UTF-8, LF-normalized, leading `---` frontmatter stripped, remaining body hashed verbatim). `spec_id` mismatch when both sides carry it → `wrong_chain`; missing on either side → `task-pack-spec-id-trace-missing` (still executable).
- **Mutation path facts:** task `target_repo` overrides frontmatter `target_repo`, which inherits source-plan `target_repo` (must resolve to a Git repo root inside `artifact_root`; parent workspaces must declare child target explicitly). Shared path validation rejects Git metadata, secret-denied paths, and managed runtime surfaces across all supported hosts (`.claude/**`, `.codex/**`, `.agents/skills/**`, `.agents/spec-first/agy/**`, `.cursor/**`, `.kiro/**`, `.qoder/**`, `.opencode/**`, `.zcode/**`, `.pi/**`, `.dsh/**`). `execution_focus[].resolved_target_repo` records the checked root; same-wave overlap is keyed by `(resolved_target_repo, file_path)`.
- **Non-executable drafts:** allowed only with `status: "draft"`, `mode: "transient"` (or explicit `Validation Notes`), non-disguised `source_plan_hash`, and no `spec-work` handoff.

## Body Structure (10 Sections)

1. `Overview` · 2. `Source Summary` (source path, branch, consumed sections, scope boundaries, unknowns—never restate plan body) · 3. `Traceability Matrix` (every source unit/requirement mapped to task(s) + validation focus, or marked `non-goal`/`already satisfied`/`deferred`; 1–2 task packs may use a 1-line summary in Overview) · 4. `Task Graph` (order, parallelism, shared prereqs) · 5. `Execution Waves` (string/number wave IDs; serialize file overlaps across waves—no same-wave overlap markers) · 6. `Task Pack Contract` · 7. `Task Cards` · 8. `Orientation Evidence` · 9. `Validation Notes` · 10. `Regeneration Rules`.

## Task Pack Contract

Exactly one fenced JSON block under `## Task Pack Contract` (the sole machine-readable source for validators; JSON wins on any conflict with human-readable Task Cards):

```json
{
  "schema_version": "task-pack/v1",
  "execution_waves": [
    {
      "wave": 1,
      "tasks": ["T001"]
    }
  ],
  "tasks": [
    {
      "task_id": "T001",
      "source_unit": "U1",
      "requirement_refs": ["R1"],
      "goal": "Validate the source, version, and structure of the task pack.",
      "dependencies": [],
      "files": ["src/cli/task-pack.js", "tests/unit/task-pack-command.test.js"],
      "test_focus": "Check a current task pack and a stale pack whose source plan has changed.",
      "done_signal": "The current pack passes validation; the stale pack is rejected for execution.",
      "wave": 1,
      "review_gate": "required",
      "review_focus": "Check that valid task packs still pass the new validation.",
      "stop_if": "Stop if the source plan's scope must change or the validator would have to judge task decomposition."
    }
  ]
}
```

**Maintenance contract:** `REQUIRED_TASK_FIELDS` / `ALLOWED_TASK_FIELDS` in `src/cli/task-pack.js` and the `## Task Cards` tables below are kept in strict bidirectional sync by `tests/unit/spec-write-tasks-contracts.test.js`. `expected_side_effects` must use repo-relative exact paths or bounded globs (never `**`). `review_gate` must be `optional` or `required` (or omitted).

## Task Cards

Human-readable mirror of `Task Pack Contract` JSON (update both together).

**Deterministic fields:**

| Field | Meaning |
| --- | --- |
| `task_id` | Stable identifier such as `T001` |
| `source_unit` | Matching plan `U-ID` when available |
| `requirement_refs` | Related Requirements / acceptance refs; required when `source_unit` is absent |
| `goal` | Task goal |
| `dependencies` | Prerequisite task IDs |
| `files` | Non-empty concrete repo-relative POSIX file paths (no globs, dirs, `.`, `..`, `...`, or backslashes) |
| `test_focus` | Primary verification focus |
| `done_signal` | Observable completion signal |
| `stop_if` | Concrete condition returning execution to `spec-plan` or user confirmation |
| `wave` | Execution wave |

**Quality task fields (shape-checked only; semantic adequacy is LLM/human judgment):**

| Field | Meaning |
| --- | --- |
| `context_refs` | Smallest plan sections, files, tests, contracts, or patterns to read (bounded pointers, not scope authority) |
| `entry_hint` | Suggested reading start point (not step-by-step commands) |
| `parallelizable` | Boolean parallelism hint |
| `expected_side_effects` | Explicit side-effect allowlist (lockfile, fixture, formatter-adjacent; repo-relative, no `**`) |
| `risk_note` | Main risk |
| `notes` | Additional context for human readers |
| `review_gate` | Optional task-level review intent (`optional` \| `required`; never approval state) |
| `review_focus` | Specific review concern for mini or shipping review |
| `handoff_owner` | Suggested executor type when relevant |
| `target_repo` | Selected child repo in parent-workspace contexts |
| `semantic_posture_evidence` | Provenance metadata for `semantic_posture` (`source`, `producer`, `evidence_ref`, `checked_at`, `reason_code`, `limitations`) |
| `dispatch_authorization_evidence` | Provenance metadata for `dispatch_authorization` (same shape) |

### Recommended Human-Readable Task Card Example

```yaml
task_id: T001
source_unit: U1
requirement_refs: [R1]
goal: Validate the source, version, and structure of the task pack.
dependencies: []
files:
  - src/cli/task-pack.js
  - tests/unit/task-pack-command.test.js
test_focus: Check a current task pack and a stale pack whose source plan has changed.
done_signal: The current pack passes validation; the stale pack is rejected for execution.
review_gate: required
review_focus: Check that valid task packs still pass the new validation.
stop_if: Stop if the source plan's scope must change or the validator would have to judge task decomposition.
wave: 1
```

## Orientation Evidence

Records advisory bounded orientation used to refine boundaries: `provider` (`direct-repo-reads` | `lsp` | `mixed` | `skipped`), `posture` (`bounded` | `degraded` | `skipped-small-plan` | `unavailable`), `evidence_refs`, `limitations`. Default to targeted direct repo reads; LSP is optional and advisory only—never turns current code state into new task scope.

## Organization, Validation Notes & Regeneration

Combine **Foundation-first**, **Story-first**, and **Unit-first** views (foundation → vertical slices/units → integration/docs/polish; never mechanically 1-unit-to-1-task; see `references/task-quality-guide.md`). `Validation Notes` states source plan, hash verification, rejection trigger, and key task validations. Rebuild whenever plan, scope, units, files, verification, or edited semantics change (`source_plan_hash` mismatch or both-present `spec_id` mismatch rejects execution; triggering `stop_if` returns to `spec-plan` or reruns `spec-plan mode:tasks`).
