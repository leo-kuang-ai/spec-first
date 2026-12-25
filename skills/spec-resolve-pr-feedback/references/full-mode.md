# Full Mode

Processes all unresolved threads and actionable PR-level feedback on the selected PR.

## 1. Fetch Unresolved Threads

Resolve `HOST` and `OWNER/REPO` from URL/remote, set `GH_HOST=HOST` on every `gh`/helper call, pass `OWNER/REPO` explicitly, confirm access via `gh repo view` (stop on unsupported forge). Detect PR from current branch if omitted (`gh pr view --repo OWNER/REPO --json number -q .number`), then run:

```bash
SKILL_DIR="<absolute path of the directory containing this SKILL.md>"
bash "$SKILL_DIR/scripts/get-pr-comments" PR_NUMBER OWNER/REPO
```
Returns `pending_review` (non-null blocks replies—surface draft blocker standalone or record `pending-review-visible-reply-blocked` in `mode:pipeline-return`), `review_threads` (`{ node, root_comment_id }`, null root ID requires lookup), `pr_comments`, `review_bodies`, `pr_author`/`viewer`, and `fetch_warnings` (e.g., `thread_comments_truncated` = incomplete evidence, not confirmed absence). Script fallback: `gh pr view PR_NUMBER --repo OWNER/REPO --json reviews,comments` + `gh api --paginate repos/OWNER/REPO/pulls/PR_NUMBER/comments`.

## 2. Triage: New vs. Pending

