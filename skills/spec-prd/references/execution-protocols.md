# Execution Protocols, Decision Card, Stop Points, And Failure-Mode Blacklist

Load this reference from `skills/spec-prd/SKILL.md` when you need the full run-local presentation protocol, Decision Card field definitions, stop-point anti-patterns, failure-mode recovery table, or Phase 4 closeout details.

## User-Visible Execution UX Protocol

This protocol is run-local presentation discipline for `spec-prd`; it reuses the Decision Card, task-list-first discipline, `write_mode`, `question_delivery`, `clarification_evidence`, `readiness_outcome`, finalize, and checker fields already defined in `SKILL.md`. It is not a progress ledger, run artifact, transcript schema, phase-status enum, central state machine, public workflow entrypoint, second PRD artifact topology, or permission to edit generated runtime mirrors.

After Phase 0 routes into PRD authoring/refinement/validation, begin with a short broadcast that names: the run goal, input posture, expected PRD artifact posture, and hard boundaries. Hard boundaries include no implementation work, no implementation plan, source-first edits only, and no hand edits to `.claude/`, `.codex/`, or `.agents/skills/` generated mirrors. Lightweight route-out, bypass, and source-proven branches may use a single concise reason instead of full ceremony.

**Task-list-first discipline.** Before any durable action in Phase 1+, enumerate the run's pending work as a task list (host task tracker when available, else a numbered list in the conversation): each load-bearing OQ to grill, each PRD section to draft, each finalize gap to close, and each owner question to ask. Mark items `in_progress` when started and `completed` when closed. This externalizes session-local semantic state (which the deterministic checker cannot see) so that cross-Stop-hook re-scans, context compression, or owner handoffs do not silently drop or skip work. Keep status updates short and evidence-aware; do not dump a transcript-like log or imitate fake tool output. For lightweight bypass/route-out runs, a single one-line task is sufficient.

Before the first durable PRD Write, show the compact Decision Card in conversation: `write_mode`, `highest_risk_gap`, `next_action`, and `why planning will not invent WHAT`. For owner questions, state `question_delivery`; when the blocking question tool is unavailable but chat can wait, declare `question_delivery=chat-fallback`, ask one source-backed owner question, and wait. Do not call that path `question_delivery=true-headless-unavailable`.

Use evidence wording conservatively. Distinguish `confirmed-source`, `user-stated`, `source-candidate`, `external-research`, `assumption`, degraded facts, and checker-owned facts. Do not use "confirmed", "ready", or "the rule is settled" unless the source, owner, or checker provides specific evidence supporting the claim. `source-candidate`, `external-research`, `assumption`, and degraded facts must remain labeled and shall not be presented as established truth.

For `write_mode=checkpoint-prd`, present it as non-ready recovery: state `can_enter_spec_plan: no`, name `next_owner_question` or the next source question, keep `readiness_outcome=revise-prd` or `readiness_outcome=ask-owner`, and do not recommend planning. In Phase 4, close with a finalize/checker summary before any planning handoff: finding count, blocking `reason_codes`, receipt status, and `readiness_outcome`. Keep script-owned facts separate from the LLM-owned readiness judgment.

## Run-Local Decision Card Details

Maintain this compact scratch card while working. It is not a persistent artifact, schema, gate, or user-facing section unless copying part of it reduces planning invention:

