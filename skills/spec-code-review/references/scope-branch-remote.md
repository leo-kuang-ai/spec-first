# Named Branch Scope

1. If the requested name matches the current branch, follow standalone review in `references/scope.md` (staged + unstaged; never switch branches).
2. Otherwise check `gh pr view <branch> --json state,url,headRefName`; if an open PR matches (verify repo + branch identity), route to `references/scope-pr-remote.md`.
3. Else resolve from verified remote-tracking ref or local branch (respect explicit qualified ref; fetch without tags/checkout only when needed and authorized; record ref, repo, freshness; stop with recovery path if ambiguous/unavailable).
4. Freeze commit OID as `BRANCH_HEAD_OID`, resolve default base + unique merge base `BASE` (using `BRANCH_HEAD_OID` in place of HEAD), read `git diff --no-ext-diff --no-textconv -U10 "$BASE" "$BRANCH_HEAD_OID" --`, and pass remote pair to Stage 1b (failed diff stops review; no local untracked paths).
5. Pass `<pr-scope-mode>branch-remote</pr-scope-mode>` and immutable `<branch-head-ref>` to reviewers/validators; read source/callers/plans/standards/learnings only from that commit or patch, keeping uncovered areas explicit.
6. Recheck both refs before delivery (if moved, capture fresh snapshot; if freshness cannot be verified, limit report to frozen OIDs with degraded coverage). Report-only.
