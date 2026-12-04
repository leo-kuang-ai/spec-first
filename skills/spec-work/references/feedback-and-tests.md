# Feedback And Tests

This reference is the owner of the feedback loop for `spec-work`. It is responsible for the smallest loop, vertical slice, proof/characterization, test discovery, scenario completeness, system-wide check, and replacement evidence when verification cannot be executed. It does not determine the product scope, nor does it turn TDD into a ritual for all tasks.

## Owned

- Choose the smallest observable feedback loop for behavior/CLI/browser/docs-schema/manual-only.
- Determine proof-first, characterization-first, existing-test ownership, and replacement evidence.
- Complement applicable scenarios, verify real cross-layer links, failure/orphan/interface consistency.
- Specify the not-run reason, claim ceiling, and retry boundary.

## Not Owned

- Change acceptance, public contract, architecture owner, task scope, or source/runtime ownership.
- Turn TDD into a fixed ritual for all tasks, or let scripts decide whether semantic coverage is sufficient.
- Run shipping closeout, write work run artifact, authorize commit/landing.

## Trigger

- Before the first behavior-bearing mutation;
- When the current unit's `Execution note` specifies a proof-first, characterization-first, smoke/runtime, or other verification direction;
- task review, simplify, or fix alters the original validation coverage, requiring re-selection or rerun of loop;
- The task requires determining observable evidence sufficient to support the completion of a declaration at the time of assertion.

## Fallback

Pure copywriting, changelog-only, behavior-unchanged, and already has a clear diff-shape check: no need to load full details; perform the narrowest known check and maintain the claim ceiling.

## Smallest Feedback Loop

Before changing behavior, first establish or attempt to observe the smallest loop that can capture the current slice. Priority is not a fixed tool list, but rather "minimal, authentic, reproducible, and capable of proving current risks":

- existing failing test or minimum new failing test;
- characterization test / baseline capture;
- CLI invocation, HTTP/API call, browser interaction, or runnable example;
- trace replay, throwaway harness, property/fuzz loop;
- docs contract, schema validation, help/render check, generated catalog diff, link/path check;
- clear steps, observable signals, and limitations of manual-only surface.

If no available loop exists, record `feedback_loop_not_possible` along with the missing conditions. Continue to allow only the narrowest replacement evidence, and clearly specify what it covers and what it does not cover; do not rephrase "cannot run" as passed.

## Vertical Slices

When behaviors are independent, complete one vertical slice at a time: implement it, run focused checks, and record the documentation or handoff evidence it needs before starting the next slice.

Do not first write all tests, then all implementations, on multiple independent units. This will delay feedback and expand the scope of failure diagnosis. Only when sharing a contract/schema must be established beforehand, or when the dependency graph requires a horizontal foundation, should the common underlying layer be completed first, and feedback be established at the earliest runnable point.

Docs-only, config-only, and generated-catalog tasks use the docs/schema/help/render/diff-shape loop; do not forcibly invent behavior tests.

## Slice Selection

- Default to a vertical slice: implement and verify one independently observable behavior and collect its handoff evidence together.
- A contract-first approach is chosen only when multiple consumers share the same input/output/error contract, and early runnable feedback is not available until the contract is stabilized; after contract stabilization, immediate transition occurs to the consumer's vertical slice.
- When the scenario of maximum loss, maximum uncertainty, or the most difficult-to-rollback assumption determines the subsequent direction, choose risk-first: validate it with the minimal proof/characterization to falsify it, rather than starting with low-risk cleanup.
- Rollback-friendly: Minimize the surface of concurrent behavior and state changes, preserve reversible seam, and ensure that failures before entering the next slice do not leave orphans, duplicate effects, or unpredictable intermediate states.

These three options are semantic judgments, not file type or keyword classifications. Do not build a long-term, generic framework using a contract-first approach, nor equate risk-first with first implementing the most complex solution.

## Proof / Characterization Strategy

During proof-first work, observe failure before changing production code; in characterization-first work, baseline means current behavior is observed (not correct). Update existing owning tests rather than duplicating parallel assertions. Load `references/test-design-and-proof-catalog.md` for the full situation-to-action table.

