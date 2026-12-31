# <Feature name>: Incremental Product Requirements

Baseline body for every PRD. Compose frontmatter, machine sections (`Outstanding Questions`, `Owner Decision Trace`, `Design Source Coverage`, `Readiness Self-Check`), and receipts from `references/prd-output-template.md` — never prefill readiness metadata here. Write in the user's language while retaining canonical section identities (`<!-- prd:section=... -->`). Include every **[core]** section; expand **[conditional]** sections only when scope/risk requires. Add one primary surface template (secondary only for real mixed-surface changes) and `../overlays/securities.md` only on explicit securities/trading signals. Describe WHAT, rules, scope, and acceptance (never DB schemas, API fields, file edits, or tasks). Ask only the current user; specialist/legal/compliance docs are evidence, not a second human contact.

---

<!-- prd:section=summary -->
## Summary [core]

State who does what today, what changes, what stays unchanged, and each open decision tied to its affected scenario (no duplicate executive summary).

## PRD Metadata [core]

| Field | Value |
| --- | --- |
| Requirement name / `spec_id` | |
| Business domain / Target surface | App / H5-PC / Admin / Backend / CLI / Mixed / Generic |
| Region, market, or tenant | State if N/A |
| Target users / customer types | |
| Funds/trades or sensitive data affected? | Yes/No + scope & masking |
| External rules / specialist review needed? | Yes/No/Open + source/condition |
| Related documents | Prototype, design, prior PRD, policy |

## Change Delta [core]

| Change | Behavior | Existing capability | User/data/ops impact | Evidence tag |
| --- | --- | --- | --- | --- |
| keep / extend / replace / remove / unknown | | | | `confirmed-source \| user-stated \| source-candidate \| external-research \| assumption` |

Cite evidence for retained behavior; never write vague "as before".

## Requirements [core]

Give each independently testable behavior an ID (EARS: trigger -> actor/system -> observable outcome) and number business rules separately (`BR-001`); replace vague words ("better", "appropriate") with measurable states/boundaries. Explicitly resolve acceptable fallback for security, privacy, compliance, funds, or irreversible changes.

| ID | Priority | Trigger / Actor | System behavior & visible result | Acceptable fallback | Blocks release? | Evidence / constraint |
| --- | --- | --- | --- | --- | --- | --- |
| R-01 | P0 | | | | Yes / No | |

## Scope Boundaries [core]

- **In scope:** <Included behavior>
- **Non-goals:** <Excluded behavior>
- **Related modules/docs:** <Named document + section>
- **Regional / market / tenant differences:**

| Difference | Default rule | Region/Tenant A | Region/Tenant B | In scope? |
| --- | --- | --- | --- | --- |
| Capabilities / Permissions / Timezone / Copy / Billing | | | | |

## Acceptance Examples [core]

Provide >=1 positive and >=1 exceptional case per core requirement (cover duplicates, state conflicts, timeouts, partial success, cancellation, permissions, legacy data, regional rules where relevant):

```text
AE-01 (R-01): Given <state>, when <action>, then <observable result>.
AE-02 (R-01): Given <state>, when <invalid action>, then <rejection & feedback>, with no unintended state/data/audit effects.
```

## Evidence And Assumptions [core]

| Claim | Evidence tag | Source or reasoning | How to confirm |
| --- | --- | --- | --- |
| | `confirmed-source \| user-stated \| source-candidate \| external-research \| assumption` | | Source or current user |

State permission, data sensitivity, funds/trading, audit, and compliance boundaries; route unresolved decisions to canonical `Outstanding Questions`.

## Problem Frame [conditional]

Present user/ops problem, cost of inaction, and meaningful outcome (no implementation).

## Goals / Success Metrics [conditional]

| Goal | Desired outcome | Measure (baseline/window if known) | Data source |
| --- | --- | --- | --- |
| Business / User / Risk-Compliance / Ops | | | |

Never invent numeric targets without a trustworthy baseline.

## Current System Snapshot [conditional]

| Existing capability / route / role / state / exception / setting | Observed behavior | Evidence tag |
| --- | --- | --- |

## Glossary & Core Entities [conditional]

| Term / Entity | Business meaning & attributes | Relationships / Source |
| --- | --- | --- |

## Actors & Use Cases [conditional]

| Role | Scenario & Goal | Permissions & data boundaries |
| --- | --- | --- |

- **UC-01 <Title> (Covers R-01):** Actor/trigger -> Precondition -> Main path -> Alt/error path -> Outcome.

## Interaction Requirements [conditional]

| Element | Required? | Entry / Display / Interaction / Copy | Empty / Loading / Error / Confirm-Cancel / A11y / i18n | Risk or constraint |
| --- | --- | --- | --- | --- |

## Data / Compliance Boundaries & Retention [conditional]

| Record | Classification | Visibility / Masking | View / Edit / Export rules | Audit, retention & expiry action | Evidence / Open gap |
| --- | --- | --- | --- | --- | --- |

## Exception Handling [conditional]

| Scenario (empty/limit/conflict/timeout/dup/partial/cancel/unauth/window) | System behavior | User feedback | Retry? | State/data/audit effects |
| --- | --- | --- | --- | --- |

## Release / Operation Readiness & Dependencies [conditional]

| Item (review / rollout / old-client compat / legacy data / runbook / support / rollback UX / dependency) | Decision or status | Owner / Evidence | Blocks start or release? |
| --- | --- | --- | --- |

## Nonfunctional Requirements [conditional]

| Dimension (Latency / Capacity / Continuity / Security / Privacy-Compliance / Observability / A11y-i18n) | User-observable requirement | How to measure | Blocks release? |
| --- | --- | --- | --- |

## Requirements Traceability Matrix [conditional]

| Requirement | Rule | Acceptance | Constraint / Risk | Evidence | Priority |
| --- | --- | --- | --- | --- | --- |
| R-01 | BR-001 | AE-01 | | | P0 |

## Required Review and Sign-off [conditional]

Sign-off is source evidence only; never route human questions outside the current conversation user.

| Reviewer (Compliance / Risk / Legal) | Subject | Status | Basis / Signatory / Date | Blocks release? |
| --- | --- | --- | --- | --- |

## Open Question Candidates [conditional]

Authoring aid only (not a machine section). Promote only gaps affecting WHAT, acceptance, or scope to canonical `Outstanding Questions` from `references/prd-output-template.md`.

| Gap | Source to check | PRD write target | Recommended answer / Reason open |
| --- | --- | --- | --- |

## Change History & Handoff

| Date | Author | Change |
| --- | --- | --- |
| YYYY-MM-DD | <Name> | Initial draft |

Recommend `spec-plan` only when machine sections and finalize receipt are valid and planning need not invent WHAT; route critique to `spec-doc-review`; never jump directly to `spec-work`.
