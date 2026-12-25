# One-Way Door Evolution Checklist

Load on demand only for `api-contract`, `maintainability`, or inline fallback when either trigger fires:
- **Trigger A (Stage 1b deterministic flags):** `one_way_door_flags` non-empty (`contracts`, `schemas`, `migrations`, `public_api`, `adapters`, `cli_entrypoints`) or `supply_chain_or_release: true`.
- **Trigger B (Stage 2/3 graph-verified topology):** `project-graph` / `code-graph` reveals a new cross-community dependency edge confirmed in reviewed source.

Skip for reversible internal refactors; apply YAGNI.

## Four Irreversible Checks

1. **Forward/backward compatibility:** Do field additions/renames/removals, default changes, or wire-format edits break existing callers, stored artifacts, or older versions? Check version negotiation and consumer tolerance.
2. **Dependency direction:** Does volatile feature logic couple into a stable core, invert layer boundaries, or bypass a module's public facade via cross-community private imports?
3. **Implicit global state & replaceability:** Does the change hard-wire a single host, singleton/env state, or non-swappable provider behind a portable/testable contract?
4. **Mixed-version coexistence, rollout order & rollback cost:** During rolling deploys where N and N+1 serve traffic simultaneously, can older instances deserialize new cache/queue/cookie/JWT payloads? Does startup fail if a required env var/config is read before ops deploys it? Is there a safe kill-switch or rollback without data loss or broken sessions?

## Reporting Boundary

Cite concrete `file:line` evidence and affected consumer/migration invariant (never raise findings from flags or graph edges alone). Route confirmed breaks as P1/P2 (`api-contract`/`maintainability`); log non-blocking coupling trade-offs in `residual_risks` or P3 advisory.
