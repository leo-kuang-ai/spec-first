---
name: spec-commit-push-pr
description: "Internal landing helper for public workflows with explicit commit and landing authorization; commits scoped changes, pushes, and creates or updates PRs with value-first descriptions."
user-invocable: false
argument-hint: "[PR ref] [mode:pipeline] [archive:on|off]"
---

# Git Commit, Push, and PR

**Arguments:** `[PR ref] [mode:pipeline] [archive:on|off]`

Internal-only helper. Full commit/push/PR execution requires BOTH explicit `commit_authorization: authorized` (`commit_authorization_missing` otherwise) and `landing_authorization: authorized` (`landing_authorization_missing` otherwise) — `workflow invocation does not authorize commit, push, or PR creation`, `mode:pipeline`, clean trees, or open PRs are never authority. Description-only is read-only; applying via `gh pr edit` requires landing authority. Never expand caller-owned file scope or stage unrelated dirty files.

Use the host's blocking question tool matched by capability (chat fallback if absent/errors; never skip silently). Under `mode:pipeline`, suppress blocking prompts cleanly (`existing PR rewrite -> false`, keep current branch, stop rather than guess missing base/PR/branch), forbid merge/rebase/force-push/history rewrite (`branch-currency-update-required` if repo policy is absent or rewrite needed), and return `watch_handoff` (`pr_number`, `pr_url`, `head_sha`, `base_ref`, `base_sha`, `authorization_source`, `authorization_scope`) after authorized full landing.

Read `references/context.md` before any step.

## Modes & Full Workflow Sequence

- **Description-only (`just draft/describe PR`):** Skip branch/commit/push, run Step 6 (pass explicit PR ref if supplied), print draft only.
- **Description Update (`update/refresh/rewrite existing PR`):** Resolve exact PR (`references/context.md`; only empty exit-0 proves absence), run Step 6 (PR mode) + Step 7 update without branching/staging/committing/pushing/archiving.
- **Full Workflow:**
  1. **Branch & PR state (`references/context.md`):** Resolve target branch, default base, and exact head owner + branch PR match.
  2. **Conventions (`references/context.md`):** Repo style -> last 10 commits -> Conventional Commits (`fix:` over `feat:` when ambiguous).
  3. **Existing-PR route:** Preserve PR URL/body; full workflow pushes authorized work first before asking rewrite (`false` under `mode:pipeline`). Clean pushed branch with open PR skips straight to Step 8.
  4. **Branch, stage & commit (`references/commit-and-push.md`, `references/branch-creation.md`):** Isolated path-limited commits only; never `git add -A`/`.`.
  5. **Push (`references/commit-and-push.md`):** Re-verify branch/remote/PR immediately before push; failure returns local SHA + blocker.
  6. **Compose PR title & body (`references/pr-description-writing.md`, `references/compose.md`):** Resolve Pre-A commit range/diff/body, `pr_teaching_section:` / `pr_teaching_archive:`, and Steps A–H.
  7. **Create / update PR (`references/apply-and-handoff.md`):** Fresh check, preview/no-op check, optional gated explainer archive, `--body-file <path>` (never stdin), and post-write read-back.
  8. **Report:** Print PR URL, render any inherited `## Needs your decision` items verbatim (`quoted_feedback`, `investigation`, `decision_reason`, options/tradeoffs, non-null recommendation, `thread_urls`), emit `watch_handoff` if `mode:pipeline`, and if THIS run applied a `## New concepts` section print `New concepts: <names>` (plus `Run spec-explain <name> to go deeper.` interactively per `references/apply-and-handoff.md`).
