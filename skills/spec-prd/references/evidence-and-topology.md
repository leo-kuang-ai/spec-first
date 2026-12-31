# Evidence And Topology

Load before writing `Current System Snapshot`, `Change Delta`, topology, source-of-truth, or source-backed PRD claims.

## 1. Evidence Tags & Source Calibration

Label every material current-state claim with one tag (untagged claims cannot be treated as `confirmed-source` — move to `Evidence And Assumptions` or `Outstanding Questions`):
1. `confirmed-source` — directly confirmed by repo source, tests, docs, contracts, templates, or deterministic CLI output.
2. `user-stated` — explicitly stated by the current product owner and uncontradicted by confirmed source.
3. `source-candidate` — bounded search, local KB, code index, prior-artifact summary, or pointer not yet confirmed by direct read (degrade to bounded reads/`rg`/ast-grep/docs/tests when retrieval is unavailable).
4. `external-research` — dated external source with link/citation.
5. `assumption` — visible, reviewable agent inference.

- **Calibration vs product authority:** User/PRD decisions own WHAT, acceptance, scope, and non-goals. Code, docs, specs, glossaries, prior plans, `CONCEPTS.md`, `CONTEXT.md`, `CONTEXT-MAP.md`, and ADRs calibrate current behavior and risks without creating requirements or overriding non-goals (never mutate project-level context/glossary/ADR files; promotion is candidate-only).
- **Ratified vs raw input:** Separate ratified decisions (sign-off/review conclusions -> `user-stated`) from raw transcripts/chat/superseded drafts (`reference-claims`). Surface conflicts as `contradiction` and ask one minimal owner question.
- **Current-state coverage:** Check user-visible flows, routes/commands/APIs/jobs/skills/CLI, roles/permissions/tenants/regions, state/empty/loading/retry/cancel/failure behavior, and config/flags/generated runtime/package/docs/tests. Discovery constrains the PRD without expanding scope.
- **Change Delta vocabulary:** `keep`, `extend`, `replace`, `remove`, `unknown` (never vague "same as before" / "reuse existing logic").

## 2. Topology Framing Gate & Evidence Plan

Run early (run-local scratch, not a mandatory PRD section) on removal, migration, workflow/contract change, source-of-truth movement, generated runtime mirrors, package/docs/test cleanup, or cross-surface scope:
`candidate_topologies | load_bearing_surfaces | source_of_truth_risk | producer_consumer_risk | negative_space_risk | owner_question_needed | evidence_plan`.
Evidence plan row: `claim_or_question | surface | source_to_read_or_command | required_evidence_tag | why_load_bearing | fallback_if_unconfirmed` (mandatory for medium/high/topology-heavy PRDs; abbreviate only for small source-resolved single-surface `add`/`extend`).

| Topology | Primary PRD precision risk | Owner Question Ladder focus |
| --- | --- | --- |
| `add` | Attachment point & first consumer invented. | Attachment, first real consumer, unchanged defaults/permissions. |
| `extend` | Identity/default/permission change hidden as enhancement. | Preserved identity, unchanged defaults/entries/permissions/actors. |
| `replace` | Exit, coexistence, migration, rollback underspecified. | Old exit rule, coexistence window, compatibility, rollback. |
| `remove` | Live producers, consumers, tests, docs, package refs left behind. | Gone vs archived entries, outputs, docs/tests/package, consumers. |
| `migrate` | Dual-write, drift, validation, backout invented later. | Current vs target authority, coexistence/read path, drift check, backout. |
| `split` | Shared identity, release order, cross-scope contracts drift. | First plannable child, shared identity/dependencies. |
| `merge` | Stale aliases/routes/docs confuse consumers. | Canonical name/entry, fate of old aliases/routes/docs/consumers. |
| `policy-change` | Behavior vs docs-only blurs. | Policy owner, effective date/default, exception/support/audit copy. |
| `workflow-change` | Entry, helper, handoff, generated mirror, consumer missed. | Public entry, internal helper, dispatch, handoff, mirrors, downstream skills. |
| `contract-change` | Versioning, producer/consumer coverage, fixtures incomplete. | Producer, consumer, version/compat rule, proving fixtures/tests. |

Prefer source reads over owner questions; each owner question names its gap, source attempt, and PRD write target, continuing relentlessly via `references/grill-with-docs-integration.md` until a Canonical stop point (missing anchor / broad discovery -> `route-out`; no owner signal -> checkpoint).

## 3. Compact Boundary Blocks, Gates, And Contradictions

Include only blocks that prevent planning invention:
- **Surface Map:** `surface | current behavior | owner/source | artifact/contract | consumer | delta | evidence`
- **Producer / Artifact / Consumer:** `producer | artifact/schema/path | freshness/authority | consumers | change effect | evidence` (required for durable/semi-durable outputs).
- **Source-Of-Truth Resolution:** `current_source_of_truth | target_source_of_truth | generated_mirrors | non_authoritative_refs | conflict_rule` (mirrors/stale docs/external output are never source-of-truth unless promoted).
- **Negative Space:** Add negative acceptance examples (`NA-*`) for what must not be generated, called, installed, exposed, linked, consumed, widened, or treated as current truth.
- **Readiness gates:** Low-risk `add`/`extend` closes identity, first consumer, permissions/defaults, empty/error, non-goals; `replace`/`remove`/`migrate`/`merge`/`split` closes exit/coexistence/mirrors/docs/tests/rollback/aliases/consumers; `policy`/`workflow`/`contract` closes owner/entry/helper/handoff/mirrors/schema/consumers/release.
- **Contradictions (user vs source vs `docs/contracts/domain-glossary.md`):** Record `contradiction`, cite both sides (including `canonical_name`), give a safe recommended default (prefer established canonical term unless stale), and ask one grill question. Never silently convert `user-stated` to `confirmed-source` or override canonical terms.
