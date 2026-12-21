# Code Review Output Examples & Anti-Patterns (On-Demand)

Load this file from `references/review-output-template.md` when you want a full worked Markdown rendering example or anti-pattern illustration.

## Inline example

```markdown
## Code Review Results

Not ready. A zero override returns the subtotal. Independent verification is missing.

### Scope and intent

Current checkout, one tracked file against the supplied base. Preserve explicit totals. Report-only, no commit authority. Reviewer: inline-fallback.

### P1 -- High

- **#1** `totals.js:1` uses `override || subtotal`. For `displayTotal(0, 80)` this evaluates to 80. The documented default applies only to null or missing values. Check a nullish fallback with zero and null inputs. Confidence 100, unresolved, human review needed.

### Coverage

No reviewer dispatch authorization. No independent review, validator or peer. No targeted command ran. The zero case follows from the expression. No other change or test coverage is claimed.

---

> **Verdict:** Not ready. Independently verify #1 against the documented input contract.

### Actionable Findings

Actionable findings: none. Artifact unavailable. Evidence is included above.
```

## Confirmed item in a dispatched report

When an independent validator actually confirmed the same claim, retain the location, evidence and reason in the findings section. A corresponding closing index entry could be `#1 P1 totals.js:1 | Zero override lost | local correction | gated_auto | suggested fix present | 100`. An applied item belongs only in Applied. Keep human decisions distinct within grouped findings.

## Anti-patterns

Do NOT produce output like this. The following is wrong:

```markdown
Findings

Sev: P1
File: foo.go:42
Issue: Some problem description
Reviewer(s): adversarial
Confidence: 75
Route: advisory -> human
────────────────────────────────────────
Sev: P2
File: bar.go:99
Issue: Another problem
```

This fails because of the **box-drawing `────` separators between items**, no stable finding numbers, no severity-grouped `###` headers, no `## Code Review Results` title, and a verdict not set apart. The `────` rules and missing structure are the problem — `Field:`-prefixed lines are not themselves banned, but here they carry no stable numbers and bury depth. Prefer a terse table or a keyed list; put depth in a per-finding detail line (`- **#N** — …`), not in box-drawn blocks.
