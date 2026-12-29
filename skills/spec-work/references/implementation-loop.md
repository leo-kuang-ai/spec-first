# Implementation Loop

Read before the first write (including trivial edits). Missing scope/evidence keeps completion open; missing dispatch runs inline.

## 1. Per-Unit / Wave Loop

Execute one dependency-ready unit/task (or authorized disjoint wave) at a time:
1. **Pre-check:** Reverify task-pack/source-plan pins and `stop_if`; halt task + dependents on drift or stop condition.
2. **Ground state:** Record pre-task dirty/untracked/file facts, read unit packet + live source, check if work already exists. Out-of-repo deliverables (console, DNS, CMS, live rows) have no git signal — decide from observed deliverable state (complete if satisfied; execute only if unsatisfied and safe/authorized; else ask/block).
3. **Feedback & quality gates:** Apply `references/feedback-and-tests.md` before behavior edits; apply `references/implementation-quality.md` before durable-surface edits (`reuse / extend / compose / new`; stop back on unapproved architecture/scope).
4. **Implement & test:** Edit canonical source for this slice only, follow existing patterns/naming/standards, update owning/new tests, rerun focused loop + applicable integration checks (callbacks/middleware/error paths need real integration tests, not mocks alone).
   - **Two-strike reset:** If the same check fails twice after consecutive patches, stop patching, inspect shared assumptions against source, fix in-scope errors with evidence, and block only for approved-decision changes, missing permissions, or user-only info.
5. **Audit & task-pack gate:** Compare actual git/fs diffs with scope; log behavior/test/RED-or-characterization/command/result/exception evidence (never reconstruct unreported worker RED from diffs). For task packs, compute attributed task delta facts and close `review_gate: required` via `spec-code-review mode:agent` before dependent waves (<=1 follow-up round; round-2 blockers stop; non-blocking P2/P3 stays residual).
6. **Close unit:** Mark done only after scope, evidence, required review, and blockers close. Record commit candidate; commit only if `commit_authorization: authorized` (`references/execution-strategy.md` § 4; workers never commit).

*Execution notes are intent, not enums:* proof-first requires observed RED pre-edit; characterization records behavior without endorsing it; trivial/config/generated/manual-only edits use explicit replacement checks. Never pad ceremony tests, over-implement, or claim unrun checks.

## 2. Phase-Boundary Simplify & UI Guidance

- **Simplify:** At cluster/wave boundaries (and before Phase 3 for `>=30` substantive human-authored code lines, excluding generated/mechanical/config/fixture volume), classify per `references/implementation-quality.md` (`remove-now`, `minimality-debt`, `protected`, `architecture-mismatch`) and preserve proof tests (`proof-test:<path>`, unit/task, seams, command/log refs, byte identity). Run `spec-code-review mode:simplify` if available (else inline) passing settled decisions as structure constraints only; rerun original symptom, proof tests, and affected checks after edits. For shared-root-cause fixes, record per-instance evidence/owner/test and carry completed Debug fixes/open decisions to final verification.
- **Figma Sync:** Pass exact Figma node, frame widths/states, source paths, and fresh private `spec-test-browser` screenshots (with freshness + comparison-only or bounded local-mutation auth) to `references/agents/figma-design-sync.md` (subagent only if authorized, else inline + disclose). Caller decides defect vs intentional token/layout; recapture fresh browser evidence after authorized edits.
- **Non-Figma UI:** Keep design-system tokens, real controls/states, responsive layout, no overflow/overlap. Inspect desktop + mobile if browser tooling exists, else code-level layout review + disclose unavailability.
- **Traceability:** Never invent replacement tasks for expanded scope (return to `spec-plan` / `mode:tasks`). Cite plan-supplied U-IDs and R/A/F/AE IDs in blockers, deferred notes, task summaries, and final verification only; never invent missing IDs.
