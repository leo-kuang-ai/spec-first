# Diff Scope Rules

Rules for every reviewer separating reviewed code from pre-existing context.

## Scope & Target Boundaries

- Use only caller's frozen `BASE`, `FILES`, and `DIFF` (read staged bundle first); never switch bases or inspect unrelated local files on missing/incomplete input (report gaps/unread ranges). Preserve `<task-scope>` exact/cumulative provenance, task-owned additions, exclusions, and limits without widening.
- **Remote (`pr-remote`/`branch-remote`):** inspect via `git show <pr-head-ref>:<path>` / `git show <branch-head-ref>:<path>` for files, callers, context, and standards (or hunks only if head ref absent; never read local checkout).
- **`target:index`:** inspect staged blobs (`git show :<path>`) for code, callers, plans, standards, and tests (`index_worktree_delta` excluded).
- **Behavior & deletions:** inspect both rename endpoints (incl. old-name callers); trace exports/registrations/config/subscribers to concrete effects; check one valid neighbor. For consequential uncertainty run an authorized read-only reproducer (test assertion strength only in a disposable copy; never mutate reviewed files/services/data; only executed commands support execution claims). For full file deletions detect removals from name-status/patch, read `git show <base>:<path>` only when checking prior exports/side effects (never re-review deleted code as live modified code), verify surviving live consumers by reading actual consumer files, and log unexamined deletions in `residual_risks` if head/base/consumers are unreadable.

## Finding Tiers

- **Primary:** directly changed lines — main focus, full confidence.
- **Secondary:** unchanged lines in same function/block interacting with changed lines — report noting interaction.
- **Pre-existing (`"pre_existing": true`):** unchanged code unrelated to and unexposed by this diff (reported separately, excluded from verdict; if the diff newly exposes or calls into it, it is secondary).
