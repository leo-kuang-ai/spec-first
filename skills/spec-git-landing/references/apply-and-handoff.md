# Apply And Handoff

Load before Step 7. Route by mode after fresh `context.md` verification (confirm exact head owner + branch match; non-zero or ambiguous results block creation; re-read remote PR body/title/SHAs before editing and skip identical/branding-only updates; reconcile concurrent edits before replacing).

## Explainer Archival & Body Transport

Archive ONLY in full workflow with `pr_teaching_archive` on, `archive_authorization: authorized`, `## New concepts` present, and a body applied this run (`archive_authorization_missing` otherwise; never fails the PR):
1. Show exact repo-relative `docs/explainers/YYYY-MM-DD-<concept-slug>.md` paths (confirm overwrites within accepted write set) and check `git check-ignore -q <path>` (skip unless exit `1`).
2. Write concept docs (`title`, `date`, `input_shape: concept`, `subject`), commit ONLY those paths via `commit-and-push.md` (`docs(explainer): teach <concept>`), push, resolve actual remote URL (`gh browse -n -b <head-branch> -- <path>`, never hardcode `github.com`), and update PR body file (on failure preserve local state and omit broken links).

Write literal Markdown body to private native temp file (verify non-empty, zero placeholders, ZERO stdin / `--body-file -` / heredocs / shell substitution) and execute separate argv calls:
```text
gh pr create --repo <host/owner/repo> --base <base-branch> --head <head-owner>:<head-branch> --title <literal-title> --body-file <private-body-file>
gh pr edit <confirmed-pr-url> --repo <host/owner/repo> --title <literal-title> --body-file <private-body-file>
gh pr view <confirmed-pr-url> --repo <host/owner/repo> --json title,body,url,headRefOid,headRefName,headRepository,headRepositoryOwner,baseRefName,baseRefOid
```
Verify returned remote title/body/base/head SHAs (and re-evaluate closing refs on base change) before cleaning only this run's temp files.

Return Step 8 facts cleanly (`spec-explain` interactive trailer uses active host catalog name without inventing command entrypoints). Never import `gh stack submit` or merge posture; carry pending feedback refs unchanged without pasting raw comments or marking threads resolved (caller handles verification after push).
