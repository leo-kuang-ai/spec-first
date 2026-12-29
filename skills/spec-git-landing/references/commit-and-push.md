# Committing and Pushing

Require separate `commit_authorization: authorized` and `landing_authorization: authorized` before committing or pushing (`mode:pipeline` or green tests never grant authority). On the default branch, read `references/branch-creation.md` before staging (unresolved carry-forward blocks cleanly).

## Scoped Stage & Commit

Read changed files, split 1–3 logical concerns max, honor `exclude:<paths>` (exclusions override owned lists and stay uncommitted), inspect existing index, and verify hunk/index isolation before touching multi-owner files (never use `git add -A`/`.`, `--no-verify`, reset/stash of unrelated work, or duplicate commits after interruption — reconcile pre-operation tree vs current `HEAD` first). Write message cleanly via native file write (match Conventional Commits, `fix:` over `feat:`, append `(U<N>)` ONLY when single owning unit is already known, preserve `Co-authored-by:` on ported code without guessing emails):
```text
git add -- <owned-file-1> <owned-file-2>
git commit -F <message-file> -- <owned-file-1> <owned-file-2>
```

## Pre-Push Gate & Push Refspec

Before pushing live `HEAD`, verify active/scoped pre-push requirements for exact commit state; when staged paths touch `CHANGELOG`, version, or release checks, require release governance (`npm run test:release:governance`, reporting `release_governance_status: confirmed-by-caller | unconfirmed` — never infer pass or run ad-hoc from helper). Confirm single explicit push endpoint (`git remote get-url --push --all <push-remote>`) and run non-force refspec:
```text
git -c remote.<push-remote>.mirror=false push --no-follow-tags --no-mirror --recurse-submodules=no -u <push-remote> HEAD:refs/heads/<head-branch>
```
Failed probes or pushes stop cleanly preserving local SHA + blocker without claiming remote sync, starting watches, or replying to review comments.
