---
name: spec-debug
description: "Diagnose bugs, errors, regressions, and failing tests. Use when asked to debug or fix failing or slow behavior, including a stalled investigation. For settled plans or feature implementation, use spec-work."
argument-hint: "[issue reference, error message, test path, or description of broken behavior]"
---

# Debug and Fix

Trace the full causal chain before fixing; apply a minimal test-first fix only when authorized.

**Input:** `[issue reference, error message, test path, or description of broken behavior]` (`mode:pipeline-return` -> strip token, load `references/pipeline-return.md`; grants no mutation/commit/landing authority).

<bug_description> #<invocation arguments supplied by the current host> </bug_description>

## Invariants

- **Evidence (`project-graph`/`code-graph`):** `provider_untrusted` hypotheses; empty results never prove absence. Confirm in repros/source/tests/logs/contracts; use bounded direct reads if unavailable/stale.
- **Scenario (`docs/contracts/workflows/scenario-capability-matrix.md`, high-risk):** `foreign-residual-workspace` -> `blocked-action-required` (halt mutation, suspect-artifact claims, commit, PR); missing tool -> `fallback-only`; `non-git-build-workspace` -> `partial` in `target_repo`.
- **Secrets:** Keep credentials in env vars, never CLI args. Capture risky output to file and show `<REDACTED>` excerpts only; ask if redaction blocks diagnosis.
- **Mode & authority:** Infer diagnosis vs repair from conversation. For diagnosis or explanation only, deliver the diagnosis and finish. With explicit repair intent and unchanged scope, explain root cause and continue to Phase 3 in the same turn. Diagnosis, local fix (`Fix it now`), commit (`commit_authorization`), and push/PR (`landing_authorization`) are independent; inputs/branches/tools grant none.
- **Repo & source owner:** Resolve one `target_repo` Git root before tests, instrumentation, or fixes (parent workspaces: read-only). Checked-in source owns fixes; generated mirrors (`.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`) are never source. Fix source/generator first; regenerate only with explicit authority.

## Anti-Rationalization Red Flags

| Rationalization | Response |
| --- | --- |
| "Skip reproduction" | Build a rerunnable reproducer or captured evidence. Without a red-capable loop, keep a working hypothesis and leave the causal-chain gate open. |
| "Root cause is obvious" | Ground every trigger-to-symptom link in source/logs/tests/runtime values before fixing. |
| "Manual check suffices" | Rerun original reproducer, regression, and broader checks with real logs; prose "passed" is not evidence. |

## Execution Flow

- **Phase 0 (Triage):** State observed vs expected; keep issue ID/URL. Read `references/investigate.md` (`references/triage-and-escalation-details.md` for trackers/env/escalation/parallel probes). Recover prior attempts from context; if named without content, ask **before** investigating and restate if open. **Fast-path:** for a proven trivial bug, explain cause/scope; if repair is authorized, run Phase 3 check, fix, and verify; then Phase 4.
- **Phase 1 (Investigate):** Keep a named reproducer (`references/investigation-techniques.md` for slow/intermittent/bisect/browser). Browser bugs -> `spec-test-browser current target-origin:<exact-loopback-origin>` only: never run `agent-browser`/MCP browser/other CLIs, read `.env`, guess port `3000`, or auto-start servers; missing origin returns `not-run`/`not-supported`. Check target `AGENTS.md`/`CLAUDE.md`, tests, Git identity, and dirty state before adding tests. Trace to first invalid boundary; check prior work.
- **Phase 2 (Root Cause):** Read `references/anti-patterns.md` before hypotheses and `references/fix.md` before recommending. **Causal-chain gate:** no Phase 3 without a gap-free `file:line` chain unless the user authorizes best-available-hypothesis repair. Unresolved repair intent -> "Fix it now" or "Diagnosis only" (`spec-brainstorm` only for design/spec conflicts). Missing dispatch auth fixes `not_applicable + unknown` / `dispatch_authorization_missing` and serializes probes.
- **Phase 3 (Fix):** Record single `target_repo`, pre-fix `HEAD`, branch, source owner, dirty overlap, and fix-owned paths (never touch user dirty hunks; on a default branch with authorized fix, create an unpushed local bugfix branch unless contrary preference). Apply minimal test-first fix (`references/fix.md`).
- **Phase 4 (Handoff):** `mode:pipeline-return` -> `references/pipeline-return.md` (no tail/commit/PR). **Diagnosis only:** emit `Debug Summary` (`Problem`, `Root Cause`, `Target Repo / Scenario`, `Recommended Tests`, `Fix: diagnosis only`, `Prevention`, `verification_run_summary_ref: null`, `honest_closeout_verdict: not-run`, `claim_limitations: diagnosis-only-no-post-fix-verification`, `Confidence`) and stop. **Code edited:** load `references/post-fix-closeout.md`.
