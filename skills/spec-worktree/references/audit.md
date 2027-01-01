# Read-Only Worktree Audit

Use `worktree-manager.sh audit` before any `.worktrees/*` cleanup. It classifies every
linked worktree and prints `spec-worktree-audit.v1` JSON (or a table with `--pretty`).
It never removes worktrees, branches, or files, and every git call runs with
`GIT_OPTIONAL_LOCKS=0`; the only network/ref-updating operation is opt-in `--fetch`
(updates the `origin/<base>` remote-tracking ref).

```bash
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ audit --repo . --pretty
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ audit --base origin/integration --fetch
```

Flags: `--repo <path>` (default `.`), `-b|--base <ref>` (default: first resolvable of
`origin/HEAD`, `origin/main`, `origin/master`, `main`, `master`), `--fetch` (opt-in best-effort
refresh of `origin/<base>` before the merge check; failures surface as `fetch_warning` and the
audit continues against existing refs), `--pretty`, `--help`. Exit codes: `0` ok, `2` invalid
arguments, `1` not-a-repo / repo unavailable / base-ref error / git query error — errors print
`{schema_version, status:"error", reason_code, errors}`.

## Buckets (advice, not permission)

A bucket is a suggestion for review order; it never authorizes deletion. Evaluate in order:

| Bucket | Meaning |
| --- | --- |
| `hold-wip` | Tracked uncommitted changes (`dirty_state: wip`, `tracked_changes > 0`). Never remove; show the diff or commit first. |
| `hold-locked` | `git worktree lock` is set. Respect the explicit lock; unlock only with human intent. |
| `hold-open-pr` | Branch has an open PR (`pr.state: open`, open preferred over other states for the same head). Keep working. |
| `review` | Missing path, unknown dirty state, untracked scratch (`dirty_state: scratch`), unmerged without a merged PR, closed PR without merge, or PR state unavailable and no local merge proof. Check `reasons[]`. |
| `safe` | Clean (`dirty_state: clean`), not an open PR, and either merged into the base (`merged: true`, `merged-into-base`) or its PR is merged (`merged-pr`, covers squash merges that are not ancestors of base). |

A branch created at the base tip with no extra commits is `merged: true` and `safe` even
without a PR: removing the worktree loses no unique work, and branch refs are never touched.

## Facts and limits

Each row includes `path`, `branch`, `head`, `head_committed_at`, `age_days`, `size_kb`
(`du -sk`, `null` when unavailable), `merged` (ancestor of base), `dirty_state`
(`clean | wip | scratch | unknown`), `tracked_changes`, `untracked_files`, `remote`
(`{state: pushed|ahead|behind|diverged|no_remote|detached|unknown, ahead, behind}`),
`pr` (`{number, state, url}` or `null`), `locked`, `prunable`, `detached`, `bucket`, and
`reasons[]`. The envelope records `base_ref`, `base_resolved_sha`, `base_source`, `fetched`,
`fetch_warning`, `pr_lookup` (`gh | unavailable`), `pr_lookup_error`, `advisory_only: true`,
and `limitations[]`.

- **No session/transcript scanning.** This script never reads chat or transcript files. It
  cannot tell whether a session or process is actively using a worktree; confirm that
  yourself (or ask the user) before removing anything not in `hold-wip` / `hold-open-pr`.
- **PR lookup is GitHub-only via `gh pr list --state all`.** Missing `gh`, auth failures,
  or malformed JSON set `pr_lookup: unavailable` with `pr_lookup_error`; unmerged worktrees
  then stay `review`. Local merge ancestry alone can still mark a clean worktree `safe`.
- **No implicit network.** Without `--fetch`, `merged` is checked against existing refs and
  may be stale. Squash merges are only detected through `pr.state: merged`.
- **Untracked files are never `safe`.** Confirm scratch/disposable contents by hand.
- **Worktree paths are NUL-parsed when Git supports `worktree list --porcelain -z`.** Paths containing newlines or other special characters stay intact; older Git falls back to the line-oriented parser, where a newline path can be misread and therefore lands in `review`, never `safe`.

## Cleanup handoff (human-gated)

When the user explicitly asks to clean up, present the audit table first (bucket, size, age,
branch, reasons) and pause on every `hold-*` bucket and on any `review` row the user pins.
Only after explicit confirmation for specific paths:

1. `cd` out of the target worktree (or use the quoted main checkout path from
   `detect --json`).
2. `git worktree remove --force <path>` for the confirmed worktree, then `git worktree prune`.
3. Branch refs survive worktree removal; deleting branches (`git branch -d`) is a separate
   action that needs its own confirmation.

Report disk size before and after. Never batch-remove worktrees in `hold-wip`,
`hold-open-pr`, or `hold-locked`.
