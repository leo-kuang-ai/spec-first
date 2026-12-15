# Intent and plan verification

### Stage 2. Establish intent

Use the conversation, reviewed changes and Stage 1 identity. For a PR use its title, body, linked issues and relevant commits. For branches and ordinary local review inspect `git log --oneline <base>..<reviewed-head>` using resolved commit IDs when available. Record a short intent summary, evidence and uncertainty. Pass it to reviewers. An ambiguous intent narrows claims and does not block review.

Keep `session-settled:` decisions, their class (`user-directed` or `user-approved`) and rejected alternative in owner context for triage. Omit those annotations from reviewer and peer prompts. Retain applicable project instructions, product requirements and authorization limits.

### Stage 2b. Resolve the applicable plan

**Task mode takes precedence.** Follow Task-Scoped Live Plan Context in `references/scope-task.md`. Set `completeness_scope: selected-task`. Use the Task Card’s `source_unit`, `requirement_refs`, named live sections and attributed delta only. Respect `plan_context_mode: diff-only`. The final full review owns unrelated units and whole-plan completeness.

For other scopes use the first reliable source below. Resolve remote paths at the frozen head. Verify existence and relevance before use. If an explicit plan is unavailable record the gap and never silently substitute a guess.

1. A caller-provided `plan:` is `plan_source: explicit`.
2. A single PR body link to `docs/plans/*.{md,html}` is explicit. With several links use a clearly relevant current match as `inferred`, or skip ambiguous context.
3. A unique, specific branch-keyword match in `docs/plans/` is inferred. Skip generic, ambiguous or missing matches. Continue diff review without asserting plan coverage when none is reliable.

#### Plan Requirements Completeness

For `artifact_contract: spec-unified-plan/v1` check readiness first. `artifact_readiness: requirements-only` informs product intent only. Note implementation against a non-ready artifact and skip unit completeness. `implementation-ready` permits full checking. Missing or invalid readiness, including progress labels such as `active`, `in_progress`, `completed` or `done`, is a contract gap. Legacy plans retain their existing completeness checks.

Extract R-IDs from `Product Contract` then `### Requirements`, then legacy `## Requirements` or `## Requirements Trace` in that order. For eligible plans also read `## Implementation Units` including `### U1.`, `### Unit 1:` and legacy bullets or checkboxes. In HTML match the same visible headings, anchors and IDs. Verify claimed units exist and cite relevant R/F/AE/KTD IDs. Allow many-to-many mapping. Compare the selected scope with the reviewed source and claimed PR/branch intent, recording intentional exclusions and unsupported gaps.

Reverse-check new observable user or caller rules against reliable requirements. An unrequested rule such as silently discarding duplicate requests needs a P3 human advisory decision. Exclude structural refactors and rules already covered by the contract. Without a reliable plan avoid inventing omissions. Use `references/finish-review.md` for routing before validation.

### Stage 2b.1: Applicable product-rule context

For every non-trivial behavior-bearing review, build a bounded rule slice before dispatch or the inline fallback. Prefer explicit `plan:`/PR-linked plan and its Product Contract Requirements, Key Decisions, Scope Boundaries, permission/state/exception rules, and cited requirement/acceptance sections; for task mode use only the selected Task Card's cited source refs plus applicable plan-wide constraints. If no reliable plan is available, use PR-linked requirements or directly relevant current contracts, source and tests as evidence of existing behavior. Do not infer the intended product rule from current code alone. For a mechanical, behavior-preserving diff, record why no product-rule slice is needed.

Record exact repo-relative path and section title for each applicable rule, the reviewed source identity, whether it is an explicit product decision or advisory context, and any unread or contradictory source. In `pr-remote`/`branch-remote` scope read only the reviewed head (for example `git show <head>:<path>`); a local-only plan cannot be used as a rule for a remote head. Keep the source slice short: send references and only the rule text needed to disambiguate behavior, not the entire plan. If a potentially material rule is unavailable, record the coverage limitation and avoid a full product-compliance claim. A historical learning or glossary term is a discovery hint, not a new product decision.

Pass this slice to correctness, testing, security, API-contract and any other selected reviewer whose concern depends on product behavior. In the inline fallback, apply the same bounded rule check yourself; do not claim independent coverage. This slice does not expand task-mode completeness beyond the selected task.

### Behavior review in both paths

From the applicable rules identify what may change and what must hold. Trace changed outputs, effects and failure states to a real consumer, including indirect readers. Compare base and target on a concrete boundary and a neighboring valid input. Record gaps when intent, inputs or results are unavailable. For high-risk changes challenge even a clean result with a discriminating counterexample, including ordering, cancellation, repeated effects or interrupted recovery as relevant. Use `references/diff-scope.md` for execution boundaries.

### Stage 2c: Resolve current-tree orientation

Resolve stack and conventions per run from the reviewed manifests, layout and instructions. Record local identity and dirty state. Use index blobs for staged review and frozen remote refs/diff for remote review.

Share this brief orientation and refs at Stage 4. Require fresh reads. Exempt `project-standards` (read mapped instructions) and `learnings-researcher` (rediscover `docs/solutions/`). Disclose unavailable sources and limit claims accordingly.
