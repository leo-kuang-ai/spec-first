# `autofix_class` rubric (personas)

`autofix_class` describes follow-up work. Only finalized, confirmed `downstream-resolver` items (`manual` or `gated_auto`) enter the queue; caller authority governs edits. `mode:agent` is report-only.

## Persona guidance

- Prefer `gated_auto` for a localized change with a defensible `suggested_fix`.
- Use `manual` when the fix needs product intent, architecture, or cross-cutting refactors.
- Use `advisory` when nothing breaks if unfixed but the observation adds value.
- Do **not** emit `safe_auto` — callers decide what to apply; reviewers classify and propose.

## Owner field

| `owner` | Meaning |
|---------|---------|
| `downstream-resolver` | Caller or human should act after review. |
| `human` | Judgment required before implementation. |
| `release` | Operational / rollout follow-up. |

Do not use `review-fixer`.

## Severity Scale

All reviewers use P0-P3:

| Level | Meaning | Action |
|-------|---------|--------|
| **P0** | Critical breakage, exploitable security flaw, data/money loss or corruption | Must fix before merge |
| **P1** | Broken core operation, consumer crash, or wrong primary result/routing users act on | Resolve before merge |
| **P2** | Bounded boundary/edge omission or secondary audit/diagnostic gap with core result intact; perf/maintainability trap | Fix if straightforward |
| **P3** | Low-impact, narrow scope, minor improvement | User's discretion |

## Action Routing

Severity sets **urgency**; `autofix_class` and `owner` signal follow-up shape, not apply permission. Default review reports; only explicit `mutation_policy: apply-fixes` enters Stage 5c, and `mode:agent` never mutates.

| `autofix_class` | Default owner | Meaning |
|-----------------|---------------|---------|
| `gated_auto` | `downstream-resolver` or `human` | Concrete `suggested_fix` proposed; caller applies after judgment |
| `manual` | `downstream-resolver` or `human` | Actionable work needing design input or handoff |
| `advisory` | `human` or `release` | Report-only — learnings, rollout notes, residual risk |

Routing rules:

- **Synthesis owns final severity and route.** Judge by user/consumer consequence, not merely whether a spec sentence is violated. Proven record/data loss, duplicate billing/corruption, or exploitable security flaws are P0 even pre-production. P1 requires broken core behavior, consumer failure, wrong primary output/routing, or silent primary-data corruption. When the main operation remains intact, single-point boundary off-by-one omissions or incomplete secondary audit/diagnostic reporting stay P2 (keep measurements; size alone is P2).
- **Choose the more conservative route on disagreement.** Merged findings may move from `gated_auto` to `manual`, never widen without stronger evidence.
- **Legacy routing.** Recover original evidence before resubmitting `safe_auto` or `review-fixer` with current classes and owners; do not promote unverified items.
- **`requires_verification: true` means any caller-applied fix needs targeted tests or follow-up validation.**

## Protected Artifacts

Protected local pipeline artifacts cover all files/subdirectories under repo-relative `docs/plans/`, `docs/solutions/`, and legacy `docs/brainstorms/`; never delete, remove, or gitignore them. Name similarity (e.g., `skills/**/references/personas/`) grants no protection, and this fixed `docs/` root inherits no second CE root. Applies to all review paths: synthesis discards violating cleanup findings while keeping normal defect review.
