# PR Scope (`pr-remote`)

Read with `scope.md` only for PR number or GitHub URL. Scope comes from GitHub read APIs + optional local alignment; never check out the PR branch.

## Skip Pre-Check & Metadata

Probe PR state first (`gh pr view <number-or-url> --json state,title,body,files`); draft PRs review normally:
- `CLOSED`/`MERGED` -> stop: `PR is closed/merged; not reviewing.`
- **Trivial-PR judgment (inline, no sub-agent):** skip ONLY if clearly an automated lockfile/manifest bump, automated release commit, or chore version increment with no substantive code changes (when in doubt, review) -> stop: `PR appears to be a trivial automated PR; not reviewing. Run without a PR argument to review the current branch, or pass base:<ref> if review is intended.`
- Default mode emits plain text; `mode:agent` emits `{"status":"skipped","reason":"<same message>"}`.

Fetch metadata without checkout:
```
gh pr view <number-or-url> --json number,title,body,baseRefName,baseRefOid,headRefName,headRefOid,isCrossRepository,url,files,reviews,comments --jq '{number, title, body, baseRefName, baseRefOid, headRefName, headRefOid, isCrossRepository, url, files: [.files[].path], hasPriorComments: ((.reviews | map(select(.state != "APPROVED" or .body != "")) | length) > 0 or (.comments | length) > 0)}'
```
Set logical marker `BASE: pr:<number-or-url>`, store `baseRefOid`/`headRefOid` separately, exclude local untracked paths.

Classify **`local-aligned`** ONLY when ALL hold (else **`pr-remote`**): (1) `git rev-parse --abbrev-ref HEAD` == `headRefName`; (2) `isCrossRepository` is `false`; (3) `git rev-parse HEAD` == `headRefOid`, `git status --porcelain=v1 --untracked-files=all` is empty, and local repo resolves `baseRefOid`.
- **`local-aligned`:** unique `BASE` via `git merge-base --all <baseRefOid> <headRefOid>` (ambiguous/missing -> `pr-remote`), diff `BASE..headRefOid`, inspect workspace, recheck both remote OIDs before closeout (unpushed fixes never close remote PR findings).
- **`pr-remote`:** `FILES` from PR `files`, `DIFF` from `gh pr diff <number-or-url> --color=never` (failure stops review; never mix local/remote diffs).

## Remote Ref Identity Binding (`pr-remote`)

Resolve PR base repo from canonical `url` as `PR_REPO_URL` (do not assume local `origin`) and fetch `refs/pull/$PR_NUMBER/head`:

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

Only exact SHA match sets immutable `PR_HEAD_REF` (mismatch stops for fresh snapshot; fetch failure keeps diff-only coverage without falling back to `origin/<headRefName>`). Fetch `baseRefOid` from `PR_REPO_URL` similarly for `PR_BASE_REF`. Re-read `headRefOid`/`baseRefOid` after fetching and immediately before delivery (movement discards mixed snapshot). Pass `<pr-scope-mode>pr-remote</pr-scope-mode>` + verified refs to Stage 4; all participants inspect via `git show <PR_HEAD_REF>:<path>` (or supplied hunks only), never local workspace files.
