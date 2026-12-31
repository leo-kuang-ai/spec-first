# Test Design, Risk-Triggered Proof, And Cleanup Preservation (On-Demand)

Loaded from `references/feedback-and-tests.md` for test authoring, risk-triggered proof strength, non-leaf system-wide checks, surface verification, and `proof-test:<path>` preservation.

## Proof / Characterization

- Existing failing test on target behavior -> reuse RED directly (no duplicates).
- Stale/wrong contract assertion -> strengthen to observe RED, then edit production code.
- Over-mocked test skipping real chain -> narrow seam so real risk is observable first.
- No coverage -> add minimal focused failing or characterization test (characterization records behavior without endorsing it; update owning tests).
- Unsuitable for automation -> record no-test exception, cause, replacement check, and ceiling pre-mutation.

## Test Doubles, Seams, And Risk-Triggered Proof

- Fail on boundary breaks, survive internal refactors; prefer real entry points over test-only production exports/flags/hooks. Use DAMP and observable state over call counts unless interaction is the contract. Double order: `real implementation -> high-fidelity fake -> stub -> mock` (justify moves right; no observed RED = no TDD claim; mocks bypassing serialization/middleware/callbacks/auth/retries/error translation never prove integration).
- **Risk-triggered proof** (named failure modes/invariants/load-bearing acceptance): distinguish `source mutation` from `mutation testing` (canonical runner recording killed, survivor, error, equivalent mutants); changed-line coverage != behavior proof; separate pre-existing vs new failures; check anti-gaming/false-green paths (vacuous assertions, over-mocking, wrong cwd, proxy checks); record unbound intents honestly without synthetic checks.

## System-Wide, Surface Checks, And Cleanup Preservation

For non-leaf units, confirm callbacks/middleware/observers/generated consumers fire, real chains ran, failures/timeouts/rollbacks leave no orphan rows/files/locks, alternate surfaces stay aligned, and layered retries avoid double execution (skip for pure leaf nodes).

| Surface | Priority feedback | Claim boundary |
| --- | --- | --- |
| `behavior/library` | Unit/contract + real integration | Only executed target paths count as passed. |
| `CLI` | Command, exit code, stdout/stderr, help/smoke | Doc examples != execution. |
| `browser/UI` | Runnable route, critical states, desktop/mobile, console/a11y | No browser = code-level review only. |
| `docs/schema/config` | Parser/schema/render/help/link/diff-shape | Observable artifact check, not fake TDD. |
| `manual-only/external` | Steps, observable signal, owner, limitation | Never claim automated coverage. |

### Preserve Proof Through Cleanup

Before Simplify, carry every evidence-bound test as `proof-test:<path>` (separate from mutation paths) with unit/task, test-only seams/fixtures, command/log refs, and byte hashes. Never weaken proof tests in Simplify (route legitimate repairs to implementation owner); rerun original reproducer, protected proof tests, and final checks after cleanup/review edits.
