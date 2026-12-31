# CONCEPTS.md Vocabulary Rules

`CONCEPTS.md` (at repo root) defines project-specific domain vocabulary cited by `docs/solutions/` and `AGENTS.md`. Created the first time accretion or seeding produces a qualifying entry.

## Mutation & Evidence Contract

- **Capture** may add, refine, fold synonyms into a surviving entry (preserving old names as aliases and repairing in-scope cross-references), and scrub glossary violations.
- **Lightweight** is update-only on an existing file — never creates or seeds `CONCEPTS.md`.
- **Concept removal** without a surviving entry requires an explicitly scoped refresh backed by positive evidence of replacement or removal (missing class, failed search, or absent corroboration leaves the entry standing). Keep vocabulary focused on active concepts (no routine retired-concepts catalog). Before removing a heading, check already-available in-scope tickets, learnings, commits, and glossary refs for active readers; name true synonyms as aliases, replacements as replacements, and preserve brief historical context only where an actual consumer needs it (unknown consumer coverage is a limitation, not deletion proof; grants no private/external access).
- **Coherence neighborhood:** During capture, inspect cluster siblings and cross-referencing terms using already-investigated evidence even if no new term qualifies; broader sweeps belong to scoped refresh.
- **Reporting:** List every changed entry (added, refined, folded, scrubbed), or report `"scanned, no qualifying terms"` only when unchanged. Never bypass caller candidate, validation, authorization, or publication gates.

## Accretion, Seeding & Qualifying Bar

- **Seed goal:** **Accretion** captures peripheral terms surfaced by friction in a learning; **Seeding** proactively defines core domain nouns from the area's **declared domain model** (schema, core types, primary models, top-level domain docs — not a full-codebase trawl or arbitrary target count).
- **Scope of a seed:** Scoped runs (capture or area refresh) seed only code-investigated nouns in that area; repo-wide bootstrap (`"create CONCEPTS.md"`) seeds the project's full declared domain model.
- **Qualifying bar:** Precise project-specific meaning a new engineer needs defined, standing as a concept in its own right (not a mere property or general programming/everyday term). If an entry depends on another undefined project-specific term, add that sibling too.

## Entry Rules, Standalone Constraint & Organization

- **Opinionated & standalone:** Pick one canonical name per concept and fold synonyms (`*Avoid:* ...`). Entries must teach without codebase/PR/Slack access — forbid file paths, class/function/table names, library calls, status/dates/owners, volatile config thresholds/enums (state behavior, not numbers), PR/issue links, and version-migration claims. Internal `CONCEPTS.md` cross-references are allowed.
- **Per-entry shape:** One-sentence definition (what it means and distinguishes it from neighbors), optional `*Avoid:*` aliases line directly beneath, and an optional second paragraph only for non-obvious behavioral/lifecycle/ownership/containment invariants linking related entries. Treat existing `## Relationships` sections as historical context (remove duplicates only when authorized refresh covers both entries and text retains the relation).
- **Organization & ambiguities:** Cluster by domain relationship (entities + states, processes + stages; flat list when small). End with `## Flagged ambiguities` recording settled team distinctions as one-line notes (e.g., *"'account' had been used for both Customer and User — these are distinct."*).

Illustrative shape (not a rigid template):

```markdown
## Dining room

### Reservation
A future commitment to seat a Party at a specified date and time.
*Avoid:* Booking, appointment

A Reservation owns its Party but acquires a Table only on arrival through a Seating. Lifecycle: Booked, Seated, Completed, No-Show; cancellation after Seating records No-Show.
```
