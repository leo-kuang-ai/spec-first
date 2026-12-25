# Large-Input Checkpoint

Trigger-only reference for oversized, multi-source (PDF/screenshots/meeting/chat/PRD/design/source), long-chain, or `resume-prd` runs where whole-document judgment or context retention is unreliable. Skip for ordinary compact PRDs (which still wait until closure before writing). Creates no transcript, progress schema, vector reducer, or persistent Map/Reduce artifact.

## Flow & External Interface

`Large input -> Map/Shuffle/Reduce (domain-language-and-decision-ledger.md) -> Product Expert Lens risk ordering -> PRD checkpoint write-in -> owner/source closure -> readiness`.

Run-local reduced candidate interface (do not expose Map/Shuffle/Reduce internals as downstream contracts):
`reduced_candidate: { source_ref, evidence_tag, confirmation_posture, claim, load_bearing_gap, owner_question_candidate, affected_write_targets, conflicts, assumptions }`.
Internal scratch maps chunk atoms with `source_ref`, shuffles semantically by actor/flow/feature/data/state/permission/exception/section/contradiction, and reduces duplicates while preserving conflicting refs, assumptions, blocker clusters, and owner questions. Product Expert Lens ranks reduced candidates by `downstream_confirmation_risk` and proposes semantic splits (owner confirmation required before child PRDs).

## Checkpoint Write-In & Resume Discipline

Use existing PRD sections as the checkpoint (progress derives from sections, never a separate file):
- Closed candidates -> formal sections (`Requirements`, `Acceptance Examples`, `Scope Boundaries`, `Interaction Requirements`, `Feature Slices`)
- Unconfirmed reduced candidates -> `Evidence And Assumptions` (with evidence tag, confirmation posture, `source_ref`)
- Owner decisions -> `Decision Notes` / target section; open questions -> `Outstanding Questions`; planning advisory claims -> `Planning Recheck`

Always set `write_mode: checkpoint-prd`, `can_enter_spec_plan: no`, and `next_owner_question` in `Readiness Self-Check`/closeout — never label a checkpoint `ready-for-planning`.

**On resume:** (1) Re-read PRD formal sections, `Evidence And Assumptions`, `Outstanding Questions`, `Planning Recheck`, and `source_ref` anchors; (2) prefer targeted `source_ref` recovery over full re-reading; (3) if a `source_ref` is stale/missing/contradicted, run a degraded re-reduce of that chunk and log the reason (never claim stale refs prove claims); (4) re-enter Product Expert Lens for remaining closure. Putting advisory items into `Planning Recheck` satisfies producer handoff only — record an out-of-scope cross-workflow gap if downstream planning does not re-confirm them.
