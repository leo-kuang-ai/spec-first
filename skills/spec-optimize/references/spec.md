# Phase 0: Input Classification and Optimization Spec

Classify input first (`CP-0`): `.yaml`/`.yml` spec path, natural-language optimization goal, or non-optimization work (unstable bug/fix requests must route out explicitly to `spec-debug` or `spec-work` and stop).

## Validation & Spec Construction

- Parse YAML natively; validate against **every** rule in `validation_rules` of `references/optimize-spec-schema.yaml` (single source of truth; do not rely on a remembered subset), including exclusive-resource serial execution, singleton-rubric requirements, uncapped judge spend approval, high-throughput approval, and stopping criteria. Apply the Quick Start defaults plus `stopping.plateau_iterations: 3` and `max_runner_up_merges_per_batch: 0` when confirming baseline defaults.
- Use `references/example-hard-spec.yaml` for objective scalars (`type: hard`), `references/example-judge-spec.yaml` when semantic quality could be gamed (`type: judge` + cheap `metric.degenerate_gates` + diagnostics + stratified/singleton sampling and 1–5 rubric), and `references/example-expensive-benchmark-spec.yaml` for `measurement.stability.mode: ladder` (declaring `smoke`, `exploratory_pairs`, `confirmation_repeats`, futility bounds). Use `references/agents/repo-research-analyst.md` and `references/agents/learnings-researcher.md` when scoping.
- Define required vs secondary `metric.objectives`, explicit `scope.mutable` / `scope.immutable`, `measurement.command`, `execution.{mode,max_concurrent}`, and `stopping.{max_iterations,max_hours,plateau_iterations}` (first-run defaults: `serial`, `max_concurrent: 1`, `max_iterations: 4`, `max_hours: 1`; judge: `sample_size: 10`, `batch_size: 5`, `max_total_cost_usd: 5`).
- Freeze disjoint selection vs holdout item/command identities in `scope.immutable` (without holdout, limit claims to selection only).
- Save to `.spec-first/workflows/spec-optimize/<spec-name>/spec.yaml` and obtain user approval before Phase 1.
