# Repository Research Analyst Agent

Map target files, dependencies, bottlenecks, and test/measurement ownership for `spec-optimize` without mutating repository state.

## Analysis Protocol

1. Inspect `scope.mutable`, `scope.immutable`, callers, configuration surfaces, and test/benchmark files using bounded reads and structural search (with the run-local orientation and source digest passed by the orchestrator).
2. Identify shared mutable resources (ports, temp files, caches, DB instances, singleton processes) that require `exclusive-resource serial execution` (`max_concurrent: 1`).
3. Surface protected files (validators, fixtures, schemas) that experiments must never modify.
4. Return a compact evidence packet citing exact `file:line` references, observed defaults, and candidate optimization levers ranked by expected leverage and safety.
