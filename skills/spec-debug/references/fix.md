# Fix and Regression Test Contract

Read before Phase 2 recommendations or Phase 3 edits (`SKILL.md` owns branch safety, scope, and Phase 4 tail). Applies only to confirmed defects — defer deliberate behavior reversals (divergent cases) for owner decision.

## Test-First Repair Loop

1. **Home the regression:** Follow root/scoped `AGENTS.md`/`CLAUDE.md`. Reuse a failing test, fix an owning test's wrong expectation, or narrowly strengthen an over-mocked test before adding a minimal focused test.
2. **Missing seam:** Never write a shallow green-washing test. If no seam hits the real trigger chain, record the missing seam, impact, repeatable replacement check, and coverage gap; use the original symptom check for before/after proof (never waives verification). Otherwise require a red-to-green test whose failure explains the bug.
3. **Confirm RED:** Verify the test/replacement check fails on the root cause, not setup.
4. **Minimal edit:** Fix only the root cause, one variable at a time — no drive-by refactors, formatting, or unrelated cleanup.
5. **Confirm GREEN & clean up:** Pass the regression test, rerun Phase 1's **original** reproducer when locally runnable (if not, leave pending for caller — future CI or unrelated green checks never substitute), remove all temporary instrumentation (shared marker grep), then run the broader regression suite.
6. **Self-review & evidence:** Inspect every changed line for edge cases/regressions. Retain command, `ran`, exit code, status, required/missing tools, reason code, and secret-stripped log for steps 3 and 5 (provisional until Phase 4 finishes).

## Invalidation, Recurrence & Defense-in-Depth

- **Failed fix:** Return to Phase 2, invalidate the hypothesis with disproving evidence, and form a new grounded theory. Three failed attempts trigger Smart Escalation (`references/triage-and-escalation-details.md`) — never retry theory variants.
- **Impact & guards:** Check related signatures, entry points, and consumers; fix recurrences only within authorized ownership and hand off others with evidence. Prove each independent guard fails when absent alone (isolated copy if needed); record inseparable guards and limits.
- **Defense-in-depth & post-mortem:** If the pattern spans `>= 3` other files or is catastrophic in production, load `references/defense-in-depth.md` (structural prevention first) and analyze escape causes for Phase 4 learning capture.
