# Diff Scope Rules

These rules apply to every reviewer. They define what is "your code to review" versus pre-existing context.

## Scope Discovery

Use the caller’s frozen `BASE`, `FILES` and `DIFF`. Read any staged bundle before inspection. An empty, missing or incomplete bundle never permits choosing another base or switching to local changes. Report the missing scope or unread ranges. When `<task-scope>` is present, keep its exact/cumulative provenance, task-owned additions, exclusions and limitations. Never widen to the full checkout.

## Remote scope (`pr-remote` and `branch-remote`)

Use the immutable `<pr-head-ref>` or `<branch-head-ref>` with `git show <head>:<path>` for all inspection including callers, context and standards. Without a verified ref use only the supplied hunks and disclose incomplete coverage. Never use the unrelated local checkout.

## Compare behavior at the frozen target

For `target:index` use staged blobs (`git show :<path>`), including callers, plans, standards and tests. Treat `index_worktree_delta` as exclusions from staged evidence. Inspect both rename endpoints, including unchanged consumers of the old name. Follow exports, registrations, configuration or event subscribers to a concrete effect. Check one adjacent valid path before escalating. Record unavailable or truncated paths as gaps.

For a consequential uncertainty use a targeted read-only reproducer when available. If authorized to run isolated tests, compare base, candidate and a nearby correct input under matching conditions. An intentional behavior change follows its new contract. To test assertion strength, change just the suspected condition in a disposable copy, observe whether the relevant test fails for the intended reason, then discard the copy. Never mutate reviewed files, real services or persistent data for a probe. With insufficient authority or an unavailable runtime give the exact proposed check, missing facts and limits. Only executed commands support execution claims.

## Delete entire file and surviving consumer

Identify full file deletion from name-status/patch to detect actual file removal; do not assume context provides the old file content or a `<deleted-files>` block. Use `git show <base>:<path>` to read the old blob only when finding requires a previous export or import-time side effect, and the range has been confirmed. Already deleted body not as pending modification code repeated review.

Verify imports, re-exports, configurations, command entry points, documentation entry points, and resource references on the reviewed live tree to confirm that deletion does not leave reachable consumers or lose readers' access. Name search only provides candidates; a confirmed finding must be derived from reading the actual consumer. remote scope can only use the confirmed reviewed head and cannot substitute with the current working tree; in the absence of head/base, inability to read consumer or when diff truncation occurs, clearly record unexamined deleted paths and their reasons in `residual_risks`, and shall not claim liveness has been verified.

## Finding Classification Tiers

Every finding you report falls into one of three tiers based on its relationship to the diff:

### Primary (directly changed code)

Lines added or modified in the diff. This is your main focus. Report findings against these lines at full confidence.

### Secondary (immediately surrounding code)

Unchanged code within the same function, method, or block as a changed line. If a change introduces a bug that's only visible by reading the surrounding context, report it -- but note that the issue exists in the interaction between new and existing code.

### Pre-existing (unrelated to this diff)

Issues in unchanged code that the diff didn't touch and doesn't interact with. Mark these as `"pre_existing": true` in your output. They're reported separately and don't count toward the review verdict.

**The rule:** If you'd flag the same issue on an identical diff that didn't include the surrounding file, it's pre-existing. If the diff makes the issue *newly relevant* (e.g., a new caller hits an existing buggy function), it's secondary.
