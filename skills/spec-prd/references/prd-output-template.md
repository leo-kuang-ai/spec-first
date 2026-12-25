# PRD Output Template

Load before drafting or materially rewriting a PRD. Owns machine-safe frontmatter, section identity, composition order, P0/P1 packs, and closeout shape. `SKILL.md` `Template Trigger Map` is the single owner of template/overlay selection (`../assets/templates/`, `../assets/overlays/`).

## 1. Default Frontmatter & Output Shape

```yaml
---
spec_id: YYYY-MM-DD-NNN-<slug>
artifact_kind: prd-requirements
target_surface: generic
status: draft
evidence_grade: mixed
source_authority: product-owned | engineering-owned | mixed | unknown
readiness_authority: engineering-owned
created: YYYY-MM-DD
source_inputs:
  - path/to/original-input.md
---
```

- Default path: `docs/brainstorms/YYYY-MM-DD-NNN-<slug>-requirements.md` (never `docs/prds/`).
- **Hard hook contract (`source_inputs:`):** List every locatable in-repo input/design file under `source_inputs:` (or legacy `prd_input:`; alternate names like `origin_docs:` are ignored by the Stop hook -> `input_refs_unavailable` + `ready_receipt_stale`). Omit only if no input file is locatable, and record the limitation.
- **Output shapes (run-local posture, not frontmatter):** `bypass` (no PRD; explicit route-out reason for clear bugfix/tiny edit/impl-ready), `compact-prd` (every branch already source-resolved, low risk), `normal-prd` (core + triggered surface/domain sections), `topology-heavy-prd` (core + topology, surface map, producer/consumer, source-of-truth, negative acceptance, decision notes).

## 2. Core & Conditional Sections

Every PRD artifact includes 6 **Core Sections** — `Summary`, `Change Delta`, `Requirements`, `Acceptance Examples`, `Scope Boundaries`, `Evidence And Assumptions` — kept machine-locatable via canonical heading (`## Summary`) or `<!-- prd:section=summary -->` before a localized heading. Draft/checkpoint gaps are advisory `template_structure_hint`; `final-prd`/ready claims fail closed on `core_section_missing`, `requirements_row_missing`, `acceptance_example_row_missing`, `requirement_acceptance_trace_missing`, or missing machine safety section identity (`machine_section_identity_missing`: Outstanding Questions, Owner Decision Trace, Readiness Self-Check, Design Source Coverage).

**Conditional sections (add only when reducing planning invention):** `Problem Frame`, `Current System Snapshot`, `Change Topology`, `Surface Map`, `Producer / Artifact / Consumer`, `Source-Of-Truth Resolution`, `Negative Acceptance`, `Goals / Success Metrics` (measurable metric + target + baseline/window when confirmed; trigger on improve/optimize/reduce/accelerate/stabilize/prove/preserve/avoid-regression/coverage claims; internal-tool behavioral/contract signals allowed; never invent numeric targets), `Glossary`, `Decision Notes`, `Actors`, `Use Cases`, `Interaction Requirements`, `Exception Handling`, `Data / Compliance Boundaries`, `Release / Operation Readiness`, `Planning Recheck` (`| item | why recheck | required before | blocks planning? |` — advisory HOW/source-refresh checks only, NEVER a parking lot for PRD-owned owner questions), `Feature Slices`.

## 3. Clarification Display, Coverage Pack, Overlays, And Lens Write-In

- **Clarification Checklist Display:** Human-facing preview resolved via `SKILL.md` `Template Trigger Map` only (not a score or blocker source).
- **Engineering Clarification Coverage Pack (LLM-owned handoff lens, not checker gate):** Row shape `| coverage_item | status | source_tag | evidence_ref | deferred_owner | deferred_unblock_condition |` (`status`: `filled | not-applicable | deferred-with-owner | deferred-with-source-recheck | degraded`; `filled` requires source tag + evidence ref).
  - *P0 6 items:* `source_authority`, `current_state`, `change_delta`, `requirements_acceptance`, `owner_oq_trace`, `evidence_refs`.
  - *Full 16-dimension expansion* (medium/high/regulated, UI/tool/export/workflow/contract/mixed): adds `scope_boundaries`, `stakeholders_actors`, `interaction_exception`, `data_compliance_security`, `nfr_operational`, `design_source`, `cross_surface_consistency`, `release_rollout`, `regression_guard`, `handoff_context_slice`, `supporting_evidence_refs`.
