# Optional Plan Sections, Atomic Skip Test, And Prose Economy (On-Demand)

Load this reference from `references/plan-sections.md` when evaluating whether a very small task should skip a formal plan document, deciding whether optional sections apply, or tightening prose density during plan drafting/deepening.

## Decide whether a plan doc is warranted at all

Not every invocation of `spec-plan` should produce a plan document. For genuinely atomic work, the doc is ceremony — the implementer (whether `spec-work` or a human) can act directly without IDed units, KTDs, or Requirements as a checklist.

**Bias toward producing a plan.** The risk asymmetry favors writing one: a thin plan doc for small work is mild ceremony, but skipping a plan when one was warranted costs the implementer real time (reinvented decisions, lost unit boundaries, no IDed requirements to verify against). When unsure, write the plan.

**Skip implementation-ready plan creation only when ALL of these hold:**
- The work is **atomic** — fits in one commit, no meaningful unit boundaries to break out independently.
- There are **no design choices that constrain implementation** — no Key Technical Decisions worth recording.
- There are **no scope boundaries worth pinning** in writing — the work scope is self-evident from the user's request.
- **No upstream artifact** (a brainstorm with R-IDs, an incident report, a deferred-follow-up item from a prior plan) needs traceability through this plan.

**Stress test the "looks atomic" case:**
- *"Add caching to this endpoint"* — TTL, invalidation, cache key shape, and backend selection are all KTDs. Write the plan.
- *"Migrate from package A to package B"* — semantic differences create migration KTDs. Write the plan.
- *"Add rate limiting"* — algorithm, scope, and configurability are all KTDs. Write the plan.

Genuine skip cases: *"Fix typo in README line 47"*, *"Rename `oldFn` to `newFn` across the repo"*, *"Bump dependency X to v2.3.1"* (unless breaking changes warrant unit-by-unit migration). When skipping, proceed directly to `spec-work` or implementation.

## Optional Sections Catalog (Include When Material)

Filling a section with placeholder prose is worse than omitting it. Include only when the specific plan has content the section surfaces:

- **High-Level Technical Design** — include when the approach has shape that prose alone doesn't carry well (architecture across components, sequencing across processes, state machines, branching gates, diagrams). Skip when a one-paragraph pattern application suffices.
- **Scope Boundaries** — include when scope is contested, tempting non-goals need explicit naming, or "deferred for later" needs distinguishing from "outside the product's identity." Skip when obvious from Requirements.
- **Open Questions** — include when genuinely unresolved items block planning or implementation. Skip when complete; never write an empty "Open Questions: none" section.
- **Risks & Dependencies** — include when real risks (external service changes, version pins under churn, behavioral assumptions) or material upstream dependencies exist. Skip for low-risk localized work.
- **Acceptance Examples** — include when requirements have state-dependent or conditional shapes ("When X, Y") where prose alone leaves edge-case ambiguity.
- **Documentation / Operational Notes** — include when docs, monitoring, runbooks, or rollout steps need explicit notes.
- **Sources / Research** — surface code locations, external docs, RFCs, constraints, or prior plans that help a cold implementer make better choices. Omit process exhaust.

## Agent agency

The catalog is a floor, not a ceiling. When content doesn't fit any catalog section, introduce a new one. The agent also picks per artifact:
- Whether Problem Frame merges into Summary for legacy/non-unified artifacts only (unified artifacts retain distinct sections, and upstream Product Contract bytes remain unchanged)
- Sub-groupings (Requirements by capability, KTDs by component, Units phased into milestones)
- How much detail each section carries, and whether visualizations live in HTD or embedded in other sections

## Prose economy

A deep plan earns length through coverage (more units, traced requirements, real risks), never through wordiness:
- **Lead with the decision or outcome.** Conclusion first, then reason, then background; one claim plus support per paragraph (Summary stays proposal-only; Problem Frame stays motivation-only).
- **One idea per sentence.** Keep Summary to a handful of sentences; keep KTD rationale to the load-bearing reason.
- **One sentence of intent plus at most one qualifier per requirement/unit.** Send forks to Open Questions instead of writing both arms inline.
- **Cut hedges and intensifiers** ("critically", "deliberately", "explicitly", "genuinely", "actually", "simply") and **prefer verbs to nominalizations**. Keep file paths, IDs, dates, domain terms, conditionals, and exact thresholds verbatim.
- **Resolve in place; don't stratify.** Rewrite or remove superseded text instead of stacking strikethroughs or resolution layers.
- **Named test before declaring written:** could the implementer find a contradiction in each section in one pass? Split or defer any sentence with multiple parentheticals or dual outcomes.
