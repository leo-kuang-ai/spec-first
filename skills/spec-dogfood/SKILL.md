---
name: spec-dogfood
description: "Hands-off, diff-scoped browser QA of the active branch or PR. Maps changed user flows, runs exact-origin checks through spec-test-browser, applies authorized small fixes with regression tests, and writes docs/dogfood-reports/. Not for UI polish (spec-polish) or code review (spec-code-review)."
disable-model-invocation: true
argument-hint: "[PR number, branch name, or blank for current branch] [--port PORT]"
---

# Dogfood

**Arguments:** `[PR number, branch name, or blank for current branch] [--port PORT]`

Perform diff-scoped QA of user journeys touched by the active PR or non-trunk branch. Delegate ALL browser execution strictly to internal `spec-test-browser` (`mode:pipeline` + exact loopback `target-origin:<origin>` — NEVER invoke browser CLIs directly or use Chrome/MCP browser tools). Route static review to `spec-code-review`, collaborative polish to `spec-polish`, planning to `spec-plan`, and deep root-cause bugs to `spec-debug`.

**Completion bar:** Finalize `docs/dogfood-reports/<YYYY-MM-DD>-<branch-slug>-dogfood.md` against `references/dogfood-report-template.md` with every matrix row `Pass`, `Fixed`, `Skipped`, or terminal `Blocked` (`Blocked (fix authorization)` / `Blocked (needs human verify)` / `Blocked (human decision)` — never silently re-queue), plus separate required automated test suite results (a green browser matrix with a red/missing required suite is NOT ship-ready).

Read `references/phases.md` before Phase 0 (models & flowcharts precede browser work).

## Mutation Authority Boundary

Derive all five run-local facts before checkout, browser plans, or fixes (`branch-selection-is-not-authorization`):
```yaml
branch_mutation_authorization: authorized | missing
browser_effect_authorization: authorized | missing
local_fix_authorization: authorized | missing
commit_authorization: authorized | missing
landing_authorization: authorized | missing
```
- **Browser effects:** Read-only and `ephemeral-local` flows run with synthetic data; `durable-local`, `external`, and `unknown` flows require `browser_effect_authorization: authorized` (`browser_effect_authorization_missing` -> stay blocked outside test plan).
- **Fixes, commits & landing:** Inspection alone never grants `local_fix_authorization` (`fix_authorization_missing`), `commit_authorization` (`commit_authorization_missing` -> leave uncommitted), or `landing_authorization` (never push/open PR). Report updates only authorize `docs/dogfood-reports/` artifact writes.

## Workflow Phases & Skill Reuse (`references/phases.md`)

1. **Scope & isolation (Phase 0):** Strip `--port PORT`, keep PR numeric identity through isolation, refuse trunk target only on branch/blank targets (use `spec-worktree` `isolate` when authorized; handle resume from disk report).
2. **Analyze & map (Phases 1–2):** Diff vs verified PR base or detected trunk (`STRATEGY.md`/`PRODUCT.md`/`VISION.md` personas + acceptance criteria), draw Mermaid `flowchart` journeys, load `references/test-matrix-taxonomy.md`, instantiate report from `references/dogfood-report-template.md`, and track via the host scenario task list.
3. **Serve & run (Phases 3–4):** Start attributed caller-owned dev server cleanly, call `spec-test-browser` `mode:pipeline`, evaluate functional correctness + persona paper cuts, and keep blocked human legs honest.
4. **Fix & report (Phases 5–6):** Small authorized fixes add a regression test (use `spec-debug`, commit via `spec-git-landing` `mode:commit-only` only if authorized, optionally feed novel learnings to `spec-compound`); big/ambiguous trade-offs block for human decision; run required test suite once and finalize report.
