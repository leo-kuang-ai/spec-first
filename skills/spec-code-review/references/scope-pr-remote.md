# PR Scope (`pr-remote`)

Read with `scope.md` only when the argument is a PR number or GitHub URL. Scope comes from GitHub read APIs plus optional local alignment; never check out the PR branch.

**If a PR number or GitHub URL is provided as an argument:**

Use the target PR’s repository and capture the actual base and head OIDs.

**Skip-condition pre-check.** Before scope detection, run a PR-state probe:

```
gh pr view <number-or-url> --json state,title,body,files
```

Apply skip rules in order:

- `state` is `CLOSED` or `MERGED` -> stop with reason `PR is closed/merged; not reviewing.`
- **Trivial-PR judgment**: perform this conservative judgment in the orchestrator inline from the PR title, body, and changed file paths; this pre-gate check does not dispatch a sub-agent. Ask: "Is this an automated or trivial PR that does not warrant a code review? Consider dependency lock-file or manifest-only bumps, automated release commits, and chore version increments with no substantive code changes." When in doubt, answer no — false negatives (skipped reviews that should run) are more costly than false positives (an unnecessary review). If the judgment returns yes: stop with reason `PR appears to be a trivial automated PR; not reviewing. Run without a PR argument to review the current branch, or pass base:<ref> if review is intended.`

When any skip rule fires, stop without dispatching reviewers. **Default mode:** emit the reason as plain text. **`mode:agent`:** emit JSON only — `{"status":"skipped","reason":"<same message>"}` — so programmatic callers can parse the outcome. **Standalone**, **`base:`**, and **branch-remote** paths are unaffected. **Draft PRs are reviewed normally.**

If no skip rule fires, fetch PR metadata **without checkout**:

```
gh pr view <number-or-url> --json number,title,body,baseRefName,baseRefOid,headRefName,headRefOid,isCrossRepository,url,files,reviews,comments --jq '{number, title, body, baseRefName, baseRefOid, headRefName, headRefOid, isCrossRepository, url, files: [.files[].path], hasPriorComments: ((.reviews | map(select(.state != "APPROVED" or .body != "")) | length) > 0 or (.comments | length) > 0)}'
```

Set `BASE:` to `pr:<number-or-url>` (logical marker — not a git SHA). Keep local untracked paths out of remote scope. Record `baseRefOid` and `headRefOid` separately from the marker.

**PR scope mode.** Classify as **`local-aligned`** only when **all** of these hold; otherwise use **`pr-remote`**. A matching branch name alone is not enough — a fork PR or a stale local branch can share a name with the PR head while pointing at unrelated code, and trusting the name would diff and inspect the wrong tree.

1. `git rev-parse --abbrev-ref HEAD` equals `headRefName`.
2. The PR is **not** cross-repository (`isCrossRepository` is false).
3. `git rev-parse HEAD` matches exactly with the obtained `headRefOid`, `git status --porcelain=v1 --untracked-files=all` succeeds and outputs nothing, and the local repository can resolve the obtained `baseRefOid`. Only when there are changes in ancestor relationships, indices, or the working tree, or when identity verification fails, does it proceed with `pr-remote`. Local fixes not pushed can be separately noted, but the remote finding cannot be closed.

- **`local-aligned`** — all three checks pass. Local Read/Grep/git blame against workspace files are valid for PR changed paths.
- **`pr-remote`** — any check fails. The working tree is **not** the PR head; workspace file contents for changed paths may be stale or unrelated.

**Diff by scope mode** (do not mix remote and local diffs — contradictory hunks cause false positives):

- **`local-aligned`:** Uses the single result of `git merge-base --all <baseRefOid> <headRefOid>` as `BASE`; compares the file list and patch from `BASE` to `headRefOid`, using two immutable commits, without employing branch names or worktree as the difference endpoint. Missing or ambiguous ancestry falls back to `pr-remote`. Both PR mode reports indicate the actual base/head OID reviewed. Begin verification or local repair only after confirming local alignment; halt any actions on the working tree if alignment has failed. Verify the identities of both remote ends before drawing the current PR conclusion; if changes are detected, re-collect evidence; local fixes not pushed do not alter the original PR conclusion.
- **`pr-remote`:** Set `FILES:` from the PR `files` array. Set `DIFF:` from `gh pr diff <number-or-url> --color=never`. If `gh pr diff` fails, stop with an actionable error — do not fall back to checkout.

For `pr-remote`, resolve identity before intent discovery or inline inspection. If fetch is unavailable or unauthorized, keep diff-only coverage and omit unverified refs.

1. Resolve the PR's base repository from its canonical `url` (exact host/owner/repo), and its fetch URL as `PR_REPO_URL`. Do not assume that local `origin` is that repository. Set `PR_NUMBER` and `PR_HEAD_OID` from the captured metadata. Fetch the base repository's PR ref, which also identifies fork PRs; never substitute a same-named branch.

```bash
unset PR_HEAD_REF
[[ "$PR_NUMBER" =~ ^[1-9][0-9]*$ && "$PR_HEAD_OID" =~ ^[0-9a-f]{40}$ ]] || { echo "pr_head_metadata_invalid" >&2; exit 1; }
if git fetch --no-tags -- "$PR_REPO_URL" "refs/pull/$PR_NUMBER/head"; then
  FETCHED_PR_HEAD=$(git rev-parse --verify 'FETCH_HEAD^{commit}') || exit 1
  [ "$FETCHED_PR_HEAD" = "$PR_HEAD_OID" ] || { echo "pr_head_identity_mismatch" >&2; exit 1; }
  PR_HEAD_REF="$PR_HEAD_OID"
else
  echo "pr_head_fetch_unavailable: diff-only coverage" >&2
fi
```

2. Only a matching SHA may become `PR_HEAD_REF`; pass the immutable SHA, not a mutable local ref. A mismatch stops this review and requires a fresh metadata/diff snapshot. Fetch failure may retain diff-only coverage with `PR_HEAD_REF` absent; it never permits a fallback to `origin/<headRefName>` or a previous run's ref.
3. Fetch the captured `baseRefOid` from the same `PR_REPO_URL` without checkout. Set `PR_BASE_REF` only after the fetched commit equals that metadata SHA. A mismatch stops; an unavailable fetch omits the ref and degrades to diff hunks. Do not assume `main`, the local base branch, or local `origin`. The `pr:<number-or-url>` logical marker stays the scope marker; `PR_BASE_REF` is the verified, diffable base SHA.
4. Re-read `headRefOid` and `baseRefOid` from the same PR after obtaining its diff and refs and immediately before delivery. If either changed, discard this mixed snapshot and re-resolve before review. Include `<pr-scope-mode>pr-remote</pr-scope-mode>` and only verified immutable head/base refs in the Stage 4 bundle.

In `pr-remote`, every participant must use the reviewed head for changed files, callers, standards, plans and knowledge. Missing refs or truncated hunks require a coverage limitation. Inspect via `git show <PR_HEAD_REF>:<path>` when `PR_HEAD_REF` is set, otherwise use only the provided diff hunks. **`local-aligned`** uses normal workspace inspection.
