---
name: spec-compound-refresh
description: "Audit and refresh documented learnings and pattern docs in docs/solutions/ against the current codebase. Keeps institutional knowledge accurate, consolidates overlaps, and updates CONCEPTS.md. Not for capturing new single learnings (spec-compound)."
argument-hint: "[optional: scope hint — directory, filename, module, or keyword] [mode:non-interactive]"
---

# Refresh Compounded Learnings

**Arguments:** `[optional: scope hint — directory, filename, module, or keyword] [mode:non-interactive]`

Maintain accuracy and coherence across `docs/solutions/` and `CONCEPTS.md`. Learning docs are the primary evidence and pattern docs derive from them.

## Authority & Safety Invariants

- **Outcome taxonomy:** Assign `Keep/Update/Consolidate/Replace/Delete/Stale` strictly from verified evidence; descriptive drift differs from product implementation regressions.
- **Evidence limits:** Deletion requires the complete evidence gate (implementation gone or superseded, active problem domain resolved or subsumed, and inbound links absent or unambiguously decorative). Delete, don't archive — Git history preserves deleted files when recoverable.
- **Explicit split gates (`commit.md`):** Record `mutation_authorization: authorized | missing`, `worker_dispatch_authorization: authorized | missing`, `commit_authorization: authorized | missing`, and `landing_authorization: authorized | missing`. Never treat invocation alone as permission to dispatch, commit, branch, or push.
- **Candidate vs Applied:** A candidate is never an Applied result until private validation, target digest checks, durable writes, and link verification succeed.

## Workflow & Phase References

Load only the references needed for the current run (`on_demand` by phase):

1. **Mode & authority (`references/modes.md`):** Resolve interactive vs `mode:non-interactive` (or deprecated `mode:headless`), `mutation_authorization`, optional worth audit (`references/worth-audit.md`), or standalone `CONCEPTS.md` bootstrap.
2. **Scope discovery (`references/scope.md`):** Narrow `docs/solutions/` targets via scope hint, stale flags, and catalog `README.md` pointers (without classifying `README.md` as a learning).
3. **Investigate (`references/investigate.md`):** Verify code claims against recorded commit/file SHA-256 digests, audit `invalidation_condition`, compare overlapping clusters, and capture vocabulary signals. Dispatched workers require explicit `worker_dispatch_authorization`.
4. **Classify & prepare (`references/classify.md`, `references/per-action-flows.md`):** Classify each artifact (`Keep/Update/Consolidate/Replace/Delete/Stale`), reconcile `CONCEPTS.md` (`references/concepts-vocabulary.md`, `references/vocabulary-refresh.md`), and assemble validated private candidates.
5. **Validate, publish & report (`references/publication.md`, `references/discoverability.md`, `references/report.md`, `references/commit.md`):** Run frontmatter/claims checks, execute atomic verified writes, run root instruction discoverability check, emit the full report, and only commit if `commit_authorization: authorized`.
