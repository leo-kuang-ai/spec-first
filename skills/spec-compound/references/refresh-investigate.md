# Phase 1, 1.5, and 1.75: Investigation & Document-Set Analysis

Investigate claims against current code evidence before classifying. Do not edit tracked files or `CONCEPTS.md` during investigation.

## Worker Dispatch Gate

Record before dispatching or falling back:
```yaml
worker_dispatch_authorization: authorized | missing
capability_probe: not_applicable | attempted | unavailable
worker_dispatch_capability: available | missing | unknown
worker_context_isolation: isolated | inherited | unknown
worker_model_override: supported | unsupported | unknown
worker_bounded_parallelism: supported | unsupported | unknown
worker_dispatch_outcome: dispatched | dispatch_authorization_missing | subagent_capability_missing | worker_capability_unproven | inline_fallback
```
`workflow invocation does not authorize dispatch`. Require explicit user/upstream request for subagents or parallelism. Without it, record `capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, and `dispatch_authorization_missing`, investigating inline/serially without claiming independent coverage. With authorization, inspect live schemas (`provider_untrusted`): confirmed absence is `subagent_capability_missing`; unclear schema is `worker_capability_unproven`. Pre-launch argument rejections retry once without narrowing scope; capacity limits queue then fall back boundedly inline; never retry before collecting launched jobs.
- **Spawning authorized workers:** Omit the `mode` parameter so user permissions apply, instruct bounded host file-search/read tools (plus optional `(auto memory [claude])` drift scan when injected in system context — supplementary only), named-guidance quote checks without edits, and recovery quotes if worth audit is selected.
- **Investigation workers (parallel across independent docs):** Read-only; verify `file:line`, `invalidation_condition`, named-guidance conflicts, and domain terms. **Replacement workers (sequential, one at a time):** Return private draft text/scratch only; orchestrator owns publication.

## Per-Learning, Pattern & Document-Set Analysis (Phases 1, 1.5, 1.75)

1. **Anchor source identity:** Record full commit ID (or uncommitted file SHA-256 digests) before checking code claims.
2. **Audit dimensions & `invalidation_condition`:** Check referenced paths/symbols, recommended fix, snippets, cross-links, `CONCEPTS.md` drift, overlaps, and `stale_*` history. Unreachable external `invalidation_condition` stays `unverified` (never treat as expired); met conditions reclassify (`Update`/`Replace`/`Keep` + removal note without deleting active workarounds). Code contradicting a still-valid rule is a potential implementation regression (`Keep` rule + report code path).
3. **Pattern docs & Phase 1.75 clusters:** Verify `docs/solutions/patterns/` still match underlying learnings; flag >= 3-dimension overlap or newer canonical supersession (`Consolidate`), preserve genuinely distinct retrieval units, and resolve cross-doc contradictions first.
