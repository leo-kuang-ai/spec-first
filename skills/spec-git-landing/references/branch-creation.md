# Branch Creation From Default Branch

When Step 4 runs on the default branch within the caller's established mutation scope (`branch_mutation_authorization: authorized`), NEVER trust local `<base>` HEAD blindly (stale-base contamination vs forgot-to-branch commits). Run argv calls cleanly:

## 1. Fetch Fresh Remote Base & Check Unpushed Commits

```text
git check-ref-format --branch <base>
git check-ref-format --branch <branch-name>
git fetch --no-tags <base-remote> refs/heads/<base>
git rev-parse --verify FETCH_HEAD
```
Run `rev-parse` only after single-ref fetch succeeds and capture `<fresh-base-sha>` immediately. Then check `git log <fresh-base-sha>..HEAD --oneline`:
- Empty -> `<base-ref> = <fresh-base-sha>`.
- Non-empty -> reuse settled carry-forward decision if unchanged, else show commit list and ask via host blocking question tool (**Carry forward** `HEAD` vs **Leave on `<base>`** `<fresh-base-sha>`; chat wait if fallback; never silently choose).

## 2. Create Feature Branch

Snapshot current branch/HEAD, staged/unstaged diffs, and owned untracked paths, then run:
```text
git checkout --no-overwrite-ignore -b <branch-name> <base-ref>
```
- **Checkout fails because uncommitted changes would be overwritten:** Stop and return blocked without calling `git stash`, resetting, cleaning, or force-checking out (`git status --porcelain` & baseline diff preserve staged/unstaged/untracked/ignored collisions; in `mode:pipeline`, return blocker and recovery options directly without guessing).

## Fetch Failure Fallback

Check `git rev-parse --abbrev-ref --symbolic-full-name @{u}`:
- Upstream exists -> show `git log <upstream>..HEAD --oneline` and ask **Carry forward** (`HEAD`) vs **Leave on `<base>`** (stop).
- No upstream -> stop with fetch error unless user explicitly requests unverified local-HEAD branching:
```text
git checkout --no-overwrite-ignore -b <branch-name> HEAD
```
Note unverified base freshness in summary.
