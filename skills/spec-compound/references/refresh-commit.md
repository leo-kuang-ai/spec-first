# Post-Refresh Commit and Landing Rules

Verify publication (`references/refresh-publication.md`) and discoverability (`references/refresh-discoverability.md`) first (skip Phase 5 when nothing changed). Detect checked-out branch, unrelated dirty files, overlapping hunks, and recent commit style before recording split authorizations:

```yaml
commit_authorization: authorized | missing
landing_authorization: authorized | missing
```

- **`commit_authorization: missing` (default in headless unless explicit upstream grant):** Leave verified edits uncommitted and report `commit_status: not-created`, `commit_reason: commit_authorization_missing`, exact uncommitted paths, and one logical candidate commit message.
- **`commit_authorization: authorized`:** On `main`/`master`/default branch, commit authorization alone does NOT authorize direct default-branch commit or new branch creation — require explicit naming from the user, else leave uncommitted. On an authorized feature branch, invoke `spec-git-landing` (`mode:commit-only`) scoping ONLY run-owned paths (preserve pre-existing overlapping dirty hunks unless explicitly resolved) and report SHA + paths.
- **Interactive prompt & landing isolation:** After verified edits without commit authorization, offer one bounded choice (`Commit these refresh-owned paths` vs `Leave uncommitted`), never bundling push/PR. Without `landing_authorization: authorized`, NEVER run `git push` or create/update PRs.
