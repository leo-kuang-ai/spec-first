# Document Review Output Template

Interactive `markdown-write` presentation ONLY (before the routing question in `references/walkthrough.md`). Every rendered finding satisfies `references/rendering-floor.md`. Group by severity (not reviewer), use pipe-delimited Markdown tables (`| col | col |`, NEVER ASCII box-drawing), and escape literal `|` inside cells as `\|`.

Translate internal enums in prose ("fixes", "proposed fixes", "decisions", "FYI observations"); only the `Tier` column shows `gated_auto`/`manual`. `Confidence` shows integer anchors (`50`/`75`/`100`; `0`/`25` are dropped in synthesis).

## Layout Sketch

```markdown
## Document Review Results
**Document:** <path> | **Type:** <type> | **Reviewers:** <selected personas>
Applied N fixes. K items need attention (X errors, Y omissions). Z FYI observations.

### Applied fixes
- <what changed and where> (<persona>)

### P0 — Must Fix
#### Errors
| # | Section | Issue | Reviewer | Confidence | Tier |
|---|---------|-------|----------|------------|------|
| 1 | <section> | <consequential error> | <persona> | 100 | manual |

### P1 — Should Fix
#### Omissions
| # | Section | Issue | Reviewer | Confidence | Tier |
|---|---------|-------|----------|------------|------|
| 2 | <section> | <consequential omission> | <persona> | 75 | gated_auto |

### P2 — Consider Fixing
(Same columns as P0/P1; omit empty severities and empty `#### Errors`/`#### Omissions`.)

### FYI Observations
| # | Section | Observation | Reviewer | Confidence |
|---|---------|-------------|----------|------------|
| 1 | <section> | <supported anchor-50 observation> | <persona> | 50 |

### Residual Concerns
| # | Concern | Source |
|---|---------|--------|
| 1 | <consequential unresolved gap> | <persona> |

### Deferred Questions
| # | Question | Source |
|---|----------|--------|
| 1 | <unresolved question for later stage> | <persona> |

### Coverage
| Persona | Status | Findings | Auto | Proposed | Decisions | FYI | Residual |
|---------|--------|----------|------|----------|-----------|-----|----------|
| <persona> | completed | 1 | 0 | 1 | 0 | 0 | 0 |
| <persona> | not activated | -- | -- | -- | -- | -- | -- |
```

## Section, Count & Chain Rules

- Compute counts from deduplicated detail records (`pending = Proposed + Decisions`; `Findings = Auto + Proposed + Decisions + FYI` exact; `Auto` = anchor-100 `safe_auto`, `Proposed` = anchor-75/100 `gated_auto`, `Decisions` = anchor-75/100 `manual`, `FYI` = anchor-50; never invent extra columns). Omit empty sections (keep FYI clause in summary line even when 0).
- **High-count mode (combined FYI + Residual + Deferred >= 5):** collapse those three observational buckets to a one-line count + tight bullet list (no table, no per-item `Why`); actionable P0–P3 findings stay fully rendered.
- **Premise chains (3.5c):** render a root at its severity position with an indented `Dependents (N)` sub-block immediately below; dependents MUST NOT appear at their own severity position (each still counts once in Coverage).
- **Coverage footnotes (below table, omit when zero, exact order):** `Dropped: N (anchors 0/25 suppressed)` -> `Chains: N root(s) with M dependents` -> `Restated: N (residual/deferred items suppressed as duplicates of actionable findings)`.