## Test Design Quality

- DAMP: names, setup, and assertions should directly express behavior and business states; verify state over interaction (assert observable return values/state transitions; only when the interaction itself constitutes the contract should number of calls or call order be primary proof).
- Test double order: `real implementation -> high-fidelity fake -> stub -> mock`; a fake/mock that bypasses serialization, middleware, callback, permission, retry, or error translation cannot serve as valid proof of end-to-end integration.
- No observed RED means no TDD-history claim: only run-local evidence prior to a production change establishes RED/TDD history. Load `references/test-design-and-proof-catalog.md` for full seam and characterization tables.

## Risk-Triggered Proof Strength

Apply only when a named failure mode, invariant, or load-bearing acceptance requires stronger counterexamples (load `references/test-design-and-proof-catalog.md` for full rules):
- Distinguish `source mutation` from `mutation testing`; bind mutation testing to a canonical command identity recording killed, equivalent mutant, survivor, and error counts.
- Changed-line coverage does not necessarily prove behavior; separate pre-existing baseline failures from task-introduced failures; guard against anti-gaming / false-green checks without generating synthetic checks.

## Test Discovery

Before modifying the implementation file:

1. Start with the test files and scenarios declared in the plan/task;
2. Search for existing tests corresponding to import/reference/naming;
3. Reverse-lookup by assertion target: search within the test directory for files touched in the current test (e.g., `rg -l "<touched-path>" tests/`), identifying repository contract tests that assert on these files via path or byte-level assertions—governance, byte-budget, ordering, and projection contracts typically do not import the target files, so import or naming-based searches may fail to detect them; test suites that match are included in the current check selection.
4. Find integration/contract/smoke tests on cross-layer links;
5. Should old tests be updated or deleted when confirming deletion or change of behavior?
6. Expand search only when current source is insufficient; do not conduct unbounded archaeology for the sake of completeness.

## Scenario Completeness

For feature-bearing units, supplement only with applicable categories, not by padding to meet scene quantity:

| Category | When is it applicable? | From where is it derived? |
| --- | --- | --- |
| happy path | All feature-bearing unit | Goal, Approach, Actual input/output contract. |
| edge/boundary | input, state, concurrency, pagination, ordering, or lifecycle boundaries | boundary values, empty/nil, repetition/concurrency, state transitions |
| error/failure | has validation, authorization, external calls, I/O, retry/fallback | invalid input, deny path, downstream failure, timeout, partial failure. |
| integration | Cross callback/middleware/service/provider/source-runtime seam | True end-to-end call chains, avoiding mocking all interacting layers. |

When plan scenarios are overly generalized, supplement them with source/contract information from the current unit; if such supplementation alters acceptance or the public contract, halt and return the plan/task owner—no new WHAT is to be invented during the work phase.

For independent guards against the same root cause, each test case must catch a failure of its corresponding guard in isolation. Keep the failing inputs, observed results, and limitations of the isolated checks so the cases can be replayed on the final tree.

## System-Wide Check, Surface Verification, And Cleanup Preservation

Before closing non-leaf units, running a Simplify pass (`proof-test:<path>`), or selecting surface-specific checks (CLI, UI, docs/schema, manual-only), load `references/test-design-and-proof-catalog.md`.

## Not-Run And Replacement Evidence

- dry-run / schedulable but not executed -> `not-run` + `schedulable`;
- missing tool -> `not-run` + `missing_dependency` + `missing_tools`;
- unavailable environment/data/credential -> record specific reason, do not use vague "environment issue";
- replacement evidence must specify proof surface, source/log/artifact reference, and limitations;
- If required verification cannot run and no adequate replacement evidence exists, the unit is incomplete. Missing optional evidence limits only the corresponding claim.

Fallback is the tightest known verification, not zero-knowledge verification. Returns a bounded conclusion when system-wide coverage cannot be verified, without claiming full coverage.

## Ownership Boundary

Scripts can record commands, exit code, paths, hash, schema results, and reason_code; the LLM determines which checks and scenarios are semantically sufficient, and whether replacement evidence is adequate to support the current claim. Do not let scripts replace test design, nor let natural language assertions pretend to be script facts.
