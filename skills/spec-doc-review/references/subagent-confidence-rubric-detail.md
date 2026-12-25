# Confidence Anchor — Full Behavioral Rubric

Lazy reference for `references/subagent-template.md`. Anchor and severity are independent axes: anchor gates surface (`0`/`25` dropped silently, `50` -> FYI, `75`/`100` -> actionable), while severity orders within actionable.

- **`0` / `25` (suppress silently — never emit):** false positive, pre-existing, or unverified guess (enum values exist only so synthesis can track drops; FP catalog shapes are suppressed outright, never routed to `50`).
- **`50` (supported advisory -> FYI):** passes consequence admission but stays below the actionable bar; name concrete effect, evidence, and remaining uncertainty (never route harmless preferences or "nothing breaks" items here).
- **`75` (highly confident -> actionable):** verified issue an implementer/reader will concretely hit (wrong deploy order, unimplementable step, contract mismatch, decision-blocking missing evidence). Pure strength-of-argument opinions ("motivation is thin") do NOT qualify without a concrete downstream consequence.
- **`100` (absolutely certain -> actionable):** directly confirmed by document text, codebase, or cross-references with zero room for interpretation.
