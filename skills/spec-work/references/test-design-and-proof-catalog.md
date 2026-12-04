# Test Design, Risk-Triggered Proof, And Cleanup Preservation (On-Demand)

Load this reference from `references/feedback-and-tests.md` when authoring new tests, selecting high-risk proof strength (mutation testing, anti-gaming), running cross-layer system-wide checks, or preserving proof tests through a Simplify/refactor pass.

## Proof / Characterization Strategy

| Current situation | Action |
| --- | --- |
| Existing test has failed due to target behavior failure | Directly use this red evidence without adding redundant tests. |
| Existing test covers contract but asserts old/incorrect results | Modify or enhance the test to first observe expected failures, then alter production code. |
| Existing test involves excessive mocking or fails to traverse the real chain | Narrow and restructure test seam; first prove real risks are visible. |
| No test coverage for the target behavior | Add a minimum focused failing test or characterization test. |
| The current task is not suitable for automated testing | Record no-test exception, cause, replacement verification, and coverage limitation before mutation. |

During proof-first work, observe failure before modifying production code. In characterization-first work, baseline means "current behavior observed", not "current behavior correct". Update or strengthen existing owning tests instead of copying parallel assertions.

## Test Double And Seam Catalog

- Tests must fail when declared boundary behavior breaks and stay valid across pure internal refactors. Prefer real entry points without adding test-only production exports, flags, wrappers, or hooks.
- Adhere to DAMP (descriptive and meaningful phrases) so names, setup, and assertions express behavior directly.
- Verify observable state (return values, state transitions, persistence, events, errors) over internal call counts unless the interaction itself is the contract.
- Follow `real implementation -> high-fidelity fake -> stub -> mock`; explain why a more realistic seam is unavailable when using doubles further right.
- No observed RED means no TDD-history claim. A fake/mock bypassing serialization, middleware, callbacks, permissions, retries, or error translation cannot prove end-to-end integration.

## Risk-Triggered Proof Strength Details

Use only when a named failure mode, invariant, or load-bearing acceptance requires stronger counterexamples:
- Distinguish `source mutation` / `behavior-bearing mutation` from `mutation testing` / `mutant`; bind mutation testing to a canonical command/runner recording killed, survivor, error, and equivalent mutants.
- Changed-line coverage shows execution only, not behavior verification.
- Separate pre-existing baseline failures from task-introduced failures honestly without claiming full green.
- Anti-gaming / false-green verification: construct paths where real behavior stays wrong while a weak guard passes (vacuous assertions, excessive mocking, wrong cwd, proxy-only checks).
- Unbound proof intents retain an explicit limitation; never generate synthetic checks.

## System-Wide Check And Verification By Surface

Before unit closeout, check whether callbacks, middleware, observers, event handlers, or generated consumers fire; whether real interaction chains were exercised; whether failures/timeouts/rollbacks leave orphan rows/files/locks; whether alternate surfaces (CLI/API/agent/UI) need parity; and whether multi-layer retry/fallback causes double execution. Skip quickly for leaf nodes with no such seams.

| Surface | Priority feedback | Complete boundary declaration |
| --- | --- | --- |
| behavior/library | focused unit/contract + necessary integration | Only true execution covering the target path counts as passed. |
| CLI | commands, exit code, stdout/stderr contract, help/smoke | Doc examples do not imply execution. |
| browser/UI | runnable route, critical state, desktop/mobile, console/a11y | Without a browser, declare code-level/bounded coverage only. |
| docs/schema/config | parser/schema/render/help/link/diff-shape | Requires observable artifact check, not fake TDD. |
| manual-only/external | clear steps, observable signal, owner, limitation | Must not claim automated coverage. |

## Preserve Proof Through Cleanup

Before a simplify pass, carry the proof set in verification evidence: originating unit/task, exact test paths (new, changed, unchanged), test-only seams/fixtures, command/log refs, and current file bytes/hashes. Pass each proof test as `proof-test:<path>` separately from allowed mutation paths. Preserve tests and seams through cleanup (return legitimate test repairs to the implementation owner and rerun the original symptom; never weaken silently in Simplify). After cleanup/review mutations, rerun the original reproducer, protected proof tests, and final checks against the current tree.
