# Brainstorm Sections

Defines **WHAT** a `spec-brainstorm` requirements-only unified plan contains (rendering belongs to `references/markdown-rendering.md` / `references/html-rendering.md`). Serves three audiences—the planning agent (`spec-plan`), reviewers, and future readers. Omit padding.

## Unified Plan Skeleton & Metadata

- **Path:** `docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan.<md|html>` (legacy `docs/brainstorms/*-requirements.*` remain read-only inputs; never migrate or write there).
- **Required format-independent metadata** (YAML frontmatter in `.md`; visible header `<dl>`/strip in `.html`; **exact field names required—never rename**):
  - `title`: `<Name> - Plan` matching H1/`<h1>` (no `feat:`/`fix:` prefix)
  - `type`: conventional-commit type (`feat`, `fix`, `refactor`, `docs`, etc.)
  - `date`: `YYYY-MM-DD` (ASCII digits)
  - `topic`: kebab-case slug (filename + resume key)
  - `artifact_contract: spec-unified-plan/v1`
  - `artifact_readiness: requirements-only` (never `active`/`in_progress`/`completed`/`done`)
  - `product_contract_source: spec-brainstorm`
  - `execution: code` (software only; non-software uses `universal-brainstorming.md` outside this contract)
  - `status: active` **only** for Markdown software unified plans (independent of readiness; never encode per-unit progress; omitted on HTML and universal routes).
- **Top-level structure:** `## Goal Capsule` (user outcome distinct from means, product authority, open blockers) + `## Product Contract`. **Omit** `## Goal Launch Block`, `## Reader Index`, `## Next Steps`, and empty `Planning Contract` / `Implementation Units` / `Verification Contract` / `Definition of Done` placeholders.

## Decide Whether a Doc Is Warranted & Authoring Craft

Skip doc creation for brief alignment with no novel IDed scope/decisions worth preserving when decisions flow directly downstream (`spec-plan`, commit message, `docs/solutions/`). Match depth to dialogue content. Load `references/brainstorm-authoring-craft.md` when composing multi-section artifacts for the stress test, full prose-economy rules, single-pass contradiction test, visualization rules, custom-section agency, and Summary-vs-Problem-Frame discipline.

## Ready for Planning Check (Run Against the Written File)

1. **Complete:** applicable product decisions, scope, acceptance signals, and material open questions present; confirmed source claims keep reachable refs + limitations.
2. **Consistent:** requirements, flows, examples, and decision links agree; assumptions are not presented as confirmed behavior.
3. **Focused:** active outcome is coherent; surrounding opportunities remain contextual/deferred; named source coverage does not spawn arbitrary workstreams.
4. **Usable by planning:** planner can decide HOW without inventing load-bearing WHAT; missing behavior/criteria remain named blockers.

## Product Contract Sections

**Hard floor:**
- **Summary** — 1–3 forward-looking lines stating what is proposed (no problem-frame recap).
- **Requirements** — stable continuous R-IDs (`R1.`, `R2.`, ...; plain unbolded prefix; <=3 trivial items may omit IDs). Group by capability/concern under bold inline headers whenever distinct concerns exist (never restart R-IDs per group).

**Include when material (omit if empty—never pad):**
- **Problem Frame** — backward-looking motivation/pain when not obvious from Summary (do not restate the remedy).
- **Key Decisions** — opinionated framing choices (bold decision + rationale, `session-settled:` provenance, `Governs R...` links), placed high in the doc; other sections cite the owning decision rather than restating thresholds/defaults/permissions.
- **Actors** (`A1.`, ...) — multi-party behavior (skip for non-behavioral briefs).
- **Key Flows** (`F1.`, ...) — multi-step behavior (expected for behavioral work; note reason if omitted).
- **Visualizations** — structural conceptual diagram or wireframe next to the section it illustrates (complements standalone prose, never replaces it; see `references/brainstorm-authoring-craft.md`).
- **Acceptance Examples** (`AE1.`, ...) — mandatory for conditional/state-dependent requirements (`**Trigger:**`, `**Covers R...**`).
- **Success Criteria** — quantitative/qualitative/handoff signals not already carried by Requirements.
- **Scope Boundaries** — contested scope/non-goals (split into "Deferred for later" and "Outside this product's identity" for product positioning).
- **Dependencies / Assumptions** — material upstream dependencies or load-bearing assumptions.
- **Outstanding Questions** — split into **Resolve Before Planning** (blocks planning; when pausing, include next highest-impact question, source attempt, and write target—no progress status) vs. **Deferred to Planning**.
- **Sources / Research** — planner-useful breadcrumbs (code locations, RFCs, constraints, prior plans; omit process exhaust). For load-bearing source facts, keep repo-relative ref, snapshot/observed version, limitation, and invalidation condition so the doc stands alone after `/tmp` scratch disappears.

## ID & Content Rules

- Only `R1.`, `A1.`, `F1.`, `AE1.` prefixes (plain, unbolded); use bold leader labels inside Flows/AEs.
- Always **repo-relative paths** inside the artifact; zero process exhaust ("captured at Phase X", italic provenance lines).
- No implementation details (libraries, schemas, endpoints, file layouts) unless the brainstorm is itself a technical/architectural decision.
