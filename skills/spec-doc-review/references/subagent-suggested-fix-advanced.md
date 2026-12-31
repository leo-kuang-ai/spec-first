# `suggested_fix` — Advanced Rules

Lazy reference for `references/subagent-template.md` covering multi-facet fixes, strawman analysis, and `safe_auto` vs `gated_auto` scope boundaries.

## Committed Recommendation (No Alternative Menus)

`suggested_fix` must commit to one Apply payload — never `(a)/(b)/(c)` lists, "either X or Y", or "consider A or B":
- **Valid shapes:** single action, multi-facet action naming every piece that lands together, or composite combining specific elements (e.g., A+C) directly.
- **Test:** if Apply would still require choosing a sub-option, rewrite as the committed choice (or emit separate findings if independent).

## Strawman-Aware Classification

Count ONLY alternatives a competent implementer would genuinely weigh. "Do nothing / accept defect", "document drift in release notes", or "defer" while leaving the failure active are strawmen (not real alternatives -> `safe_auto`/`gated_auto`, not `manual`).
- Genuine tradeoff (e.g., cache key with user-id vs disabling caching entirely) -> `manual`.
- On `safe_auto` via strawman dismissal, name dismissed strawmen in `why_it_matters`; if ANY plausible non-strawman alternative exists, downgrade to `gated_auto`.

## Classify By What Is Written, Not Minimum Fix

If `suggested_fix` goes beyond the mechanical minimum by adding inferred claims or opportunistic refactors not established by the document, either **trim** back to the minimum to retain `safe_auto` (emitting any evidenced extra separately at anchor 50+) or **gate** at `gated_auto` so the user confirms the added scope.
