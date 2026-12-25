# Publish Approved Candidates

Publishes approved candidates into `docs/solutions/` (and `CONCEPTS.md`) only after `references/assembly.md` (and any `references/enhancement.md` checks) and the semantic promotion decision succeed.

### Phase 2.47: Promotion Decision & Per-Target Atomic Publication

The orchestrator—not scripts—decides `promote` vs. `skip`. Choose `promote` ONLY when the problem is demonstrably resolved (transcript claims like "fixed" or "tests passed" are not outcome evidence), cited evidence supports the claims, contradictions with current source are resolved in favor of source, and `invalidation_condition` names a concrete re-check trigger. A separate reviewer helps on high-risk material when dispatch is authorized, but is not required for ordinary low-risk promotion; always record whether semantic validation was independent or inline.

- **On `skip`:** leave all final durable paths untouched, best-effort remove private candidates, and emit `Documentation skipped` with the failed condition.
- **On `promote`:** recompute existence/SHA-256 of every final target—if any drifted, stop and rebuild/review against the new source (never overwrite). Stage and validate every same-directory temp file before the first rename. Publish approved `CONCEPTS.md` first and the primary learning last. Per-target rename is atomic, not a multi-target transaction: if a later rename fails after an earlier publish, report exact partial publication as incomplete and do NOT emit `Documentation complete` or attempt unverified overwrites. Scratch artifacts are never returned as durable deliverables.

Invalidation condition carries over from `invalidation_condition`; no separate `retire_when` is defined. For dependencies on external bugs, tool/platform versions, or behavioral assumptions, specify observable changes and read-only verification methods (e.g., upstream issue conclusion or released-version notes; closing an issue alone does not prove release or local adoption). Keep repository-mutating follow-ups (deleting workarounds, upgrading deps, rerunning tests) in the body. Do not present conditional checks as automatic authorization changes. Always record a local verifiable invalidation trigger even without external dependencies; never relax local mandatory fields because an upstream field is optional.
