# Phase 4.5: Vocabulary Capture & `CONCEPTS.md` Reconciliation

Aggregate flagged domain terms into a private `CONCEPTS.md` candidate and validate/publish strictly through `references/refresh-publication.md`.

**Mandatory read:** Read `references/concepts-vocabulary.md` unconditionally before filtering terms or declaring nothing qualifies.

## Reconciliation Procedure

1. **Aggregate & union:** Merge multi-learning occurrences of the same term into one entry (no duplicates).
2. **Existing `CONCEPTS.md`:** Add qualifying terms, refine definitions with newly observed precision, and reconcile missing core domain nouns strictly within the investigated area (**Seed goal** per `references/concepts-vocabulary.md`). Do not expand to unscoped modules unless explicitly running repo-wide bootstrap.
3. **Bootstrap (when missing and >= 1 term qualifies):** Seed core nouns of the investigated area alongside surfaced terms (hold borderline/implementation names conservatively), using `# Concepts` and the standard glossary preamble:
   > Shared domain vocabulary for this project — entities, named processes, and status concepts with project-specific meaning. Seeded with core domain vocabulary, then accretes as spec-compound (`mode:refresh`) processes learnings; direct edits are fine. Glossary only, not a spec or catch-all.
   Use flat headings for 1–4 terms; cluster by domain beyond 4. Never retro-inject `(see CONCEPTS.md)` into learnings.
4. **Scoped scrub & historical checks:** Fix volatile config, implementation leakage, synonyms, or undefined siblings only in the investigated area. Before folding synonyms or retiring concepts, check historical consumers, record alias/surviving-definition lineage, require positive removal/replacement evidence, and reuse learning `invalidation_condition` triggers (never invent parallel retirement fields).

Report actual published `CONCEPTS.md` counts cleanly; distinguish failed/unpublished candidates from completed updates, then run `references/refresh-discoverability.md`.
