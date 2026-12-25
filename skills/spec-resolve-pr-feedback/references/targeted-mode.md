# Targeted Mode

Addresses ONLY the single review thread named by `https://HOST/OWNER/REPO/pull/NUMBER#discussion_rCOMMENT_ID`.

## 1. Extract Thread Context

Parse `HOST`, `OWNER`, `REPO`, `PR_NUMBER`, and `COMMENT_ID`. Set `GH_HOST=HOST` on every `gh`/helper call, pass `OWNER/REPO` explicitly (never fall back to checkout/github.com), and confirm access via `gh repo view`.

```bash
gh api repos/OWNER/REPO/pulls/comments/COMMENT_ID --jq '{node_id, path, line, body}'
SKILL_DIR="<absolute path of the directory containing this SKILL.md>"
bash "$SKILL_DIR/scripts/get-thread-for-comment" PR_NUMBER COMMENT_NODE_ID OWNER/REPO
```
If nested thread comments are reported truncated, treat missing evidence as incomplete rather than confirmed absence.

## 2. Reconcile, Judge, Fix, Reply, Resolve

1. Read Full Mode Steps 2 and 7 ([full-mode.md](full-mode.md)) first. A **resolution-pending** target skips judgment, fixing, validation, commit, push, and reposting—verify its existing visible submitted reply + `pending_review: null`, then perform authorized resolution only. Pending human decisions stay open.
2. Apply [evaluation-rubric.md](evaluation-rubric.md) (including `isOutdated` and `line`/`originalLine`/`startLine`/`originalStartLine`) and all five Exit Authority Admission facts from `SKILL.md`.
3. For `fixed` / `fixed-differently`, read `references/agents/pr-comment-resolver.md`. Prefer inline fixes for single items; delegate a generic worker only when deep multi-caller work benefits AND `local_fix_authorization`, `worker_dispatch_authorization`, `worker_dispatch_capability`, and safe isolation all hold (pass all location/outdated fields). Capture pre-edit baseline and perform Full Mode Step 5 delta reconciliation even after a blocked attempt (partial edits stay visible and unverified).
4. For `replied`/`not-addressing`/`declined`, skip code validation/commit/push and execute authorized reply/resolution only. For `needs-human`, compose `decision_context`, post only with reply authority, leave open, and present to user. For fix verdicts, follow Full Mode Steps 5–7 (missing authority stops that exit and all dependent remote claims).
