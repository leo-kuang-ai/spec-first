# Spec Optimize Usage Guide

Use `spec-optimize` when multiple candidate variants exist, a repeatable measurement harness can score them, and the best change is unknown upfront.

## Good Fits vs Alternatives

- **Use `spec-optimize`:** Tuning latency/memory/batch/concurrency configs, search/ranking/clustering quality (with LLM-as-judge), or prompt token/quality trade-offs.
- **Not a fit:** Known single fixes (`spec-work`), bug diagnosis without a loop (`spec-debug`), or unmeasurable subjective tasks.
- **vs `autoresearch`:** Choose `spec-optimize` for `optimize-spec-schema.yaml` validation, paired/repeat/ladder statistics, holdout separation, LLM-judge batching, and `mode:measurement-only` v2 calibration.

## Quick Start Defaults

Start serial and cheap: `references/example-hard-spec.yaml` or `references/example-judge-spec.yaml` (or `references/example-expensive-benchmark-spec.yaml` for ladder/censor runs), explicit `scope.mutable` / `scope.immutable`, `execution.mode: serial`, `execution.max_concurrent: 1`, `stopping.max_iterations: 4`, `stopping.max_hours: 1` (plus `sample_size: 10`, `batch_size: 5`, `max_total_cost_usd: 5` for judge specs). Run `mode:measurement-only` first when harness stability is unproven.
