# Contract Reset Lite Product Analysis

Loaded **only** when the invocation explicitly includes `analysis_profile=contract-reset-lite` (opt-in evaluation branch, not default `spec-prd`).

## Invariants

- Keep durable topology `docs/brainstorms/*-requirements.md` (`artifact_kind: prd-requirements`), preview-first `create`/`refine`, report-only `validate`, Decision Card, checker/finalizer, producer receipt, and optional `--verify-receipt`. Create no separate analysis artifact, progress ledger, second OQ schema, unified-plan sibling, or runtime projection.
- Scripts own structure, trace, path, hash, and receipt facts; LLM owns analysis, recommendation, and semantic readiness but never confirms a product decision.
- **Sole confirmer:** The current user is the only human question recipient and the sole product confirmer for target WHAT, priority, risk acceptance, scope caps, and defer decisions. Regulatory, privacy, security, financial, and professional claims still record evidence need, affected R/AE refs, confirmation timing, and fallback, but named specialists or historical sign-off roles remain evidence provenance rather than a second contact.

## Single Run-Local Product Analysis Brief

Build one visible run-local Brief before any durable write (replaces parallel Requirement Analysis Gate, Product Expert Lens ranking, and Push-Right maps; consult `product-expert-lens.md` only if competing risks cannot be ranked):

| Field | Required content |
| --- | --- |
| `product_frame` | actor, problem, expected outcome, why now, success evidence, candidate release slice |
| `current_target_delta` | confirmed current behavior, target behavior, observable delta |
| `source_inventory` | per source: `source_ref`, `source_type`, `read_status`, `evidence_tag` (`confirmed-source\|user-stated\|source-candidate\|provider_untrusted\|external-research\|assumption`), freshness/version, confirmation scope/basis, sensitivity/sanitization limit, affected PRD write target, readiness consequence |
| `confirmation_conflicts` | conflicting, superseded, unread, or weak-basis claims + affected write targets |
| `candidate_behaviors` | states, errors, permissions, degraded behavior, compatibility, observable scenarios |
| `priority_confirmation` | evidence for user's priority/risk confirmation (else keep labeled candidate) |
| `acceptance_gaps` | load-bearing R/AE gaps + what planning would invent if open |
| `design_coverage` | `not-applicable`, covered refs, or unread/degraded items + readiness consequence |
| `next_source_or_decision` | single highest-value next source read or current-user confirmation |
| `closure_summary` | source-resolved, owner-answered/capped, evidence-backed assumption, HOW pushdown, blocker, or route-out residue |

Every load-bearing gap must map to a PRD write target and an unambiguous next action; otherwise choose `ask-owner-first`, `checkpoint-prd`, or `route-out`. `read_status` proves accessibility only; code confirms current behavior (not target scope/priority); meeting notes require ratification + basis + freshness; model/external/provider/design claims stay candidate until confirmed.

## Release-Bounded Closure & Artifact Mapping

- Close source-answerable gaps first; ask one highest-risk question at a time via normal Interaction Method.
- Moving a question out of this release requires checkable evidence that it changes zero acceptance, compatibility, rollout, data authority, permissions, fallback, or current R/AE set, plus a reopen condition (`source-backed-non-WHAT-assumption`); "not in this release" alone is not closure.
- Compact analysis (fewer rows, never skipping Brief/Decision Card/checker/finalize) is allowed only for a single surface with zero conflicts, high-risk gaps, or load-bearing unread evidence.
- Load deeper refs only on trigger: domain/glossary -> `domain-language-and-decision-ledger.md`; sustained rough interview -> `grill-with-docs-integration.md`; design -> `design-source-evidence.md`; oversized/resume -> `large-input-checkpoint.md`.
- **Map Brief to existing PRD sections:** `product_frame` -> Summary; `current_target_delta` -> Current System Snapshot & Change Delta; `source_inventory`/`confirmation_conflicts` -> Evidence And Assumptions & Decision Notes; `candidate_behaviors`/`acceptance_gaps` -> Requirements & Acceptance Examples; scope proof/reopen -> Scope Boundaries / Planning Recheck / Outstanding Questions; owner answer/cap -> Owner Decision Trace + bound OQ; `design_coverage` -> Design Source Coverage; `closure_summary` -> Readiness Self-Check + Decision Card (`preflight_sweep_closure`, non-`skipped` `clarification_evidence`).
- **Pre-`final-prd` semantic check:** explicit frame/slice, current vs target separated, no source exceeds confirmation scope, every load-bearing R traced to AE, critical state/error/permission/degraded/compat/fallback/reopen closed or blocking, planner need not invent WHAT. Failure -> `checkpoint-prd` or `ask-owner-first`; pass -> `prd-output-template.md`, `prd-readiness-lens.md`, producer finalizer (`validate` uses Brief report-only, zero mutation).
