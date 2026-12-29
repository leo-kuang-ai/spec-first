---
name: spec-lfg
description: "Run the full hands-off engineering pipeline from planning through a green PR. Use only when the current user explicitly requests spec-lfg or selects an option that clearly states it will commit, push, open a PR, and watch CI."
argument-hint: "[feature description or requirements-only plan path] [target-origin:<origin>]"
---

# spec-lfg — Autonomous Engineering Pipeline

**Invocation:** `[feature description or requirements-only plan path] [target-origin:<origin>]`. Remove at most one standalone `target-origin:<origin>` token into `caller_target_origin` (never normalize, guess, or pass to planning; empty/malformed/repeated → `target-origin-invalid`); preserve everything else verbatim in order as `forwarded_arguments` (including absolute plan paths). Resolve every invoked skill name verbatim against the host's available-skills list (exact bare or namespaced entry).

## Admission Before Execution (CRITICAL)

Execute steps **in order**—never skip Step 1 or jump to coding. Before any step runs, the current user must explicitly request `spec-lfg` or select a disclosed handoff option covering commit, push, PR, CI, and one delegated read-only independent code review. A bare natural-language request (`"ship it"`, `"open a PR"`) or `"don't ask me"` is NOT admission: present the full side-effect list once as a single confirmation question and wait.

When admitted, set visible run-local authority facts:
- `commit_authorization: authorized`
- `landing_authorization: authorized`
- `worker_dispatch_authorization: authorized` (for exactly one delegated read-only independent `spec-code-review` in Step 4)
- `authorization_source: current-user-explicit-spec-lfg`
- `tracker_deferral_authorization: authorized | missing` (separate—`authorized` only when explicitly requested)

`mode:pipeline` only selects unattended execution and never grants authority. Missing admission stops before the relevant side effect (`commit_authorization_missing` / `landing_authorization_missing`); degraded/unavailable independent review stops rather than substituting inline review.

## Execution Flow (Read Named Reference Before Each Stage)

Read `references/task-visibility.md` before Step 1 if task tracking is available.

1. **Plan (`references/plan-brief.md`):** invoke `spec-plan` with exact `forwarded_arguments`. Require a written `docs/plans/` implementation-ready code plan (`artifact_readiness: implementation-ready`, `execution: code`); stop on blocked/invalid/non-software/requirements-only. LFG never launches `/goal` directly.
2. **Implement (`references/work-return.md`):** invoke `spec-work` with `mode:return-to-caller <plan-path>`. Only `status: complete` with complete return inventory advances; blocked/failed/missing/unknown stops without retry.
3. **Simplify (`references/review-followup.md`):** invoke `spec-code-review mode:simplify` on branch diff (skip if docs-only or trivial `<10` lines, still read reference). Never commit here.
4. **Independent Review (`references/review-followup.md`):** invoke `spec-code-review mode:agent plan:<plan-path>` with `worker_dispatch_authorization: authorized`, `authorization_source: current-user-explicit-spec-lfg`, `authorization_scope: one delegated read-only independent code review`. Require `status: complete`, null `coverage.dispatch_reason_code`, and independent reviewer coverage beyond `inline-fallback` (else stop before Step 5).
5. **Local Review Fixes (`references/review-followup.md`):** apply eligible current-source-confirmed mechanical fixes, run targeted checks, leave uncommitted until Step 6.5 closes.
6. **Browser Verification (`references/stage-routing.md`):** decide `browser_applicability` (`applicable | not_applicable`); when applicable, require valid `caller_target_origin` and effect authorization before invoking `spec-test-browser mode:pipeline target-origin:<origin>`. Any failed/not-run/indeterminate result or cleanup blocks shipping.
6.5. **Final Working-Tree Verification (`references/stage-routing.md`):** capture `working-tree-fingerprint.cjs`, re-invoke `spec-work mode:return-to-caller <plan-path>` for idempotent full verification, and require fresh summary + matching before/returned/summary/after fingerprints (else `final-verification-stale`).
7. **Residual Handoff & 7.5 Plan Lifecycle (`references/shipping-tail.md`):** run `git remote` once (no remote = terminal `local-only`—commit locally, skip push/PR/CI). Persist residuals (`tracker-defer.md` only if `tracker_deferral_authorization: authorized`, else `no_sink` → PR body or tracked fallback file). Complete plan status via `spec-first internal plan-status complete` when candidate valid and no open decisions.
8. **Commit, Push, PR (`references/shipping-tail.md`):** when a remote exists, invoke `spec-git-landing mode:full-pr mode:pipeline` passing `commit_authorization: authorized`, `landing_authorization: authorized`, `authorization_source: current-user-explicit-spec-lfg`, `authorization_scope: pipeline-owned paths and the current branch PR`.
9. **Bounded PR Watch (`references/shipping-tail.md`, `references/pr-watch-loop.md`):** when an open PR exists, watch review, CI, head, and base currency; after any fix re-enter Step 6.5 before commit/push. `looks-ready` is advisory; rebase/force/history-rewrite stops.
10. **Common Decision Gate & Optional Next-Work Offer (`references/shipping-tail.md`):** emit `<promise>DONE</promise>` ONLY when required verification, durable residual handling, and `needs-human`/local-blocked decision sets are clear; never invoke `spec-handoff` before explicit user acceptance.
