---
name: spec-git-landing
description: "Internal git landing helper for public workflows holding explicit authorization; handles scoped local commits (`mode:commit-only`) and push/PR creation (`mode:full-pr`). Never grants authority implicitly."
user-invocable: false
argument-hint: "[mode:commit-only | mode:full-pr] [PR ref] [mode:pipeline] [archive:on|off]"
---

# Git Landing (`mode:commit-only` | `mode:full-pr`)

**Arguments:** `[mode:commit-only | mode:full-pr] [PR ref] [mode:pipeline] [archive:on|off]`

Internal-only helper for caller-owned paths. Workflow invocation, `mode:pipeline`, clean trees, green tests, or open PRs NEVER grant authority. Record each flag independently:
```yaml
commit_authorization: authorized | missing
branch_mutation_authorization: authorized | missing
landing_authorization: authorized | missing
archive_authorization: authorized | missing
```
- **Gates:** Read-only status / description-only need no mutation authority. Any commit action with `commit_authorization: missing` stops before branching/staging (`commit_authorization_missing`); any push, PR create, or `gh pr edit` (`Description Update`) with `landing_authorization: missing` stops (`landing_authorization_missing`).
- **Branch Lock & Scope Isolation:** Never `git add` on `main`, `master`, or resolved default branch before switching/creating an authorized non-default branch (`branch_mutation_authorization_missing`). Honor `exclude:<paths>`; require caller-verified hunk/index isolation before touching multi-owner modified files (propose plan unverified without staging if absent); never `git add -A`/`.`, `--no-verify`, or reset/stash user state.

Use the host's blocking question tool matched by capability (chat fallback if absent/errors; never skip silently). Under `mode:pipeline`, suppress blocking prompts cleanly (`existing PR rewrite -> false`, keep current branch, stop rather than guess missing base/PR/branch), forbid merge/rebase/force-push/history rewrite (`branch-currency-update-required` if repo policy is absent or rewrite needed), and return `watch_handoff` (`pr_number`, `pr_url`, `head_sha`, `base_ref`, `base_sha`, `authorization_source`, `authorization_scope`) after authorized full landing.

## Mode 1: `mode:commit-only` (Local Scoped Commit Only)

NEVER pushes, opens/updates PRs, or stages unrelated changes; consume precommit and hunk/index recovery boundaries from `references/commit-and-push.md` (excluding push/PR steps; default-branch handling follows Step 3 below).
1. **Context (separate argv calls; no pipes/chaining):** `git status`, `git diff HEAD`, `git branch --show-current`, `git log --oneline -10`, `git rev-parse --abbrev-ref origin/HEAD` (strip `origin/`; fallback `gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'`, else leave unresolved). Clean tree stops cleanly. Detached HEAD prompts unless `branch_mutation_authorization: authorized` (`git checkout -b <branch-name>` + recheck, or stay detached if declined). Confirmed feature branch stays target after immediate recheck.
2. **Grouping:** Match repo style -> last 10 commits -> Conventional Commits (`fix:` over `feat:`). Split 1–3 file-level logical groups only when cleanly separable (never `git add -p`).
3. **Stage & Commit (argv-only):** On `main`/`master`/default branch, require `branch_mutation_authorization: authorized` for the displayed name, then run `git check-ref-format --branch`, `git checkout --no-overwrite-ignore -b`, and `git branch --show-current` (retry once; fail closed). Write imperative subject + optional concise *why* body (+ `Co-authored-by:` / optional `(U<N>)` when single unit is known) literally to a private outside-repo temp file, read back + remove temp file, and report SHA(s) + `git status`:

```text
git add -- file1 file2 file3
git commit -F <message-file> -- file1 file2 file3
```

## Mode 2: `mode:full-pr` (and PR Description Modes)

Read `references/context.md` first. **Description-only (`just draft/describe PR`):** run Step 6 only and print draft. **Description Update (`update/refresh/rewrite existing PR`):** resolve exact PR (`references/context.md`; empty exit-0 proves absence), run Step 6 + Step 7 update without branching/staging/pushing/archiving.
- **Full Workflow:**
  1. **Context (`references/context.md`):** Target branch, default base, exact head owner + branch PR match.
  2. **Conventions:** Repo style -> last 10 commits -> Conventional Commits (`fix:` over `feat:`).
  3. **Existing PR:** Preserve URL/body; push authorized work first before asking rewrite (`false` under `mode:pipeline`); clean pushed branch skips to Step 8.
  4. **Branch & commit (`references/commit-and-push.md`, `references/branch-creation.md`):** Isolated path-limited commits only.
  5. **Push (`references/commit-and-push.md`):** Re-verify branch/remote/PR immediately before push; failure keeps local SHA + blocker.
  6. **Compose (`references/pr-description-writing.md`, `references/compose.md`):** Pre-A range/diff/body, `pr_teaching_section:` / `pr_teaching_archive:`, Steps A–H.
  7. **Create / update (`references/apply-and-handoff.md`):** Fresh check, preview/no-op check, optional gated explainer archive, `--body-file <path>` (never stdin), read-back.
  8. **Report:** PR URL, verbatim inherited `## Needs your decision` (`quoted_feedback`, `investigation`, `decision_reason`, options/tradeoffs, non-null recommendation, `thread_urls`), `watch_handoff` if `mode:pipeline`, and `New concepts: <names>` (+ `Run spec-explain <name> to go deeper.` interactively) if THIS run applied `## New concepts`.
