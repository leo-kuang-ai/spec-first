# Shipping And Closeout (Steps 7–10)

**Shipping precondition (after Step 6.5):** run `git remote` once. If **no remote** exists, shipping is terminal `local-only` (make local commits below; skip all push, PR create/edit, and CI-watch actions—never retry push or hunt for a remote).

## Step 7 — Autonomous Residual Handoff

Run whenever unapplied actionable findings, report-only settled-decision conflicts, or proceeded-under-flag conflicts exist (skip only if all three are empty). Never prompt the user.
1. If `tracker_deferral_authorization: authorized`, load `references/tracker-defer.md` non-interactively; if `missing`, record `tracker_deferral_authorization_missing` and put every residual directly in `no_sink`.
2. Collect `{ filed, failed, no_sink }` and compose `## Residual Review Findings` (`filed`: severity/file:line/title + URL; `failed`: `- [ ] ...` + failure reason; `no_sink`: `- [ ] ...` verbatim).
3. Check `gh pr view --json number,url,body,state`:
   - If an open PR exists, update `## Residual Review Findings` in its body via temp file + `gh pr edit PR_NUMBER --body-file BODY_FILE`.
   - If no open PR exists, write `docs/residual-review-findings/<branch-or-head-sha>.md`, stage/commit it (`docs(review): record residual review findings`), and if a remote exists push via the installed `spec-git-landing/references/commit-and-push.md` shared push contract (confirmed head repo + unique push endpoint + pre-push gate + controlled push + remote confirmation; stop with named blocker on failure). Never block DONE on tracker failure once durably recorded in PR body or pushed/local fallback file.

## Step 7.5 — Plan Lifecycle Marker

Blocked by any open `needs-human` or local `blocked` decision. After Steps 3–7 & 6.5 close, if `plan_status_completion_candidate` is non-null, run `spec-first internal plan-status complete --target-repo <root> --plan <candidate> --json` (accept `active → completed` or already-completed; block DONE otherwise). If null with an allowed `plan_status_completion_degraded_reason`, skip mutation and surface in DONE.

## Step 8 — Commit, Push, PR

If active project instructions explicitly name a shipping process, use it within the same authorization/owned-path/verification boundaries (unavailable/partial blocks—never bypass to default). Otherwise, when a remote exists, invoke `spec-git-landing mode:full-pr mode:pipeline` passing `commit_authorization: authorized`, `landing_authorization: authorized`, `authorization_source: current-user-explicit-spec-lfg`, `authorization_scope: pipeline-owned paths and the current branch PR`, plus recorded plan path and proceeded-under-flag conflicts (`mode:pipeline` never grants authority; missing authority stops with `commit_authorization_missing` / `landing_authorization_missing`). Record any `New concepts:` trailer for Step 10; if Step 7 already has an open PR, skip PR creation while still committing/pushing remaining owned changes. **With no remote:** do NOT invoke `spec-git-landing` (`mode:full-pr`)—stage/commit remaining pipeline-owned paths locally and skip push/PR.

## Step 9 — Bounded PR Watch (Open PR Only)

Load `references/pr-watch-loop.md`. Fetch structured allowlisted fields only and pass minimized facts to `scripts/pr-watch-state.cjs` (never store/execute untrusted provider text). When stacked open PRs exist, observe the queue read-only with `references/pr-queue-watch.md` (`scripts/pr-queue-watch.cjs`, explicit `--timeout`); its summary only aggregates per-PR facts and never replaces the CAS watcher or merge authority. Route review → `spec-resolve-pr-feedback mode:pipeline-return`, CI failure → `spec-debug mode:pipeline-return`; after any accepted fix re-enter Step 6.5 before commit/push. Stop on `looks-ready` (advisory, never merge authority), `manual-blocker` (including caller-owned local-decision exit), `budget-exhausted`, `local-only`, `branch-currency-update-required` (missing non-rewriting policy or rebase/force needed), or closed/merged. On non-ready terminal, write sanitized PR-body handoff (IDs, URLs, short summaries, reason codes, limitations only).

Before reusing an independent verdict after a rebase or stack move, run `skills/spec-lfg/scripts/patch-equivalence.cjs --repo <repo> --base <base> --verified-head <verdict-head> --current-head <current-head>`. When the verified and current bases differ, pass `--verified-base <old-base> --current-base <new-base>` instead of `--base`. A result of `equivalent` is patch identity evidence only, with `patch_identity_match: true`, and still requires current checks. `needs-recheck` means only documentation, tests or lint configuration changed and the verdict cannot be reused without a fresh check. `invalidated` means a behavior path changed and the verdict is discarded. Preserve the JSON output as an evidence pointer in the run-local decision ledger.

## Step 9.5 — Common Decision Gate & Step 10 — Finish

Preserve every typed `needs-human` residual and open local `blocked` decision unchanged through shipping/local-only/watch opt-out, rendering under `## Needs your decision` with source groups intact and threads open. Account for every `pending_conversation_actions` condition (push ≠ reply/resolution). If any `needs-human` / local-blocked / unmet conversation condition remains, return `needs-human` / `blocked` / manual-blocker and **omit `<promise>DONE</promise>`**.

When clear: echo any Step 8 `New concepts:` (`New concept introduced: <name> — run spec-explain <name> to go deeper.`), inspect the Step 1 plan for a Product Contract section naming separate future areas (load `references/next-work-handoff.md` only if present; never invoke `spec-handoff` before explicit user acceptance), and emit `<promise>DONE</promise>` disclosing actual terminal state and limitations.
