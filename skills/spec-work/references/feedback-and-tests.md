# Feedback And Tests

Read before behavior mutation, when an `Execution note` specifies proof/characterization/runtime checks, when simplify/review/fixes alter coverage, or before coverage claims. Pure copywriting/changelog/mechanical edits run the narrowest obvious check and keep the claim ceiling.

## 1. Smallest Loop & Slicing

Before changing behavior, establish the minimal authentic, reproducible loop proving risk: failing/new test, characterization baseline, CLI/HTTP/API/browser call, trace/harness/property check, docs/schema/render/link/diff check, or explicit manual-only steps/signals. If impossible, record `feedback_loop_not_possible` + missing conditions and use only the narrowest replacement evidence (never call unrun passed).
- **Vertical slice (default):** Complete, verify, and capture handoff evidence for one independent behavior at a time; never batch all tests then all code across independent units. Docs/config/catalog use artifact/schema/diff loops.
- **Contract-first:** Only when shared I/O/error contracts across consumers block runnable feedback; switch to consumer vertical slices once stabilized (no speculative generic frameworks).
- **Risk-first:** Falsify the highest-loss, highest-uncertainty, or hardest-to-rollback assumption first with minimal proof/characterization; keep concurrent changes rollback-friendly with no orphans or duplicate effects.

## 2. Proof, Test Design, And Discovery

- Observe RED before production edits in proof-first work; characterization records observed behavior (not correctness); update owning tests rather than duplicating assertions. Follow DAMP and state-over-interaction (`real implementation -> high-fidelity fake -> stub -> mock`; mocks bypassing serialization/middleware/callbacks/auth/retries/error translation never prove integration; no observed RED = no TDD-history claim).
- **Risk-triggered proof** (named failure mode/invariant/load-bearing acceptance only): distinguish `source mutation` from `mutation testing` (canonical command with killed/equivalent/survivor/error counts); changed-line coverage != behavior proof; separate pre-existing vs new failures; guard anti-gaming/false-green without synthetic checks.
- Load `references/test-design-and-proof-catalog.md` for full situation tables, seams, surface verification, non-leaf system-wide checks, and `proof-test:<path>` cleanup preservation.
- **Test discovery (before editing):** (1) plan/task-declared tests & scenarios; (2) import/reference/name matches; (3) Reverse-lookup by assertion target: search within the test directory for files touched in the current test (e.g., `rg -l "<touched-path>" tests/`), identifying repository contract tests that assert on these files via path or byte-level assertions—governance, byte-budget, ordering, and projection contracts typically do not import the target files, so import or naming-based searches may fail to detect them; test suites that match are included in the current check selection; (4) cross-layer integration/contract/smoke tests; (5) old tests to update/delete; (6) stop once current source suffices.

## 3. Scenarios, Not-Run Ceilings, And Ownership

Supplement only applicable categories (halt and return to plan/task owner if acceptance/public contract changes): `happy path` (I/O contract), `edge/boundary` (empty/nil/limits/concurrency/transitions), `error/failure` (invalid input/deny/timeout/partial failure), `integration` (real cross-layer chain). For independent guards against one root cause, each test must catch its guard's failure in isolation; keep failing inputs/results for final-tree replay.

- `not-run` + `schedulable` (dry-run/unexecuted); `not-run` + `missing_dependency` + `missing_tools` (missing tool); concrete env/data/credential cause (never vague "environment issue"). Replacement evidence names proof surface, ref, and limitations; missing required verification without adequate replacement keeps the unit incomplete.
- Scripts record commands, exit codes, paths, hashes, schemas, and `reason_code`; LLMs judge semantic coverage and replacement adequacy.