```text
intent: create | refine | validate
input_posture: resume-prd | reference-claims | wrong-stage | pure-text | no-input
output_shape: bypass | compact-prd | normal-prd | topology-heavy-prd
primary_topology: add | extend | replace | remove | migrate | split | merge | policy-change | workflow-change | contract-change | none | unknown
surface_lens: App | H5/PC | Admin | Backend/Java | CLI/DevTool | Mixed | Generic
clarification_view: Generic | App | H5/PC | Admin | Backend/Java | CLI/DevTool | Mixed
clarification_profile: compact-brownfield-increment | ai-executable-product-clarification | frontend-ux-heavy | backend-contract-heavy | export-output-heavy
intake_mode: feature | bugfix | design-first | requirements-first | quick-compact
clarification_budget: compact | standard | deep
clarification_risk_tier: low | medium | high | regulated
review_gate_mode: self-check | doc-review | fresh-source-eval | owner-review
evidence_depth: none | user-stated | source-candidate | confirmed-source | mixed
quality_diagnosis: not-run | minor-gaps | material-gaps | blockers | ready
pre_prd_clarification_status: not-needed | source-resolved | asked-owner | blocker-cluster | checkpoint-blocked | route-out | not-run
owner_question_progress: not-needed | source-resolved | closed | narrowed | accepted-assumption | owner-capped | outstanding-question | blocker | route-out
write_mode: ask-owner-first | checkpoint-prd | final-prd | route-out | not-run
highest_risk_gap:
next_owner_question:
question_delivery: blocking-tool | chat-fallback | true-headless-unavailable | not-needed
clarification_evidence: asked-owner | source-proven-no-ask | headless-degraded-logged | skipped
readiness_outcome: ready-for-planning | revise-prd | ask-owner | doc-review | route-out | not-run
```

`clarification_view` (end-variant) and `clarification_profile` (clarity depth) are orthogonal, both LLM-owned and non-blocking: the profile is selected based on the dominant clarification dimension — for existing stock, adopt a small-step incremental approach `compact-brownfield-increment`; by default (clarified to AI-executable granularity), use `ai-executable-product-clarification`; frontend interaction, backend contract, and export output domains each use their respective `*-heavy` variants; no internal profiles are defined for competitive analysis, commercialization, or 0-1 direction, with these routed to `spec-brainstorm` / `spec-ideate`.

Use `write_mode=final-prd` only when every load-bearing branch has reached a legal stop point per `Canonical: Four Legal Stop Points`; `write_mode=ask-owner-first` means the next step is to keep grilling the owner on the highest-risk branch (it does NOT mean ask one question then stop drafting); `write_mode=checkpoint-prd` for the relentless fallback (owner gave no cap/continue signal) or true large-input/headless recovery checkpoints, which are not final PRDs; `write_mode=route-out` for wrong-stage or no durable PRD value; and `write_mode=not-run` before the decision has been made. The integration-level fallback is recorded on `pre_prd_clarification_status=checkpoint-blocked` (owner gave no signal), distinct from `blocker-cluster` (a real blocker exists). Use `question_delivery=blocking-tool` when the platform blocking question tool was used, `question_delivery=chat-fallback` when chat can wait for the user, `question_delivery=true-headless-unavailable` only when input cannot be awaited, and `question_delivery=not-needed` for source-proven runs. Use `clarification_evidence=asked-owner` only when an owner answer was received, `clarification_evidence=source-proven-no-ask` when source refs close the gap without a question, `clarification_evidence=headless-degraded-logged` for true headless downgrade with a listed question trail, and `clarification_evidence=skipped` for a violation.

## Stop-Point Field Mapping And Anti-Patterns

- **Scope relevance filter:** First determine whether the branch affects the currently authorized requirements in terms of behavior, acceptance, permissions, security, or necessary dependencies. Issues outside scope do not enter the inquiry loop (record scope basis). Never treat load-bearing gaps as out-of-scope merely because of low priority, pending publication, long duration, or lack of binding to a specific location.
- **Field mapping (Light contract):** leaf -> `owner_question_progress=closed`; source -> `source-resolved`; owner cap -> `owner-capped`; how-pushdown -> `route-out`.
- **Not stop reasons (order only):** enough to write a PRD section, one key question asked, the sequence getting long, not affecting the current release slice, a gap not yet bindable to `PRD_write_target`.
- **Checkpoint-as-escape anti-pattern:** Writing a checkpoint is not a substitute for grill: unasked load-bearing OQs are still open, `asked-owner` must mean the owner answered those OQs, and checkpoint is legal only for true no-reply/headless or large-input recovery. See `prd-readiness-lens.md` `Observed Failure Details`.
- **Direct-write-after-read anti-pattern:** Reading materials and immediately writing a PRD without a Decision Card, the selected profile's analysis result, and grill/source trace is a Phase 1 skip. Stop before the first durable Write and run Phase 1; `checkpoint-prd` is a recovery shape after analysis, not a bypass.

## Failure-Mode Blacklist

