# Execution Protocols, Decision Card, Stop Points, And Failure-Mode Blacklist

Loaded from `skills/spec-prd/SKILL.md` for run-local presentation, Decision Card fields, stop-point rules, failure recovery, and Phase 4 closeout.

## 1. Run-Local Presentation & Task-List Discipline

After Phase 0 routes into PRD work, open with a short broadcast naming run goal, input posture, artifact posture, and hard boundaries: no code/plans, source-first edits only, zero hand edits to generated host runtime mirrors across supported hosts (`.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`, `.dsh/`). Route-out/bypass/source-proven branches may use a one-line reason.

Before any durable Phase 1+ action, list pending work (host tracker or numbered list): load-bearing OQs to grill, PRD sections to draft, finalize gaps, owner questions (`in_progress` -> `completed`). Emit the compact Decision Card (`write_mode`, `highest_risk_gap`, `next_action`, `why planning will not invent WHAT`) before the first durable write. Label evidence conservatively (`confirmed-source`, `user-stated`, `source-candidate`, `external-research`, `assumption`, degraded, checker-owned) — never call unconfirmed claims "confirmed" or "ready". For `checkpoint-prd`, declare `can_enter_spec_plan: no`, `next_owner_question`, and `readiness_outcome=revise-prd|ask-owner` (never recommend planning).

## 2. Run-Local Decision Card Fields (Scratch Only)

```text
intent: create | refine | validate
input_posture: resume-prd | reference-claims | wrong-stage | pure-text | no-input
output_shape: bypass | compact-prd | normal-prd | topology-heavy-prd
primary_topology: add | extend | replace | remove | migrate | split | merge | policy-change | workflow-change | contract-change | none | unknown
surface_lens / clarification_view: Generic | App | H5/PC | Admin | Backend/Java | CLI/DevTool | Mixed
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
highest_risk_gap / next_owner_question
question_delivery: blocking-tool | chat-fallback | true-headless-unavailable | not-needed
clarification_evidence: asked-owner | source-proven-no-ask | headless-degraded-logged | skipped
readiness_outcome: ready-for-planning | revise-prd | ask-owner | doc-review | route-out | not-run
```

- `clarification_view` and `clarification_profile` are orthogonal LLM-owned hints (0-1/competitive/commercialization route to `spec-brainstorm`/`spec-ideate`).
- `write_mode=final-prd` only after every load-bearing branch hits a Canonical stop point; `ask-owner-first` means keep grilling; `checkpoint-prd` = no owner signal (`pre_prd_clarification_status=checkpoint-blocked`, distinct from `blocker-cluster`) or large-input/headless recovery. `asked-owner` requires a real owner reply; `source-proven-no-ask` requires source refs; `headless-degraded-logged` requires listed downgraded questions; `skipped` is a violation.

## 3. Stop-Point Mapping & Failure-Mode Blacklist

- **Scope relevance:** Exclude out-of-scope issues that do not affect authorized behavior, acceptance, permissions, security, or necessary dependencies; never drop real load-bearing gaps for low priority, deferred release, or unmapped write targets.
- **Stop mapping:** leaf -> `closed`; source -> `source-resolved`; owner cap -> `owner-capped`; how-pushdown -> `route-out`. Not stop reasons: "enough to draft", "one question asked", "long sequence", "later release", "not yet bindable".

| Blacklisted shortcut | Trigger | Required recovery |
| --- | --- | --- |
| Direct write after read | Writing PRD without Decision Card, profile analysis, or grill/source trace. | Return to Phase 1; run profile analysis, rank gap, choose `write_mode`. |
| Checkpoint as escape | Generic scoping questions followed by parking unasked load-bearing OQs while claiming `asked-owner`. | Grill highest-risk gap one at a time; checkpoint only on true headless/no-reply or large-input recovery. |
| Fake headless | `true-headless-unavailable` when chat can wait. | Use blocking tool or `chat-fallback` and wait. |
| Owner answer laundering | Softening/reversing an owner's blocking instruction into an accepted skip. | Preserve original blocking intent; write non-ready checkpoint asking owner to supply input or explicitly relax. |
| Design evidence laundering | Marking unread/degraded/conflicting UI design as confirmed scope. | Record `design_source_inventory`, `design_sources_unread`, reason, readiness consequence, and owner-acceptance need. |
| Checker/finalize evasion | Claiming `ready-for-planning` without a current finalize receipt. | Run `scripts/finalize-prd-artifact.js` from the loaded `SKILL_DIR`; if unrunnable, downgrade to `revise-prd`/`ask-owner`. |
| Runtime mirror patch | Editing a generated host mirror instead of `skills/spec-prd/**`. | Fix canonical source in `skills/spec-prd/**` and project via `spec-first init`. |

## 4. Phase 4 Closeout & `spec-doc-review` Triggers

- **Trigger `spec-doc-review`** when: (a) fewer owner interactions than load-bearing OQs identified; (b) `design_sources_unread` is non-empty without explicit owner acceptance; or (c) Owner Decision Trace rows do not individually bind to each `owner-*` OQ.
- **Input refs (`source_inputs:`):** Persist every locatable original input/design file in frontmatter `source_inputs:` so `--inputs-from-frontmatter` and the Claude Stop hook scan inputs; else record `input_refs_unavailable` and degrade.
- **Closeout summary:** Lead with whether planning can start, which user behavior is undecided, and who decides (name each affected requirement/missing AE; category count != item count). Then report included sections, R/AE/NFR/assumption/OQ counts, priority split, suggestion count, trace gaps, whether planning would invent WHAT, and triggered P1 readiness residue (`Requirements Quality Rubric`, Coverage Pack weak rows, Interaction Analysis, Regression Guard, Supporting Evidence Refs, Handoff Context Slice, Living Lifecycle, rollout/backout, `downstream_sync_impact`/`downstream_sync_unknown` — LLM-owned, not checker proof).
