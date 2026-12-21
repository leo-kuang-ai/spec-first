# One-Way Door Evolution Checklist

Load on demand only for `api-contract`, `maintainability`, or inline fallback when either trigger fires:
- **Trigger A (Stage 1b deterministic path flags):** `one_way_door_flags` is non-empty (`contracts`, `schemas`, `migrations`, `public_api`, `adapters`, `cli_entrypoints`) or `supply_chain_or_release` is `true`.
- **Trigger B (Stage 2/3 graph-verified topology):** `project-graph` / `code-graph` exploration identifies a new cross-community dependency edge confirmed in reviewed source.

Skip this checklist for reversible internal refactors; apply YAGNI and avoid speculative abstraction.

## Irreversible Dimensions (4 Checks)

1. **Forward / backward compatibility.** Do field additions, renames, removals, default changes, or wire-format edits break existing callers, stored artifacts, or older versions? Check version negotiation, optional defaults, and consumer tolerance.
2. **Dependency direction.** Does the change couple volatile feature logic into a stable core, invert layer boundaries, or bypass a module's public facade via cross-community private imports?
3. **Implicit global state and replaceability.** Does the change hard-wire a single host, singleton/env global state, or non-swappable provider behind a contract that must remain portable or testable?
4. **Mixed-version coexistence, rollout order, and rollback cost.** During rolling deploys where N and N+1 serve traffic simultaneously, can older instances deserialize new Redis/queue/cookie/JWT payloads? Does code crash on startup if a new required env var/config is read before ops deploys it? Is there a safe kill-switch or rollback path without data loss or breaking in-flight sessions?

## Reporting Boundary

- Every finding must cite concrete `file:line` source evidence and the affected consumer or migration invariant; never raise findings from path flags or graph edges alone.
- Route confirmed breaking contract/migration risks as P1/P2 findings (`api-contract` / `maintainability`); record non-blocking long-term coupling trade-offs in `residual_risks` or P3 advisory.
