---
name: spec-commit
description: "Internal commit-only helper for public workflows holding explicit commit authorization; stages caller-owned files and commits locally. Never pushes or creates/updates PRs (use spec-commit-push-pr)."
user-invocable: false
---

# Git Commit

Create scoped logical commit(s) ONLY for caller-owned paths under explicit authorization. This internal helper NEVER pushes, opens/updates PRs, or stages unrelated/excluded (`exclude:<paths>`) changes. Consume precommit and hunk/index recovery boundaries from `commit-and-push.md` inside the installed `spec-commit-push-pr` references directory (excluding its default-branch pipeline flow; branch handling here follows Step 3).

## Authorization & Branch Lock Before Staging

Record both independently (`workflow invocation does not authorize commit`, dirty trees, tool mode, or green checks grant neither):
```yaml
commit_authorization: authorized | missing
branch_mutation_authorization: authorized | missing
```
- Pure read-only status questions need no commit authority — answer directly without mutating.
- Any commit intent with `commit_authorization: missing` stops before staging/branching -> `commit_authorization_missing`.
- **Branch Lock:** Never `git add` on `main`, `master`, or the resolved default branch before switching/creating an authorized non-default branch (`branch_mutation_authorization_missing` if missing).
- Require caller-verified hunk/index isolation before touching multi-owner modified files (propose plan as unverified without staging if absent).

## Workflow

1. **Gather Git Context (separate argv calls; zero shell pipes/chaining):** `git status`, `git diff HEAD`, `git branch --show-current`, `git log --oneline -10`, `git rev-parse --abbrev-ref origin/HEAD` (strip `origin/`; fallback `gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'`, else leave default unresolved — do not guess `main`). Clean tree -> stop cleanly.
   - Detached HEAD -> explain branch trade-off and ask via host blocking question tool (chat fallback if unavailable) unless authorized (`git checkout -b <branch-name>` + recheck `git branch --show-current`, or continue detached if declined).
   - Explicitly caller-confirmed non-default feature branch stays target after rechecking current branch immediately before committing.
2. **Convention & Logical Grouping:** Match loaded repo conventions -> last 10 commits -> conventional commits (`fix:` for fixing broken/missing behavior, `feat:` for net-new capability). Split into 1–3 file-level logical groups only when cleanly separable (never `git add -p`).
3. **Branch Switch, Stage & Commit (argv-only):**
   - If on `main` / `master` / resolved default branch: require `branch_mutation_authorization: authorized` for the displayed name, then run `git check-ref-format --branch <branch-name>`, `git checkout --no-overwrite-ignore -b <branch-name>`, `git branch --show-current` (retry once with unique name if exists; fail closed if creation fails).
   - Write imperative subject + optional concise *why* body (+ `Co-authored-by:` for ported code; optional `(U<N>)` only when single owning unit is already known) literally to a private outside-repo temp file, never shell-interpolating the message. Never use `git add -A` or `git add .`:

```text
git add -- file1 file2 file3
git commit -F <message-file> -- file1 file2 file3
```

   - Abort cleanly if same-file dirty hunks lack verified isolation (never reset/stash user's index). Read back commit message + paths, remove only this run's temp file.
4. **Confirm:** Run `git status` and report commit SHA(s) + subject(s).
