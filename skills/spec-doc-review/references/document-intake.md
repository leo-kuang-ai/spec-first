# Document Intake And Classification

## Phase 1: Get And Verify Document

- **Explicit path:** Read directly without requiring repo-root/config lookup (if unreadable -> missing-document gate).
- **No path:** Interactive mode asks or discovers the latest artifact in `docs/plans/` (legacy `docs/brainstorms/` when relevant). Non-interactive/headless mode stops without dispatch and emits verbatim on one line: `Review failed: non-interactive mode requires a document path. Expected arguments: mode:non-interactive <path>`
- **Missing-document gate (before dispatch):** Confirm every resolved path is readable on disk (including paths outside checkout). If any path is unreadable, stop without dispatching personas: interactive names missing paths + checkout/path fix; non-interactive emits verbatim: `Review failed: document(s) not found on disk: <paths>. Expected input: readable files on disk; check out the branch containing them or provide corrected paths.`

## Classify Document Type (Content Shape, Never Path)

1. **`task-pack` (checked first):** Frontmatter `type: task-pack` (with derived metadata/headings `Task Pack Contract`, `Execution Waves`, `Task Cards`). Malformed packs stay `task-pack` — never downgrade to ordinary plan. **STOP:** read `references/task-pack-review-lens.md` immediately and finish deterministic intake, live source-plan read, semantic lens, and terminal-owner mapping before persona selection/dispatch.
2. **Unified contract (`artifact_contract: spec-unified-plan/v1`):** `artifact_readiness: requirements-only` -> `unified-requirements` (review Product Contract; absent HOW sections are expected, review any HOW present without upgrading readiness); `artifact_readiness: implementation-ready` -> `unified-plan` (review Product Contract + Planning Contract + Units/Verification/DoD). Progress-like readiness values (`active`/`in_progress`/`completed`/`done`) are document-contract findings, not execution states.
3. **Other Markdown:**
   - `type: design-review` technical design doc -> use `plan` lens across background, current state, design, compatibility, acceptance, and rollout without demanding English `Implementation Units` headings (separate spec-failure handling from test detectability; distinguish source-plan gaps from reorganization loss; judge R&D decision readiness only without granting execution readiness or source-edit authority).
   - `requirements`: `actors:`/`flows:`/`acceptance_examples:`, `R1`/`A1`/`F1`/`AE1`, user/business scope, no implementation units.
   - `plan`: `type: feat|fix|refactor`, `origin:`/`product_contract_source:`, `Implementation Units`, `U1`/`U2`, per-unit `Goal`/`Files`/`Approach`/`Test scenarios`/`Verification`.
   - **Ambiguity:** If genuinely ambiguous after core rules, **STOP** and read `references/document-classification-signals.md`; if still unresolved, default to `requirements` and record ambiguity. Pass classification via `{document_type}`.

## Resolve Mutation Policy (Independent of `delivery_mode`)

Set exactly one run-local `mutation_policy` + `mutation_reason`:
- `task-pack` -> mandatory `report-only` (`task-pack-derived-artifact`; `spec-plan mode:tasks` owns regeneration).
- HTML / `.html` -> mandatory `report-only` (`html-artifact`; full review, zero mutation; for ID-bearing HTML producer-fix candidates preserve nearest sibling's native structure/anchor/ID without inserting Markdown).
- Extension/declared-format/content conflict or ambiguity -> fail closed `report-only` (`format-conflict-or-ambiguous`).
- Confirmed Markdown but platform cannot write -> `report-only` (`write-unavailable`).
- Confirmed writable Markdown + `requested_mutation: apply-fixes` (no mandatory report-only reason) -> `markdown-write` (`caller-requested-apply-fixes`; commit/landing remain unauthorized).
- Confirmed writable Markdown + `requested_mutation: report-only` -> `report-only` (`caller-requested-report-only`).
- Confirmed writable Markdown + `requested_mutation: default-report-only` -> `report-only` (`default-review-report-only`).

Mandatory diagnostic reasons always take precedence even when apply was requested; delivery mode, JSON output, file writability, or permissions never grant mutation authority.

## Extract Reviewer Context Once & Reuse Rules

- Populate `{origin_path}` from `origin:`, else `product_contract_source:<value>`, else `none`. Populate `{settled_ktds}` from `session-settled:` entries in Key Technical Decisions / Product Contract Key Decisions (`name`, `user-directed`/`user-approved`, rejected alternative), else `none`. Never invent annotations.
- **Reuse/resume:** Reuse prior review ONLY when document/source identity, scope, constraints, coverage, and full constituent findings/evidence/decisions match after re-reading current source (summaries alone never qualify). A delivery-mode change alone need not restart reviewers if matching complete evidence is re-rendered under current mutation policy; reuse never grants execution readiness or mutation authority.
