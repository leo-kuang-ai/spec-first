# Workspace Setup

Resolve all `references/...` paths from the `spec-work` skill root.

## Owned

Bounded plan reading, repository and dirty-work boundaries, task derivation, engine choice, and authorized worker packets.

## Not Owned

Changing source-plan scope, granting authority, or replacing another phase owner's verification and lifecycle rules.

## Trigger

Read in full at Phase 1 before task derivation or any write/test/dispatch/commit.

## Fallback

Unresolved repository, source ownership, dirty overlap, or authority blocks the dependent action; unavailable required owners preserve state and return blocked.

1. **Read Plan and Clarify** _(skip if arriving from Phase 0 with a bare prompt)_

   Read `references/work-intake.md` before reading implementation units. It owns bounded plan reading and clarification; validated task packs still use `references/work-intake-and-task-pack.md`. Do not edit the plan body during execution. Progress lives in verified task evidence and Git; only the shipping owner may close lifecycle after required gates.

2. **Establish Execution Boundary And Strategy**

   Read `references/execution-strategy.md` before the first write, behavior-bearing test, review fix, commit, or landing action. It is the owner for branch/worktree, task tracking, worker dispatch, parallel safety, integration, commit, and landing details.

   Apply the repository, source, scope and authorization rules in `references/execution-strategy.md` before mutation. Stop on dirty overlap without a bounded preservation strategy. Workers never commit. Local work grants neither `commit_authorization` nor `landing_authorization`.

   **STOP — before the first behavior-bearing mutation, read `references/feedback-and-tests.md`.** It owns smallest feedback loop, vertical slicing, proof/characterization, test discovery, system-wide checks, and not-run replacement evidence. For a trivial non-behavioral edit, use the narrow obvious check and do not load or restate the full reference.

   **STOP — before adding or materially changing a durable surface, read `references/implementation-quality.md`.** Durable surfaces include dependencies, files, abstractions, helpers/wrappers/adapters, public/schema/runtime/provider/source-of-truth boundaries, workflow handoffs, generators, skills/agents, and artifact contracts. Recheck current source with `reuse / extend / compose / new`; if the active plan/task did not authorize the needed architecture decision, stop back instead of designing it during implementation. Ordinary bounded edits to an already-owned surface do not emit an architecture matrix or decision note.

   Apply the reference and record one run-local boundary: `target_repo`, current `HEAD`/branch, pre-existing dirty paths and overlap, canonical source owner, allowed/changed paths, scope-changing discoveries, worker dispatch authorization/capability/isolation, and separate mutation/commit/landing authorization. Branch or worktree mutation requires explicit authority; never pull/switch/create/rename merely because a plan exists. Default-branch commit still requires explicit confirmation.

   Admit discovered files only with direct evidence for existing scope. Return expanded scope to `spec-plan` or task regeneration.

3. **Create Task List** _(skip if Phase 0 already built one, or if Phase 0 routed as Trivial)_

   - Validated task packs use only pinned `Task Pack Contract.tasks` and `execution_waves`; preserve `task_id`, dependencies, source refs, declared files, `stop_if`, and review intent.
   - Direct plans use implementation units/U-IDs, dependencies, files, scenarios, verification, execution notes, and patterns; do not invent code-level micro-steps or a parallel private plan.
   - Use the current host tracker when available; otherwise keep a run-local list. Track blockers and evidence, not commit existence.

4. **Choose Execution Engine, then Strategy**

   Read [Execution engines](execution-engines.md) only when plan shape or explicit direction makes a non-default engine relevant. Inline is the portable default. A non-default engine needs explicit authorization and current-session semantic capability, preserves task-pack checkpoints/structured returns, and never changes tail ownership.
   Use `references/execution-strategy.md` for dispatch facts, packets and serialization. Without authorization skip discovery (`capability_probe: not_applicable`, capability unknown). Serialize dependent or contended work and unknown parallelism. Stop parallelizing on broad unplanned edits, repeated conflicts or scope failures.

   Verify actual changes against the packet, detect collisions, integrate in dependency order and rerun authoritative checks. Update task state with evidence, dispatch outcome and isolation limits.
