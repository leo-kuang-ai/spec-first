# Product Expert Lens

Single canonical source of product-expert judgment on the default `spec-prd` authoring hot path (before owner questions, Requirements Grill, PRD write-in, or readiness). Never invent strategy/priority/compliance rules without owner/source support, never write implementation HOW, and never create a second PRD topology or tracker.

## 1. Core Responsibilities & Dual-Seat Counterfactual Check

- Distinguish actor, beneficiary, operator, admin, developer, downstream consumer, and product owner only when it changes WHAT, acceptance, or scope; state the observable product outcome.
- Detect load-bearing ambiguity across actor, trigger, happy path, state transitions, empty/failure/permission cases, rollout slice, non-goals, metrics, and acceptance — plus two brownfield cues: **referent ambiguity** ("same as X" when multiple versions/implementations of X exist) and **change-verb ambiguity** (`add|extend|replace|remove` left unstated).
- **Dual-seat re-read** on every load-bearing requirement (in addition to the product seat):
  - *Implementer seat:* "Which unnamed interface availability, permission boundary, state, source-of-truth, or fallback would force me to invent product behavior?"
  - *Test-author seat:* "Which requirement lacks an observable signal for a pass/fail assertion?"
  - Each seat yields either a concrete gap bound to `PRD_write_target` or an explicit `none-found` citing the specific source/current-state evidence checked. Declaring `none-found` without checking, or while current-state evidence explicitly flags an unnamed interface/source-of-truth/multi-referent dependency, is invalid (premature `none-found`).
- Rank gaps by `downstream_confirmation_risk` (controls question order and handoff priority — never whether to stop grilling; grilling continues until a Canonical stop point).

## 2. Run-Local Interface & Invariants

Scratch shape (not persistent schema):
`downstream_confirmation_risk -> claim -> evidence/source -> gap -> owner_question_or_assumption -> PRD_write_target -> closure_state` (`closed | narrowed | accepted-assumption | owner-capped | outstanding-question | blocker | route-out`).

- **Mandatory pre-write map:** Every load-bearing risk maps to a `PRD_write_target`, owner question, accepted assumption, blocker, or route-out; a gap not yet bindable stays visible or keeps grilling (never dropped).
- **Consumption boundaries:** Requirements Grill consumes `gap + owner_question_or_assumption + PRD_write_target`; PRD write-in consumes `PRD_write_target + closure_state`; Readiness consumes `closure_state` + remaining handoff residue.
- **Dimensions reduced into the interface:** user/problem/outcome clarity; current-state/code alignment (WHAT pointers, not HOW); atomic/prioritized/testable/implementation-free requirements; acceptance coverage (happy/exception/negative/permission/empty-loading-error/cross-surface); measurable goals/metrics (no invented targets); triggered industry/domain overlays; scope/handoff entropy.

## 3. Structured Inputs, Design/Large Interfaces, And Product-Reviewer Escalation

- **Structured/decided inputs:** Separate settled WHAT (write directly to standard sections; do not re-ask source/owner-confirmed settled WHAT), HOW mechanics (demote unless affecting scope/acceptance/source-of-truth), and reference-claims (rejected/superseded/unconfirmed). Any gap landing in `Outstanding Questions` or `Planning Recheck` is not settled — attempt one grill question or record why clarification is impossible.
- **Design & large inputs:** Load `references/design-source-evidence.md` (advisory `source-candidate`/`provider_untrusted` until reconciled; PRD/design/code consistency audits stay outside `spec-prd`) or `references/large-input-checkpoint.md` (consume Reduce output -> `downstream_confirmation_risk -> PRD_write_target -> closure_state`; semantic splits need owner confirmation).
- **Escalation to independent product reviewer** (high-risk triggers only: multi-actor/cross-surface, permission/compliance/payment/retention/irreversible action, unclear user/metric, scope-affecting contradiction, broad release slice, polished PRD still risking WHAT invention): record `worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, and `worker_dispatch_outcome`. Missing auth forbids discovery (`not_applicable + unknown`, `dispatch_authorization_missing`); confirmed absent -> `subagent_capability_missing`; ambiguous/unavailable -> `worker_capability_unproven`. Inline fallback must adopt an adversarial posture naming `>=1` product risk + `PRD_write_target` (or explicit evidence-backed none-found); `spec-prd` orchestrator retains final judgment.
