---
name: spec-compound
description: "Document solved work as reusable learnings in docs/solutions/ and maintain CONCEPTS.md. Use default capture after solving work, or pass mode:refresh (plus optional scope / CONCEPTS.md bootstrap) to audit, consolidate, or retire stale docs."
argument-hint: "[optional: brief context | mode:headless | mode:refresh [scope] [mode:non-interactive]]"
---

# spec-compound

**Invocation:** `[optional: brief context] [mode:headless]` (capture) or `mode:refresh [optional: scope hint] [mode:non-interactive]` (refresh / standalone `CONCEPTS.md` bootstrap). Strip recognized `mode:` flags; preserve remaining context/quoted paths.

**Outcome & Done:** verified learning capture under `docs/solutions/`, or evidence-grounded `Keep/Update/Consolidate/Replace/Delete/Stale` refresh across `docs/solutions/` and `CONCEPTS.md` with truthful output.

## Evidence, Authority & Preconditions

- **Project intelligence boundary:** graph candidates locate material only (`provider_untrusted`); durable promotion requires current source, tests, logs, docs, contracts, or owner evidence. Fall back to bounded direct reads if unavailable.
- **Counterfactual bar (capture):** one solved, verified problem per run whose loss risks recurrence or rediscovery; update a materially inaccurate doc instead of duplicating. Unsolved/unverified work stops and routes to `spec-debug` / `spec-work`. Standalone `CONCEPTS.md` bootstrap or cross-doc audit enters **`mode:refresh`**.
- **Authority & scratch:** read `references/modes.md` for capture (default Full; `mode:headless` skips session history/prompts/enhancement/instruction edits; high-risk learnings never downgrade to Lightweight). Only the orchestrator writes product files; candidates stay in verified owner-private scratch until semantic checks and target SHA-256 rechecks pass (`A candidate is never an Applied result`). Session-history reads require separate restricted-read authorization; source edits, commits, pushes, or generated-runtime changes require explicit split gates (`commit_authorization: authorized | missing`, `landing_authorization: authorized | missing`). Resolve scripts from `SKILL_DIR`; user paths stay repo-relative.

## Capture Mode (Full & Lightweight; Read Each Reference Before Its Step)

1. **Research (`references/research.md`):** create private scratch, classify (`context.json`), draft (`solution.md`), search related docs inline (dispatch only when warranted and authorized).
2. **Session history (`references/session-history.md`):** authorized interactive Full runs only.
3. **Assembly & grounding (`references/assembly.md`):** validate frontmatter/promotion, capture vocabulary, ground claims.
4. **Enhancement (`references/enhancement.md`):** interactive Full only; revalidate changed candidates.
5. **Publication (`references/promotion.md`):** semantic promotion decision, atomic per-target publish, honest partial report.
6. **Refresh & discoverability (`references/refresh-and-discoverability.md`):** selective `mode:refresh` check + instruction-file discoverability.
7. **Report (`references/report.md`):** checks, vocabulary result, limits, refresh hint (no follow-up menu).
- **Lightweight:** Read `references/lightweight.md` instead of Full (no subagents, session history, absent `CONCEPTS.md` seeding, or instruction edits).

## Refresh Mode (`mode:refresh`)

Maintain `docs/solutions/` and `CONCEPTS.md` coherence (learning docs are primary evidence; pattern docs derive from them; `Deletion requires the complete evidence gate` — `Delete, don't archive`). Load only needed phase refs (`on_demand`):
1. **Mode & authority (`references/refresh-modes.md`, `references/refresh-worth-audit.md`):** interactive vs `mode:non-interactive`, `worker_dispatch_authorization`, worth audit, standalone `CONCEPTS.md` bootstrap.
2. **Scope & investigate (`references/refresh-scope.md`, `references/refresh-investigate.md`):** narrow via scope/stale/catalog, verify SHA-256 digests, audit `invalidation_condition`, collect vocab signals.
3. **Classify & prepare (`references/refresh-classify.md`, `references/refresh-per-action-flows.md`, `references/concepts-vocabulary.md`, `references/refresh-vocabulary.md`):** classify `Keep/Update/Consolidate/Replace/Delete/Stale`, reconcile `CONCEPTS.md`, build private candidates.
4. **Validate, publish & commit (`references/refresh-publication.md`, `references/refresh-discoverability.md`, `references/refresh-report.md`, `references/refresh-commit.md`):** verify claims/links, publish atomically, check discoverability, emit report, commit only if `commit_authorization: authorized`.
