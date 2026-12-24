# Plan Sections

Defines WHAT a unified plan contains (rendering belongs to `references/markdown-rendering.md` / `references/html-rendering.md`). Omit padding; skip formal plan creation only for truly atomic work (for skip criteria, optional sections catalog, agent agency, and prose-economy rules, load `references/plan-sections-optional.md`).

## Unified Plan Artifact Contract

One canonical plan file progresses through readiness states:
- `artifact_contract: spec-unified-plan/v1` (omit on universal-planning, answer-seeking, or approach-plans unless they carry the full software implementation floor).
- `artifact_readiness`: `requirements-only` (Product Contract exists; not executable) or `implementation-ready` (full floor complete **and zero launch-blocking open questions**; mark non-blocking open questions `deferred`). Never use progress values (`active`/`done`) or `approach-plan`.
- `product_contract_source`: `spec-brainstorm` | `spec-plan-bootstrap` | `legacy-requirements` | explicit repo producer.
- `execution`: `code` (default for legacy plans) | `knowledge-work` (routes `spec-work` to non-code carve-out).

## Section ID Registry & Wayfinding

| Logical Section | Markdown Heading | HTML `id` | Role |
| --- | --- | --- | --- |
| Goal Capsule | `## Goal Capsule` | `goal-capsule` | First-screen objective, approach, authority, decision/verification focus, top risk/boundary, stop conditions |
| Product Contract | `## Product Contract` | `product-contract` | Requirements, actors, flows, acceptance examples, product scope |
| Product Requirements | `### Requirements` | `product-requirements` | Requirement extraction and trace |
| Planning Contract | `## Planning Contract` | `planning-contract` | KTDs, technical design, assumptions, sequencing, implementation scope |
| Implementation Units | `## Implementation Units` | `implementation-units` | Stable `U<N>` work packets |
| Verification Contract | `## Verification Contract` | `verification-contract` | Concrete repo test commands, quality gates, contract-test closure, blind-spot lines |
| Definition of Done | `## Definition of Done` | `definition-of-done` | Global/per-unit completion + abandoned-code cleanup |
| Appendix *(optional)* | `## Appendix` | `appendix` | Long research or supporting detail |

- **Requirements-only artifacts** contain only Goal Capsule + Product Contract (never link absent implementation sections).
- **One rule, one owner:** Product rules live on R-IDs; technical choices on stable non-renumbered `KTD<N>` IDs (never reuse retired IDs; preserve `Governs R...`/`Covers R...` and settlement provenance); units own implementation deltas only.
- **Wayfinding:** Short plans may be read in full; for long plans, scan headings first (`rg -n '^#{1,3} ' <plan>` in MD; `<h1>`–`<h3>` + anchor IDs in HTML) and read only Goal Capsule, active U-ID + cited R/F/AE/KTD, Verification Contract, and Definition of Done.

## Implementation-Ready Hard Floor

- **Goal Capsule:** Reader-verifiable behavioral summary (what changes, what stays unchanged, why this approach, review decision, observable acceptance check, authority hierarchy, top risk/boundary, stop conditions, execution profile, tail ownership). The **objective** must state the external user/operator outcome above the changed component (holdable standalone without reading later sections; never just restating an approach or packing R-ID invariants onto it).
- **Product Contract:** Summary, Problem Frame, concern-grouped Requirements (`R<N>.`, continuous IDs across groups), and material A/F/AE/Success Criteria/Scope Boundaries/Dependencies/Questions/Sources. During enrichment, remains a **byte-preserved** upstream slice.
- **Planning Contract:** KTDs, HTD (when warranted), assumptions, sequencing, architecture posture (`reuse / extend / compose / new`), and plan-local `### Implementation Scope Boundaries`.
- **Implementation Units:** Independent `### U<N>.` packets (Goal, Requirements, Files, Approach, Test Scenarios, Verification). Add a compact 4-column **Unit Index** (`U-ID · title · primary files · depends-on`, navigation only) **only** at `~10+` units.
- **Verification Contract:** Concrete repo commands (never generic "run tests"; metric thresholds for optimization goals -> consider `spec-optimize`), plus Product Contract confirmation, largest unproven risk, proof-intent status, evidence authority, and source binding when applicable. **Two closure duties:** (1) search repo test suites for touched paths and include all governing contract tests (governance, budget, ordering, projection); (2) add one blind-spot line per command class naming what it cannot confirm.
- **Definition of Done:** Global + per-unit done criteria, including removal of abandoned/experimental dead-end code.

**Three mandatory conditional boundaries (full optional catalog in `references/plan-sections-optional.md`):**
- *System-Wide Impact:* List only materially-considered surfaces (client, backend, API/schema/event, data, rollout/ops, test, agent/tool) marked `in-scope`, `out-of-scope: <reason>`, or `deferred: <owner/trigger>`.
- *Evidence & Limitations:* Direct refs, provenance/freshness, limitations, and plan impact when advisory/external/dirty/cross-repo facts shaped a decision.
- *Existing Capability / Composition / Source Ownership:* `reuse / extend / compose / new` posture, inspected owners, source-of-truth, thin-glue bounds or rejected-owner reason.

## Metadata & Content Rules

- **Required (YAML frontmatter in MD; visible `<dl>` header in HTML — stable field names, never rename):** `title` (ends with ` - Plan`, matches H1, no commit prefix), `type` (`feat`/`fix`/`refactor`/etc.), `date` (`YYYY-MM-DD`).
- **Markdown software unified plans only — `status`:** Initialized to `active`. Enrichment preserves one canonical status (never silently reset `completed`/`partially-shipped`/`superseded` back to `active`; duplicate/malformed status blocks for repair). Historical completion requests reuse a verified active successor or create a new successor plan (original stays untouched). HTML and non-software/approach artifacts omit `status`.
- **Optional well-known:** `origin` (repo-relative brainstorm path), `deepened` (`YYYY-MM-DD`), `execution` (`code` | `knowledge-work`).
- **Universal content rules:** Plain unbolded stable IDs (`R1.`, `U1.`, never renumbered), strictly repo-relative paths, zero process exhaust, and concern-grouped Requirements whenever spanning multiple capabilities.
