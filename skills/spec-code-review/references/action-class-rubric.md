# `autofix_class` Rubric

`autofix_class` describes follow-up shape, not apply permission. Only finalized, confirmed `downstream-resolver` items (`gated_auto` or `manual`) enter the queue; default review reports, only explicit `mutation_policy: apply-fixes` enters Stage 5c, and `mode:agent` never mutates.

## Classes & Owners

- `gated_auto` (`downstream-resolver` | `human`): localized fix with concrete `suggested_fix`.
- `manual` (`downstream-resolver` | `human`): actionable work needing design, product intent, or cross-cutting edits.
- `advisory` (`human` | `release`): report-only learning, rollout note, or residual risk.
- Owners: `downstream-resolver` (caller/human acts post-review), `human` (decision first), `release` (rollout/ops). Never emit `safe_auto` or `owner: review-fixer`.

## Severity Scale (P0-P3)

- **P0:** Critical breakage, exploitable security flaw, data/money loss or corruption -> must fix before merge (even pre-production).
- **P1:** Broken core operation, consumer crash, wrong primary output/routing, or silent primary-data corruption -> resolve before merge.
- **P2:** Bounded boundary/edge omission or secondary audit/diagnostic gap with core intact; perf/maintainability trap -> fix if straightforward.
- **P3:** Low-impact, narrow improvement -> user's discretion.

## Routing & Protected Artifacts

- **Synthesis owns final severity/route** by user/consumer consequence (keep measurements; size alone is P2). Merged ties tighten `gated_auto` -> `manual`, never widen. Remap legacy `safe_auto`/`review-fixer` only after recovering original evidence. `requires_verification: true` requires targeted tests or follow-up validation after apply.
- **Protected artifacts:** Repo-relative `docs/plans/`, `docs/solutions/`, and legacy `docs/brainstorms/` (all files/subdirs) must never be deleted, removed, or gitignored. Name similarity (e.g. `skills/**/references/personas/`) confers no protection, and this fixed `docs/` root inherits no secondary alias root. Synthesis discards violating cleanup findings while keeping normal defect findings.
