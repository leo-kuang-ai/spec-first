# Task Quality Guide

Explains how to author high-quality task packs (`task-pack-schema.md` owns required fields and structure).

## Input & Downstream `spec-work` Intake

- Accept only local source plan paths, local task-pack paths, or unambiguous local plan-splitting requests (reject implementation prompts, unresolved scope, remote repos/packages, marketplace names, generic task lists).
- `spec-work` executes ONLY validated `Task Pack Contract` JSON + `execution_waves` (human Task Cards are context compression), pinning the validation receipt, task-pack digest, and `source_plan_hash`, then replaying readiness and semantic-fit before creating tracker tasks. A validator-green but semantically incomplete pack returns to `spec-plan mode:tasks` or `spec-plan`.

## Task-Ready Plan & Bounded Orientation

- A plan is task-ready when scope boundaries, source anchors (`U-ID`/R/AE), file/unit boundaries, and verifiable test scenarios exist with no unresolved product/architecture decisions (record true implementation-time unknowns in `risk_note`/`stop_if`; return unresolved planning decisions to `spec-plan`).
- Prefer the plan's own structure over helper hints: `task-governance-signals.v1` is advisory only (when degraded or `planning-context-unreadable`, record in limitations, ignore `candidate_level`, never treat as confirmed low risk or a gate).
- **Intake order:** plan/task metadata → deterministic inventory/validation facts → current phase refs → focused source sections → deeper refs. Reuse loaded host instructions; read local contract docs only by precise path when materially helpful.
- Expect only source fixes, never edits to generated host runtime mirrors across the 10 supported platforms (`.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`, `.dsh/`).
- **Provider order:** targeted direct repo reads first; optional LSP only for bounded symbol/reference lookup (advisory only—never expands scope). Consume plan `## Direct Evidence` (`key_findings`, `impact_on_plan`, `source_reads_required`, limitations) as advisory ordering/`context_refs`/`risk_note` inputs confirmed against source.

## Granularity, Fan-Out, Vertical Slices & Waves

- **Good task:** one related file group, one primary verification target, startable without rereading the full plan, `<=5` private subtasks.
- **Split** when mixing unrelated modules, multiple independent verification points, serial+parallel work, or a large `U-ID` containing separable feedback loops (module/API vs. orchestration vs. CLI output vs. docs/tests—repeat `source_unit` and narrow `requirement_refs`/`files`/`test_focus`/`done_signal`). **Merge** consecutive edits in the same file or slices too tiny to verify independently.
- **Vertical slices over horizontal layers:** prefer tracer bullets closing implementation + verification + docs/config together (docs/config tasks use contract/schema/help/diff checks rather than forced TDD). Avoid all-tests-first horizontal slicing unless a shared foundation is required.
- **Dependencies & waves:** encode real output dependencies only (never preference). Same-wave tasks in the same `resolved_target_repo` cannot share files—serialize into different waves or split ownership (notes never override validator rejection).

## Field Quality Bar & Assurance Trace Preservation

- `context_refs`: smallest plan sections/files/tests/contracts needed (auxiliary to `source_unit`/`requirement_refs`; avoid bare whole-plan or unanchored whole-dir refs).
- `entry_hint`: where to start reading (never step-by-step shell choreography).
- `expected_side_effects`: narrow repo-relative lockfiles/fixtures/formatter-adjacent files (no `**`, no scope expansion).
- `test_focus` & `done_signal`: concrete observable verification surface and outcome (tests, CLI output, diff/schema/doc check—never `"works"` or `"complete"`).
- `stop_if`: concrete scope-expansion or invalid-assumption trigger returning to `spec-plan` (never `"if unsure"`).
- `review_gate` / `review_focus`: `required` ONLY for high-risk shared contracts, public workflow prose, validator/schema, source/runtime boundaries, security/release/CI, or dependency-unblocking tasks; `optional` for medium risk; omit for low risk. Review intent is never approval/progress state.
- **Assurance trace preservation:** project high-risk proof intent onto existing fields (`requirement_refs`, `test_focus`, `done_signal`, `risk_note`, `review_gate`/`review_focus`, `notes` for `session-settled:` constraints, exact proof-test refs in `context_refs`). On fan-out, every proof intent must keep an owner task or explicit unbound limitation in `stop_if`/`risk_note` (never synthetic placeholder checks or fabricated execution statuses). Distinguish implementation blockers (missing source identity/unusable bindings/unauthorized effects) from absent live completion evidence (belongs in `done_signal`/`risk_note`, not an automatic implementation stop).
