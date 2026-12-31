# Domain Language And Decision Ledger

Load when terminology, product-domain boundaries, or source/user contradictions affect WHAT or acceptance.

## 1. Source-First Lookup & Canonical Terms

Inspect cheap sources before asking the owner: loaded repo instructions, `docs/contracts/`, `docs/contracts/domain-glossary.md` (reuse established canonical terms; run `scripts/check-glossary-drift.js <prd-path>` from the loaded `SKILL_DIR` for advisory `avoid_term_used`), existing brainstorms/plans/solutions, source/tests/templates. Never require `CONTEXT.md`/`docs/adr/` as prerequisites and never mutate project-level glossary, context, or ADR files.

- **Canonical term rules:** Record `canonical term`, `avoid terms`/aliases, and source tag (`confirmed|advisory|session-local|stale|user`) in PRD `Glossary`, `Evidence And Assumptions`, `Decision Notes`, or `Outstanding Questions`.
  - Capture **domain-specific terms only** (exclude generic engineering terms like timeout, retry, cache, pagination).
  - Define what a term **IS** (1–2 sentences), never what it **DOES** (`WHAT not HOW`).
- **Cross-PRD glossary promotion (candidate-only):** Qualifies only when sharpened across `>=2` PRDs and passing both rules above. Record target kind/path, proposed meaning, provenance, applicability scope, real consumer, reuse rationale, invalidation condition, and `not written by this workflow`. Surface conflicts with canonical entries immediately as `contradiction`.

## 2. Requirements Scenario Grill & Pre-PRD Clarification Loop

*(Same mechanism referenced as Requirements/Domain Grill and `domain-grill coverage`; `grill-with-docs-integration.md` owns sustained interview discipline.)*

Auto-load `references/grill-with-docs-integration.md` for rough PRD, draft, `reference-claims`, `resume-prd`, `pure-text`, or multi-source inputs unless wrong-stage, implementation-ready, or already source-resolved. Keep a run-local shared understanding map (`claim -> evidence/source -> gap -> question_or_assumption -> PRD write target`; never copied verbatim as a durable schema).

- **Trigger when:** overloaded domain term alters acceptance; user claim contradicts source/docs/tests/contracts; source-of-truth/ownership affects planning; concrete scenario exposes actor/permission/state/exception/negative-acceptance ambiguity; hard-to-reverse boundary; or `>=2` ratified decisions converge with unadjudicated intersection behavior (offer recommended default + assumption + OQ).
- **Do not trigger for:** planning HOW, source-answerable facts, generic engineering terms, trivial wording, or broad 0-1 discovery (route missing product/system anchors to `spec-brainstorm`).
- **Cadence:** Use parent Interaction Method (blocking question tool first), **one question at a time**, relentlessly walking each branch until a Canonical stop point (`SKILL.md`). Always include `gap id`, source attempt, `PRD write target`, progress state (`closed|narrowed|accepted-assumption|owner-capped|outstanding-question|blocker|route-out`), and defensible `recommended_answer` (use it on "you decide" only if evidence-backed or labeled assumption). No owner signal -> checkpoint fallback.
- **Run-local question fields:** `question | recommended_answer | why_recommended | source_tag | consequence_if_chosen | consequence_if_not_chosen | write_target` (persist outcomes into standard PRD sections / `Decision Notes`: `question`, `recommended_answer`, `source_tag`, `chosen_answer`, `consequence`, `deferred_reason`).

### Progressive Detail Ladder & Large-Input Map-Reduce

- **L0 source-resolved PRD:** Source/owner confirms all branches -> compact/normal PRD without interview.
- **L1 shared understanding map:** Rough claims aligned to source/gap/write targets.
- **L2 large-input Map-Reduce (`large-input-checkpoint.md`):** Oversized/multi-source -> map chunk atoms (`source_ref / claim / actor / flow / state / gap / evidence_tag / confirmation_posture / write_target_candidate`), shuffle semantically by actor/flow/feature/data/state/permission/exception/section/contradiction, reduce duplicates into canonical candidates (`canonical_requirement / supporting_refs / conflicts / assumptions / load_bearing_gap / owner_question_candidate / affected_write_targets`) feeding Product Expert Lens (prompt scratch only, not a schema).
- **L3 P0 packs / L4 P1 packs:** Resolve or explicitly carry consequential P0/P1 signals.
- **L5 deep-grill / route-out:** Apply the 7 `grill-with-docs` actions relentlessly — (1) one-at-a-time to Canonical stop point, (2) `recommended_answer` + `why_recommended`, (3) source lookup before asking, (4) glossary conflict challenge, (5) fuzzy term sharpening, (6) concrete scenario stress (happy/permission/state/exception/negative), (7) code contradiction surfacing. Sort gaps by acceptance impact, irreversibility, affected sections, contradictions, and release impact (never drop load-bearing gaps for low priority, deferred release, or unmapped write targets). Preliminary Diagnosis picks the level; only post-rewrite Final Readiness Diagnosis supports `ready-for-planning`.

## 3. Decision Notes & Context / ADR Topology Adapter

Read existing `CONTEXT.md`, `CONTEXT-MAP.md`, and `docs/adr/**` as advisory evidence only (never mandatory, never mutated during PRD runs; filename/age never overrides PRD-local meaning):
- Single relevant context -> advisory conflict check; multiple + `CONTEXT-MAP.md` -> route by map; unclear multi-context ownership -> ask at most one routing question or log blocker.
- **ADR promotion candidate (candidate-only, sparse: context/decision/why/alternatives + PRD refs):** Suggest **only** when all 3 hold: (1) hard to reverse, (2) surprising without context, (3) real tradeoff.
- **`CONTEXT.md` promotion candidate (candidate-only):** Only when domain-specific, owner-accepted, repeated or cross-team relevant, with clear definition + avoid terms. Missing promotion never blocks planning once resolved in the PRD.
