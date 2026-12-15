# `autofix_class` rubric (personas)

`autofix_class` describes the follow-up work. Only the finalized, confirmed `downstream-resolver` subset with `manual` or `gated_auto` can enter the queue. Separate caller judgment and authority govern any edit. `mode:agent` stays report-only.

## Persona guidance

- Prefer `gated_auto` when you can write a defensible `suggested_fix` for a localized change.
- Use `manual` when the right fix depends on product intent, architecture, or cross-cutting refactors.
- Use `advisory` when nothing breaks if left unfixed but the observation has value.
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
| **P0** | Critical breakage, exploitable vulnerability, data loss/corruption | Must fix before merge |
| **P1** | High impact or broken essential consumer contract | Resolve before merge |
| **P2** | Moderate issue with meaningful downside (edge case, perf regression, maintainability trap) | Fix if straightforward |
| **P3** | Low-impact, narrow scope, minor improvement | User's discretion |

## Action Routing

Severity answers **urgency**. `autofix_class` and `owner` are **signal** describing follow-up shape for callers — not apply permission or an apply gate. Ordinary/default review reports. Only explicit `mutation_policy: apply-fixes` can enter Stage 5c, and `mode:agent` never mutates.

| `autofix_class` | Default owner | Meaning |
|-----------------|---------------|---------|
| `gated_auto` | `downstream-resolver` or `human` | Concrete `suggested_fix` proposed; caller applies after judgment |
| `manual` | `downstream-resolver` or `human` | Actionable work needing design input or handoff |
| `advisory` | `human` or `release` | Report-only — learnings, rollout notes, residual risk |

Routing rules:

- **Synthesis owns final severity and route.** Trace the consequence. Proven loss or corruption of records or money is P0 even before production. P1 includes a broken core operation or a wrong primary result users act on, even if only displayed. P2 covers bounded edge cases or secondary diagnostics with the core result intact. Keep measurements. Size alone is P2.
- **Choose the more conservative route on disagreement.** A merged finding may move from `gated_auto` to `manual`, but never widen without stronger evidence.
- **Legacy routing.** Recover the original evidence before resubmitting `safe_auto` or `review-fixer` with current classes and owners. Do not promote unverified legacy items.
- **`requires_verification: true` means any caller-applied fix needs targeted tests or follow-up validation.**

## Protected Artifacts

The local pipeline artifact protection scope includes all files under the repo-relative paths `docs/plans/` and `docs/solutions/`, as well as legacy `docs/brainstorms/`, including all nested subdirectories; no deletion, removal, or gitignore is permitted. Ordinary similarly-named directories do not receive protection due to name similarity with prompt assets in `skills/**/references/personas/`. The current contract uses a fixed `docs/` root and does not inherit a second artifact root from CE configuration. This rule constrains all review paths; synthesis discards cleanup findings that violate this rule; normal review for content defects remains effective.
