# Repository Context, Branch, and PR State

Run probes as separate argv calls before Step 1 and re-verify immediately before push / `gh pr create` / `gh pr edit` (treat non-zero PR/branch queries as `unknown`, NEVER empty/`no PR`).

| Probe | Purpose / Failure handling |
|---|---|
| `git rev-parse --show-toplevel` | Target repo root (stop if non-git) |
| `git status` / `git diff HEAD` | Tree & staged/unstaged state (handle unborn repo without failing silently) |
| `git branch --show-current` | Current branch (empty = detached HEAD) |
| `git log --oneline -10` | Commit style conventions (`fix:` for bugs, `feat:` net-new) |
| `git rev-parse --abbrev-ref origin/HEAD` | Remote default (`gh repo view <host/owner/repo> --json defaultBranchRef` fallback; never assume `main`) |
| `gh pr list --head <branch> --state open --json number,url,title,body,state,isDraft,headRefName,headRepositoryOwner` | Target `--repo <host/owner/repo>` with bare branch name; match BOTH `headRepositoryOwner` AND `headRefName` (never take `[0]` blindly; ambiguous forks block mutation) |

- **Branch routing:** Detached HEAD -> `branch_mutation_authorization` creates checked feature branch or stops (skip PR query while detached); Default branch with scoped work -> require `branch_mutation_authorization: authorized` / caller mutation scope before `references/branch-creation.md` (clean default branch stops); Feature branch -> inspect `@{u}` and `git log <upstream>..HEAD --oneline`. (Context probes never authorize branch creation or checkout.)