The shortcuts below are observed `spec-prd` failure modes. When one is hit, stop the current output path and run the recovery action; do not paper over an evidence gap with nicer PRD prose.

| Blacklisted shortcut | Observable trigger | Required recovery |
| --- | --- | --- |
| Direct write after read | Writing the PRD right after reading the materials, without a Decision Card, the default analysis map/ranking or the Contract Reset Lite Brief, or grill/source trace. | Return to Phase 1; first produce the selected profile's run-local analysis, the highest-risk gap, and the next owner/source action, then decide `write_mode`. |
| Checkpoint as escape | After asking only generic scoping questions, parking the unasked load-bearing OQs in a checkpoint or Outstanding Questions while claiming `clarification_evidence: asked-owner`. | Keep grilling the highest-risk owner/source gap one at a time; write a non-ready checkpoint only on true headless/no-reply or large-input recovery. |
| Fake headless | Declaring `question_delivery=true-headless-unavailable` even though chat can wait for the user. | Use the blocking question tool or `question_delivery=chat-fallback`; wait for one source-backed owner answer. |
| Owner answer laundering | The owner requires reading more design/source, but the output is rewritten as the owner accepting a skip. | Preserve the original intent as blocking residue; when it cannot be satisfied, write a non-ready checkpoint and ask the owner to supply the input or explicitly relax the decision. |
| Design evidence laundering | UI/design input is unread, degraded, or conflicting, yet marked as confirmed scope or source-resolved. | Read/record `design_source_inventory`; when unreadable, record `design_sources_unread`, the reason, the readiness consequence, and the owner-acceptance requirement. |
| Checker/finalize evasion | Claiming `ready-for-planning` without a current finalize/checker receipt, or treating a draft with valid persistent `final-prd` + `can_enter_spec_plan: yes` intent as completed closeout. | Run producer-local finalize/checker; if unable to run, do not claim ready—instead downgrade to `revise-prd` or `ask-owner` and report the reason. |
| Runtime mirror patch | Fixing PRD workflow behavior by editing a generated host runtime mirror. | Change the spec-first source repository at the canonical source-of-truth path `skills/spec-prd/**`; project the runtime via `spec-first init` when a refresh is needed. |

## Phase 4 Closeout And Doc-Review Triggers

- **When to hand off to `spec-doc-review`:** Trigger doc-review when: (a) the grill trace shows fewer owner interactions than load-bearing OQs identified in the Requirement Analysis Gate — a signal that some OQs were parked rather than grilled; (b) `design_sources_unread` is non-empty and there is no explicit owner acceptance of the degraded risk; or (c) Owner Decision Trace rows do not individually bind to each `owner-*` OQ. Doc-review does not replace grill — it catches shallow owner interactions, acceptance reversals, and load-bearing OQs quietly treated as planning-time items.
- **Input-side design-source accounting (`source_inputs:`):** Persist every locatable original input/source/design file in the PRD artifact frontmatter `source_inputs:` list before closeout so `--inputs-from-frontmatter` and the Claude Stop hook can pass `--inputs` into finalize/checker without depending on model memory. If original inputs exist but cannot be passed, record `input_refs_unavailable` in the readiness bridge and degrade rather than pretending input-side design sources were scanned.
- **Closeout summary structure:** Lead the PRD summary with whether planning can start, which user behavior is still undecided, and who must decide it. Identify each affected requirement or missing acceptance example; a count of blocker categories is not a count of items to fix. Then give included sections, requirement/AE/NFR/assumption/outstanding counts, priority distribution, optimization suggestion count, trace gaps, and whether planning would still have to invent WHAT.
- **P1 readiness residue:** For medium/high/regulated, UI-heavy, tool/export-heavy, workflow/contract, or mixed-surface outputs, include the triggered P1 readiness residue in closeout when it affects planning (Requirements Quality Rubric concerns, Coverage Pack weak rows, Interaction Analysis findings, Regression Guard, Supporting Evidence Refs, Handoff Context Slice, Living Lifecycle, rollout/backout, and `downstream_sync_impact` / `downstream_sync_unknown`). These are LLM-owned readiness/doc-review facts and must not be represented as checker-passed semantic proof.