Reconcile visible submitted replies and authoritative resolution independently. On recovery/retry, verify host, base repo, PR, actual head repo/ref, source ID, original body, related discussions, and current code—never blindly repost old content, redo fixes, or reopen resolved threads.
- **Review threads:** visible submitted deferral → **pending decision** (stay open); completed fix/reply already posted on open thread → **resolution-pending** (skip to Step 7 to verify and resolve only); no substantive response → **new**. On `thread_comments_truncated`, fetch missing evidence before posting/resolving that source (independent complete sources may proceed).
- **PR comments & review bodies (no resolve API):** (1) **Actionability** (content-aware, includes PR author's own asks; silently drop non-actionable review wrappers/approvals/badges/bot boilerplate from CodeRabbit/Codex/Gemini/Copilot—never announce or count dropped items); (2) **Already replied** (skip if PR conversation already quotes & addresses it).
- Zero new & zero resolution-pending → Step 9; only resolution-pending → Step 7.

## 3. Judge & Plan

Read [evaluation-rubric.md](evaluation-rubric.md) and judge centrally across the whole batch (if huge, batch centrally in file-clustered groups of ~8–10—never fan out judgment to resolvers). Apply [pipeline-mode.md](pipeline-mode.md) non-convergence check when `trajectory` is supplied. Group new items into `fix-list`, `reply-list`, and `human-list` (merged same-invariant fixes keep all source IDs/types/texts/locations).

## 4. Implement (`fix-list` Only)

Requires `local_fix_authorization: authorized` (otherwise retain pending `fix-list` and proceed only with code-independent authorized `reply-list`/`human-list` items).
- Capture a **pre-dispatch baseline** of tracked, staged, and task-owned untracked state before any edit (inline or dispatched; never reset/stash user work).
- Prefer inline fixes for single items already read during judgment; delegate generic subagents seeded with `references/agents/pr-comment-resolver.md` ONLY when non-overlapping/multi-caller work benefits AND `local_fix_authorization`, `worker_dispatch_authorization`, `worker_dispatch_capability`, and safe isolation all hold (1–4 parallel, batches of 4 for 5+, strictly serialize any file overlap across all enumerated locations).
- Pass thread/comment ID, file + location fields (`line`, `originalLine`, `startLine`, `originalStartLine`), `isOutdated`, comment body, PR number, `feedback_type`. Collect per-`feedback_id` summary (`verdict`, `feedback_id`, `feedback_type`, `reply_text`, `files_changed`, `verification`, `reason`). Re-evaluate `blocked` items in parent (re-dispatch, move to `reply-list`/`human-list`, never drop; preserve partial diffs and failed checks).

## 5. Validate Combined State

Aggregate `files_changed` (including blocked returns) and independently reconcile actual tracked/staged/untracked delta against baseline (skip Steps 5–6 ONLY when observed delta and summaries agree zero run-owned changes remain; uncertain attribution → partial/blocked). Run the project's full validation command once:
- Green → Step 6.
- Red → investigate & apply supported in-scope fix, then re-run. Classify as pre-existing ONLY with captured pre-fix baseline/causal evidence (never reset/stash user tree). Even a confirmed pre-existing failure remains **failed** and blocks commit/push/verified-fix claims.

## 6. Commit & Push

Independent exits (`commit_authorization`, `push_authorization`). Missing authority blocks only that exit and dependent remote claims (continue independent code-free Step 7 actions).
- Inspect full index vs. baseline: unrelated staged content or uncertain hunk ownership blocks commit (never unstage/stash/reset/absorb user work). Stage ONLY reconciled run-owned paths/hunks, re-read full staged diff before committing with PR reference, record commit SHA, and inspect commit diff before pushing.
- Before pushing, read `references/commit-and-push.md` from the installed `spec-commit-push-pr` skill (`push_authorization` maps to `landing_authorization` for this PR's actual head repo/branch). Enforce release gate, actual head identity, unique push endpoint, and explicit single-branch refspec (never bare `git push`). Push success ≠ verification; Step 7 still verifies remote SHA reachability.

## 7. Reply & Resolve

Requires `reply_authorization` to post and separate `thread_resolution_authorization` to resolve. Code-dependent items require confirmed remote publication first; `needs-human` always stays open. Execute per `feedback_id`. Write reply bodies via literal heredoc temp files (never shell-quoted untrusted text).

- **Code-dependent publication check:** run `node <SKILL_DIR>/scripts/inspect-fix-publication.cjs --host <host> --base-repo <OWNER/REPO> --pr <number> --head-repo <actual-head-OWNER/REPO> --head-ref <actual-head-ref> --fix-sha <actual-fix-commit>` and require `verified: true` (`ahead`/`identical` with merge-base = fix SHA on actual head repo; never infer SHAs after rebase/squash; reply-only skips this).
- **Thread ID & pending-review guard:** verify authoritative thread `id` + `root_comment_id` via `bash "$SKILL_DIR/scripts/get-thread-for-comment" PR_NUMBER COMMENT_NODE_ID [OWNER/REPO]`, require `pending_review: null` (never submit/discard drafts), then post over REST:
  ```bash
  reply_file=$(mktemp) && cat > "$reply_file" <<'EOF'
  REPLY_TEXT
  EOF
  bash "$SKILL_DIR/scripts/reply-to-pr-thread" PR_NUMBER ROOT_COMMENT_ID OWNER/REPO < "$reply_file" || { s=$?; rm -f "$reply_file"; exit "$s"; }
  rm -f "$reply_file"
  ```
  (Fallback: `POST repos/OWNER/REPO/pulls/PR_NUMBER/comments/ROOT_COMMENT_ID/replies`; never use `addPullRequestReviewThreadReply`, `gh pr review`, or `/reviews`). Preserve reply ID/URL on error; reconcile via readback before retrying (never blind double-POST).
- **Visibility readback:** verify comment URL matches host/repo/PR, read back `.body` (no literal `\n` escaping—PATCH same comment if broken) and `.pull_request_review_id` (if present, verify review `.state != PENDING`), re-fetch `get-pr-comments` confirming `pending_review: null`, then (if authorized) resolve via `bash "$SKILL_DIR/scripts/resolve-pr-thread" THREAD_ID` and require authoritative resolved result.
- **PR comments & review bodies:** `gh pr comment PR_NUMBER --repo OWNER/REPO --body-file "$reply_file"` with quoted context.

## 8. Verify & 9. Summary

After actual remote writes, re-run `bash "$SKILL_DIR/scripts/get-pr-comments" PR_NUMBER OWNER/REPO` (unauthorized exits stay `not-run`). Check PR iteration count across calls (combine trajectory, prior diff, and feedback—never commit subject alone): repeat from Step 2 for cycle 1–2; after cycle 2, stop and escalate recurring roots as `needs-human`.

Emit concise summary reporting all 5 exit authorities, actions performed vs. `not-run`, verdict counts (`Fixed`, `Fixed differently`, `Replied`, `Not addressing`, `Declined`), `Validation` line (verbatim whenever any fix was attempted or edits remain), and full `## Needs your decision` payloads (ordinary interactive mode may ask at closeout; `mode:pipeline` / `mode:pipeline-return` never ask/wait).
