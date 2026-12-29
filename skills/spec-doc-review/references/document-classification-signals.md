# Document Classification Signals

Lazy reference for `references/document-intake.md` when core spine rules leave classification unclear. Precedence: (1) `task-pack` (`type: task-pack`, even if malformed); (2) `artifact_contract: spec-unified-plan/v1`; (3) dominant content shape/metadata (never directory or filename).

- **`task-pack` (derived execution documents):** `type: task-pack`, `generated_by: spec-plan | spec-write-tasks`, `status/mode: derived`, `source_plan`, `source_plan_hash`; fenced `Task Pack Contract` JSON (`task_id`, `dependencies`, `files`, `test_focus`, `done_signal`, `wave`, `stop_if`); `Execution Waves`, `Task Cards`, `Traceability Matrix`, `Regeneration Rules` (present U-IDs/R-IDs never downgrade it to a plan).
- **`requirements` (what-to-build):** `actors:`/`flows:`/`acceptance_examples:`, brainstorm `status:`, headings `Acceptance Examples`/`Actors`/`Key Flows`/`Outstanding Questions`/`Resolve Before Planning`, `R1`/`A1`/`F1`/`AE1`, user/business scope, no implementation units or per-unit file lists.
- **`plan` (how-to-build):** `type: feat|fix|refactor`, `origin:`/`product_contract_source:`, headings `Implementation Units`/`Key Technical Decisions`/`Risks & Dependencies`/`System-Wide Impact`, `U1`/`U2`, per-unit `Goal`/`Files`/`Approach`/`Test scenarios`/`Verification`, repo-relative paths.
- **Ambiguity tie-breaker:** apply dominant content shape; if still genuinely ambiguous, default to `requirements` and record the ambiguity for the caller.
