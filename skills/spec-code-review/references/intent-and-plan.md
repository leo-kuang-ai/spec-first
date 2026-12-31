# Intent And Plan Verification

### Stage 2: Establish Intent

Derive a concise intent summary (evidence + uncertainty) from conversation, Stage 1 identity, PR/issues, or `git log --oneline <base>..<reviewed-head>` (resolved OIDs); ambiguity narrows claims without blocking. Keep `session-settled:` (`user-directed`/`user-approved`) and rejected alternatives owner-private (omit from reviewer/peer prompts while retaining rules, requirements, and auth limits).

### Stage 2b: Applicable Plan & Completeness

**Task mode takes precedence:** follow `references/scope-task.md` (`completeness_scope: selected-task`, Task Card `source_unit`/`requirement_refs`/named live sections, or `plan_context_mode: diff-only`).

Other scopes pick first reliable source (remote reads at frozen head; missing explicit `plan:` logs a gap without guessing): (1) explicit `plan:` -> `explicit`; (2) single PR link to `docs/plans/*.{md,html}` -> `explicit` (multiple -> clear match `inferred` or skip); (3) unique specific branch-keyword match in `docs/plans/` -> `inferred` (skip generic/ambiguous).

For `spec-unified-plan/v1`, check readiness first: `implementation-ready` enables full check; `requirements-only` informs intent only (skip units); missing/progress-like (`active`/`in_progress`/`completed`/`done`) is a contract gap. Extract ordered R-IDs (`Product Contract`, `### Requirements`, legacy `## Requirements`/`## Requirements Trace`) and eligible `## Implementation Units` (`### U1.`/`### Unit 1:`/bullets/HTML IDs); verify units and R/F/AE/KTD links against reviewed source/intent, logging exclusions/gaps. Reverse-check new observable rules against reliable requirements: unrequested rules -> P3 human advisory (excl. structural refactors and contracted rules). Route via `references/finish-review.md` before validation.

### Stage 2b.1 & 2c: Product Rules, Behavior Review & Orientation

For non-trivial behavior-bearing reviews, build a short rule slice before dispatch/inline: prefer explicit/PR-linked plan (`Product Contract`, `Key Decisions`, `Scope Boundaries`, permission/state/exception rules, acceptance; task mode uses cited Task Card refs + plan-wide constraints), falling back to PR requirements or contracts/source/tests — never infer rules from changed code alone (note why mechanical diffs need no slice). Record repo-relative path, section title, reviewed identity, decision vs advisory status, and unread/conflicting sources (`pr-remote`/`branch-remote` reads `git show <head>:<path>` only). Pass only disambiguating excerpts (learnings/glossaries are advisory; missing material rules cap claims).

Trace outputs, effects, failure states, and NFR risks to direct/indirect consumers on a boundary and valid neighbor (local `worktree` + ready `setup-facts` may use `code-graph`/`project-graph` leads per `references/select-and-route.md`, confirmed in source; remote/index skip local graphs); challenge high-risk or `high_fanin_files` diffs with a discriminating counterexample (ordering, cancellation, repeated effects, interrupted recovery) under `references/diff-scope.md`.

**Stage 2c:** Resolve stack/conventions from reviewed manifests/layout/instructions (index blobs for staged, frozen refs/diff for remote), record identity/dirty state, and share at Stage 4 requiring fresh reads (exempt `project-standards` and `learnings-researcher`); disclose unavailable sources.