- **Surface & overlays:** Apply `Workflow / Skill / Runtime Quality Signals` lens for workflow/skill/prompt/CLI/eval/contract/runtime PRDs. Project-local and built-in industry overlays raise questions only (never assert industry rules as confirmed truth; ask current user on legal/compliance/money/privacy/safety implications).
- **Product Expert Lens write-in:** Map `claim+evidence` -> Snapshot/Delta/Evidence/Planning Recheck; `gap+PRD_write_target` -> section edit or grill question; `owner_question_or_assumption` -> grill/accepted-assumption/OQ/blocker; `closure_state` -> closeout residue. Use `accepted-assumption` only with owner/source proof. Synthesize settled WHAT from structured inputs and demote HOW mechanics.

## 4. Composition Order & Canonical Machine Sections

Compose in order: (1) Default Frontmatter + output shape; (2) `00-generic.md` + 1 primary surface template via `SKILL.md` `Template Trigger Map`; (3) secondary surface only for genuine mixed-surface changes; (4) triggered built-in/project overlays; (5) machine-safe sections below (human templates never prefill `status: ready-for-planning` or `readiness_*`).

```markdown

## Outstanding Questions

| id | question | PRD write target | owner_status | blocks_planning | closure_disposition | planning_would_invent_what | closure_state | recommended_default/deferred_reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

Legal dispositions (`SKILL.md` / `phase1-analysis-and-closure.md`): `source-resolved` / `source-backed-non-WHAT-assumption` (checkable ref, prioritized in `recommended_default/deferred_reason`, also accepted in `PRD write target`), `owner-answered` / `owner-capped` / `owner-accepted-assumption` (individually bound Owner Decision Trace row below), `implementation-only-how-pushdown` (`planning_would_invent_what=no` and zero touch on interface/permission/scope/source-of-truth/fallback/analytics). Legal `closure_state` values: `open | closed | deferred | blocked` only (never disposition tokens). Design facts contradicting requirements/owner/source/API/fallback/analytics require bound `owner-answered`, never `source-resolved`.

## Owner Decision Trace

Required when `clarification_evidence=asked-owner`, an OQ is `answered|capped`, or closure relies on an owner answer (`check-prd-artifact.js` `TRACE_HEADER_ALIASES` also accepts `decision` and localized aliases for `question`):

| question | owner_answer/source | chosen_answer | PRD write target | consequence | closure_state |
| --- | --- | --- | --- | --- | --- |

## Design Source Coverage

Mandatory whenever any design link, screenshot, exported context, or design-dependent UI state exists (keep exact keys; use `- none` for empty lists):

design_source_inventory:
- source_or_node: <input ref, Figma node, or design-dependent state>
  read_status: read | unread | degraded
  affected_prd_write_targets: <section>
  extracted_design_what:
  evidence_level: source-candidate/provider_untrusted | confirmed owner/source | assumption
  unread_or_degraded_reason:
  readiness_consequence:
  conflicts:
    - contradicts: <requirement/source/owner/API contract>
      owner_authority_needed: yes | no
      readiness_consequence:

design_sources_read:
- <source_or_node + write target + evidence level>

design_sources_unread:
- <source_or_node + unread/degraded reason + readiness consequence, or none>

design_source_coverage: read | unread | partial | degraded | not-applicable
design_degraded_owner_acceptance_ref: <Owner Decision Trace row, checkable owner ref, or none>

Partial/degraded coverage supports `final-prd` only when `design_degraded_owner_acceptance_ref` binds to real owner acceptance for that exact residue; else keep `write_mode: checkpoint-prd` and `can_enter_spec_plan: no` (`validate` reports read-only).
```

## Readiness Self-Check

Write one `key: value` declaration per line in the PRD body (plain lines or Markdown list items; the checker skips fenced examples). Adapt this checkpoint when the owner is unavailable:

- write_mode: checkpoint-prd
- clarification_evidence: headless-degraded-logged
- preflight_sweep_closure: blocked
- decision_card_highest_risk_gap: Who can view a shared draft?
- decision_card_next_action: checkpoint-prd
- decision_card_why_no_invention: The owner must settle visibility before planning can specify who sees the draft.
- next_owner_question: Can only the author see a shared draft, or can everyone in the group see it?
- can_enter_spec_plan: no

`preflight_sweep_closure` (`closed|degraded|blocked|missing`) is the compatibility field for Requirement Analysis Gate closure. `decision_card_*` fields persist Phase 1 Decision Card; `decision_card_next_action` must match `write_mode` (conflict -> `decision_card_path_mismatch`, even on checkpoints; missing on `final-prd`/`ready-for-planning` -> `decision_card_undeclared`). Persist `write_mode: final-prd` + `can_enter_spec_plan: yes` only after semantic closure while frontmatter stays `status: draft`; `scripts/finalize-prd-artifact.js` (resolved from `SKILL_DIR`) alone writes `status: ready-for-planning` and `readiness_verified_*` atomically after `check-prd-artifact.js` reports zero blocking reasons.

## 5. Quality Diagnosis, P0/P1 Packs, Feature Slices, And Topology

