# Optional Plan Sections, Atomic Skip Test & Prose Economy (On-Demand)

Load from `references/plan-sections.md` for skip eligibility, optional section criteria, agent agency, or prose-tightening rules.

## Atomic Skip Test

Bias toward writing a plan when unsure. Skip formal plan creation **only** when ALL hold: (1) atomic (one commit, no meaningful unit split); (2) no KTDs constraining implementation (caching, package migration, and rate limiting all have KTDs -> write a plan); (3) self-evident scope with no boundaries to pin; (4) no upstream artifact/R-IDs needing trace. Genuine skips (typo fix, simple rename, non-breaking patch bump) proceed straight to `spec-work`/implementation.

## Optional Sections Catalog (Include Only When Material — Never Pad)

- **High-Level Technical Design:** Multi-component architecture, sequencing, state machines, branching gates, diagrams (skip for one-paragraph pattern applications).
- **Scope Boundaries:** Contested scope, tempting non-goals, or `Deferred for later` vs `Outside this product's identity`.
- **Open Questions:** Genuine unresolved blocking/deferred items (never write empty `"Open Questions: none"`).
- **Risks & Dependencies:** Real external/version/behavioral risks or material upstream dependencies.
- **Acceptance Examples:** State-dependent/conditional requirements where prose leaves edge-case ambiguity.
- **Documentation / Operational Notes:** Explicit doc, monitoring, runbook, or rollout instructions.
- **Sources / Research:** Code paths, docs, RFCs, or prior plans that help a cold implementer (zero process exhaust).

**Agent agency:** Catalog is a floor, not a ceiling — add custom sections, group by capability/component/milestone, or place visualizations where clearest (unified artifacts keep distinct Summary vs Problem Frame and byte-preserved upstream Product Contracts).

## Prose Economy

Earn length through coverage, never wordiness: lead with decision/outcome; one idea per sentence; one intent sentence + `<=1` qualifier per requirement/unit (defer forks to Open Questions); cut hedges/intensifiers (`critically`, `deliberately`, `explicitly`, `genuinely`, `actually`, `simply`) while keeping paths, IDs, dates, conditionals, and thresholds verbatim; resolve superseded text in place (no strikethrough strata). **Named check:** could an implementer spot a contradiction in one pass?
