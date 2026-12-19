# Intent and plan verification

### Stage 2. Establish intent

Derive a concise intent summary (evidence + uncertainty) from the conversation, Stage 1 identity, PR/issues, or `git log --oneline <base>..<reviewed-head>` (resolved OIDs) and pass to reviewers; ambiguous intent narrows claims without blocking. Keep `session-settled:` (`user-directed`/`user-approved`) and rejected alternatives owner-private — omit from reviewer/peer prompts while retaining project rules, requirements, and authorization limits.

### Stage 2b. Resolve the applicable plan

**Task mode takes precedence:** follow Task-Scoped Live Plan Context in `references/scope-task.md` (`completeness_scope: selected-task`, using only the Task Card's `source_unit`, `requirement_refs`, named live sections, attributed delta, and `plan_context_mode: diff-only`).

For other scopes, pick the first reliable source (resolve remote paths at frozen head; if an explicit `plan:` is missing, record a gap and never silently substitute a guess):
1. Caller-provided `plan:` → `plan_source: explicit`.
2. Single PR body link to `docs/plans/*.{md,html}` → `explicit` (with multiple links, use one clearly relevant match as `inferred` or skip).
3. Unique, specific branch-keyword match in `docs/plans/` → `inferred` (skip generic/ambiguous matches and omit plan-coverage claims).

#### Plan Requirements Completeness

For `artifact_contract: spec-unified-plan/v1`, check readiness first: `implementation-ready` enables full checking; `requirements-only` informs intent only (skip unit completeness); missing or progress-like readiness (`active`/`in_progress`/`completed`/`done`) is a contract gap. Legacy plans keep existing checks.

Extract ordered R-IDs from `Product Contract`, `### Requirements`, or legacy `## Requirements`/`## Requirements Trace`; for eligible plans also read `## Implementation Units` (`### U1.`, `### Unit 1:`, bullets/checkboxes, or matching HTML headings/IDs). Verify units and R/F/AE/KTD links against reviewed source and intent, recording intentional exclusions and gaps. Reverse-check new observable rules against reliable requirements: unrequested rules (e.g. silently dropping duplicates) become P3 human advisory (exclude structural refactors and contracted rules). Route via `references/finish-review.md` before validation.

### Stage 2b.1: Applicable product-rule context

For every non-trivial behavior-bearing review, build a short rule slice before dispatch or inline fallback: prefer explicit `plan:`/PR-linked plan (Product Contract, Key Decisions, Scope Boundaries, permission/state/exception rules, acceptance; task mode uses only cited Task Card refs + plan-wide constraints), falling back to PR-linked requirements or contracts/source/tests — never infer rules from changed code alone. For mechanical behavior-preserving diffs, note why no slice is needed.

Record repo-relative path, section title, reviewed identity, decision vs advisory status, and unread/contradictory sources. In `pr-remote`/`branch-remote` scope read only the reviewed head (`git show <head>:<path>`), never local plans. Pass only disambiguating excerpts to behavior-dependent reviewers (or apply inline without claiming independence); learnings/glossaries are hints only, and unavailable material rules cap compliance claims.

### Behavior review in both paths

From applicable rules identify what may change vs hold; trace outputs, effects, failure states, and triggered NFR risks to direct and indirect consumers on a concrete boundary and neighboring valid input (local `worktree` reviews with ready `setup-facts` may use `code-graph`/`project-graph` leads per `references/select-and-route.md`, confirming in reviewed source; remote/index skip local graphs). Challenge high-risk or `high_fanin_files` diffs with a discriminating counterexample (ordering, cancellation, repeated effects, interrupted recovery); apply `references/diff-scope.md` boundaries.

### Stage 2c: Resolve current-tree orientation

Resolve stack and conventions from reviewed manifests/layout/instructions (index blobs for staged, frozen refs/diff for remote), record local identity and dirty state, and share at Stage 4 requiring fresh reads (exempt `project-standards` and `learnings-researcher`). Disclose unavailable sources and narrow claims accordingly.
