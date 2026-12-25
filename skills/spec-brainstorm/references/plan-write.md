### Phase 3: Capture the Requirements-Only Unified Plan

Write or update a requirements-only unified plan only when the dialogue produced durable decisions worth preserving (see `references/brainstorm-sections.md` "Decide whether a doc is warranted at all"); skip doc creation for brief alignment whose decisions flow directly downstream.

When warranted, compose using:
- `references/brainstorm-sections.md` — section contract (unified plan skeleton, Product Contract hard floor, include-when-material catalog, agency rules, ID conventions).
- Format rendering reference for Phase 0.0's `OUTPUT_FORMAT`: read `references/markdown-rendering.md` (md) or `references/html-rendering.md` (html) **now**, before composing.

Record each settled product choice once in Product Contract `Key Decisions` with its `session-settled:` annotation (`references/settled-decisions.md`) and exact `Governs R...` links; other sections cite those owners.

- **Ready for Planning Check:** run the four checks in `references/brainstorm-sections.md` against the written file. Repair intent-preserving failures and rerun; product/scope changes require current-user decision. Never claim readiness or enter implementation-ready handoff while checks fail (paused drafts may still persist for recovery).
- **Write tight:** enforce `references/brainstorm-sections.md` prose economy (decision first, one idea/sentence, intent + <=1 qualifier per R-item, defer forks to Outstanding Questions, resolve superseded text in place, pass the single-pass contradiction test).
- **Path & metadata:** reserve new paths with exclusive creation (increment daily sequence on collision, never overwrite); recheck source identity before updating an existing file. Write to `docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan.<md|html>` with `artifact_contract: spec-unified-plan/v1`, `artifact_readiness: requirements-only`, `product_contract_source: spec-brainstorm`, `execution: code`, plus `status: active` ONLY when `OUTPUT_FORMAT=md`. Title is `<Name> - Plan` (no commit prefix). Emit `Goal Capsule` + `Product Contract` only (no Goal Launch Block or Reader Index). Use repo-relative paths inside the doc and absolute paths in chat confirmations.
- **Pause / headless / context-reset durability:** if pausing after durable decisions and doc writing is authorized/warranted, persist before stopping (honor user-declined docs with a bounded continuation brief instead). Preserve confirmed decisions/assumptions, load-bearing source refs/snapshots/limitations/invalidation conditions, blockers, and next highest-impact question + write target. Never fabricate closure or turn `status: active` into per-unit progress.

#### Project-Level Promotion Candidates (Read-Only Boundary)

Never create or modify `CONCEPTS.md`, project glossaries, `CONTEXT.md`, `CONTEXT-MAP.md`, or ADR files here (existing vocabulary is advisory; resolve slice conflicts inside the Product Contract). Only for terms/decisions with clear cross-release reuse value, append a **project-level promotion candidate** (target kind/path, proposed meaning, provenance, applicability scope, real consumer, reuse rationale, invalidation condition, and `not written by this workflow`; ADR candidates also require: hard to reverse, surprising without context, real tradeoff). If any qualification is missing, keep it Product Contract-local; never auto-dispatch knowledge maintenance.