- **Diagnosis block (`validate` report-only / `refine` pre-rewrite; never emit `not-run`, never numeric 0–100 scorecards):** `quality_diagnosis: ready | minor-gaps | material-gaps | blockers`, `evidence_depth`, `top_gaps`, `rewrite_strategy`, plus `original -> recommendation -> reason -> write target` suggestions. Preliminary Diagnosis picks clarification depth; only post-rewrite Final Readiness Diagnosis supports `ready-for-planning`. Push-Right Brief (`decision | recommended answer | affected PRD write target | what planning would invent if unanswered`) is run-local ordering only — still ask one question at a time.
- **P0 packs (trigger-only):** Problem/Outcome Framing, Success Metrics/Measurement Readiness, NFR/Constraint (product-level only, no HOW), Traceability (`R -> AE -> evidence/source -> open question`), Review/Approval Closure (`owner_answers_applied`, `accepted_assumptions`, `blocking_questions`, `ready-for-planning`, `planning_would_invent_what`).
- **P1 enrichment packs (trigger-only):** Stakeholder/Actor Alignment, Design/UX Evidence Hook, Prioritization/Release Slice, Change Management (preserve stable R/AE/BR/NFR IDs; never reuse retired IDs), Requirements Quality Rubric (`Necessary, Single, Unambiguous, Complete, Feasible, Verifiable, WHAT-not-HOW`), Clarification Risk Tier (`low|medium|high|regulated`), `intake_mode`/`clarification_budget`/`review_gate_mode`, Interaction Analysis, Regression Guard, Living Requirements Lifecycle (`requirements_lifecycle: baseline|supersedes|amendment|reopened|invalidated|archived`, `supersedes`, `reopened_reason`, `invalidation_condition`, `last_validated`, `downstream_sync_impact` / `downstream_sync_unknown`), Supporting Evidence Refs (`| ref_id | source_type | authority | freshness | consumed_by | notes |`), and **Handoff Context Slice** (for long/mixed/high-risk PRDs, <=3 load-bearing R/AE refs, no HOW/file lists):
  ```text
  handoff_context_slice: confirmed WHAT | top R/AE refs | must-preserve behaviors | owner decisions | accepted assumptions | source refs to re-read | unresolved WHAT blockers | planning recheck items | degraded facts
  ```
- **Feature Slices** (business capability/outcome boundaries — never Controller/Service/DAO; 3–7 typical, `>10` triggers split recommendation; no slice without AE refs or explicit trace gap): `feature_id | title | summary | requirement_refs | acceptance_refs | source_excerpt_or_claim | evidence | candidate_modules_or_source_refs | risk_signals`.
- **Topology blocks (when needed):** `Change Topology` (`add|extend|replace|remove|migrate|split|merge|policy-change|workflow-change|contract-change`), `Surface Map`, `Producer / Artifact / Consumer`, `Source-Of-Truth Resolution`, `Negative Acceptance` (`NA-01: Given / When / Then <must not happen>`).
- **Context / ADR notes:** Candidate-only after PRD-local closure (target kind/path, proposed meaning, provenance, scope, consumer, reuse rationale, invalidation condition, `not written by this workflow`).

## 6. Closeout Summary & Lightweight Split Topology

- **Closeout fields:** Script-seeded deterministic facts (`sections included`, `requirement count`, `acceptance example count`, `priority distribution`, `NFR count`, `assumption count`, `outstanding question count`, `uncovered requirements`, `feature-to-R/AE trace gaps`, `finalize/checker finding count`, `blocking reason_codes`, `producer receipt status`) + LLM-owned judgment (`Resolved before planning`, `Still carried`, `planning_would_invent_what`, `planning recheck item count`, `current-state claims without confirmed evidence`, `readiness_outcome`, plus slice count/IDs/cross-cutting risk/split status when Feature Slices apply). Run `scripts/finalize-prd-artifact.js <prd-path> --inputs <input-path>` from the loaded `SKILL_DIR` (`--inputs-from-frontmatter` when complete; `--check-only` for preview/validate). For `checkpoint-prd`, state `can_enter_spec_plan: no`, `next_owner_question`, and `revise-prd|ask-owner`.
- **Owner-confirmed split topology frontmatter:**
  - *Split summary:* `spec_id: YYYY-MM-DD-NNN-<base-slug>`, `artifact_kind: prd-requirements`, `document_role: split-summary`, `source_prd: docs/brainstorms/<source>.md`.
  - *Child PRD:* same `spec_id`/`artifact_kind`, `document_role: child-prd`, `child_id: <module-slug>`, `parent_spec_id`, `source_prd`, `split_summary: docs/brainstorms/<split-summary>.md`. Planning normally starts from a child PRD.
