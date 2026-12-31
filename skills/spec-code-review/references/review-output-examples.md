# Code Review Output Examples & Anti-Patterns (On-Demand)

Load from `references/review-output-template.md` only when a worked Markdown example is needed.

## Inline Example

```markdown
## Code Review Results

Not ready. A zero override returns the subtotal. Independent verification is missing.

### Scope and intent

Current checkout, one tracked file against supplied base. Preserve explicit totals. Report-only, no commit authority. Reviewer: inline-fallback.

### P1 -- High

- **#1** `totals.js:1` uses `override || subtotal`. For `displayTotal(0, 80)` this returns 80; documented default applies only to null/missing values. Check nullish fallback with `0` and `null`. Confidence 100, unresolved, human review needed.

### Coverage

No reviewer dispatch authorization. No independent review, validator, or peer. No targeted command ran.

---

> **Verdict:** Not ready. Independently verify #1 against the documented input contract.

### Actionable Findings

Actionable findings: none. Artifact unavailable. Evidence is included above.
```

## Dispatched Confirmed Item & Anti-Pattern

For an independently confirmed finding, keep location/evidence/reason under Findings and index it in Actionable Findings (`#1 P1 totals.js:1 | Zero override lost | local correction | gated_auto | suggested fix present | 100`); put verified applied fixes in Applied only.

Avoid box-drawing separators (`────`), unnumbered findings, missing `## Code Review Results` / severity `###` headings, or unseparated verdicts — prefer terse tables or numbered `- **#N**` bullets.
