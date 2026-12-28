# Phase 0.3–1.7: Learnings, Run Identity, Measurement Envelope & Baseline Gate

Read after saving `spec.yaml`. Phase 1 is a **HARD GATE** requiring explicit baseline and parallel approval before Phase 2. Set `SKILL_DIR` inline on every script call (bare `scripts/<name>` does not resolve from the project root).

## 0.3–1.1 Prior Learnings, Branch Identity & Clean-Tree Gate

1. **Prior learnings (`0.3`):** Search via `references/agents/learnings-researcher.md` (generic subagent only under the Dispatch boundary; otherwise bounded inline search).
2. **Run identity (`0.4–0.5`):** Check `git rev-parse --verify "optimize/<spec-name>"` AND `.spec-first/workflows/spec-optimize/<spec-name>/experiment-log.yaml` independently. If existing, ask **Resume** (read all state + `<worktree>/result.yaml` markers from disk; preserve spec/baseline) vs **Fresh start** (preserve old branch/ledger and pick a distinct `<spec-name>`). Otherwise create branch `optimize/<spec-name>` and `.spec-first/workflows/spec-optimize/<spec-name>/`.
3. **Clean-tree gate (`1.1`):** Check `git status --porcelain` against `scope.mutable` and `scope.immutable`; stop until dirty in-scope files are committed or stashed.

## 1.2 Measurement Execution Authorization & Harness Validation

Freeze and obtain explicit authorization for this envelope BEFORE invoking `scripts/measure.sh`, any smoke/confirm command, or parallel probes (`measurement_execution_authorization_missing` otherwise; re-authorize on any field change):
```yaml
measurement_execution_authorization: authorized | missing
measurement_command: <exact spec command>
measurement_working_directory: <resolved absolute cwd>
measurement_environment_names: [<inherited/overlaid names incl. SPEC_OPTIMIZE_CENSOR_AFTER; never secret values>]
measurement_expected_effects: [read-only | writes-project-files | writes-local-state | network | other]
```

Run once via `"<loaded-skill-dir>/scripts/measure.sh" "<measurement.command>" <timeout_seconds> "<measurement.working_directory or .>"`, confirm degenerate gate + diagnostic metric JSON keys (or build harness under `scope.immutable` with user review), and verify refutation checks against empty/constant trivial shortcuts (recording `not-run` cleanly if missing). Keep holdout datasets, items, and seeds disjoint inside `scope.immutable`.

## 1.3–1.7 Baseline, Readiness Probes, CP-1 & Approval Gate

1. **Node runtime check:** Verify working `node`/`nodejs` for `scripts/decide.cjs` (never guess numeric comparisons).
2. **Baseline (`1.3`):** Execute the full configured count (`repeat_count` default `5`, or `ladder` `confirmation_repeats >= exploratory_pairs`), validate positive integer counts without silent repair, preserve ordered sample arrays (`metrics.<obj>: {aggregate, samples}`, `judge`, `gates`, `diagnostics`, source identity), and score `judge` via isolated authorized judges only (block Phase 1 if unavailable — never score inline). Record holdout confirmation only after candidate selection (`next_measurement: holdout`, under its own authorization envelope).
3. **Probes (`1.4–1.5`):** Run `scripts/parallel-probe.sh "<project_directory>" "<measurement.command>" "<measurement.working_directory>" <shared_files...>` via `<loaded-skill-dir>` (unavailable paths force `serial` with `scope_unavailable`), and `scripts/experiment-worktree.sh count` (warn if `count + max_concurrent > 12`).
4. **CP-1 & Gate (`1.6–1.7`):** Write and verify `experiment-log.yaml` (`baseline`, `best` seeded at `iteration: 0`, `experiments: []`), then present metrics, log path, parallel readiness, clean-tree check, worktree count, judge cap (requiring explicit approval if `max_total_cost_usd` is uncapped), and holdout limits for explicit approval (`Proceed` | `Adjust spec` [empty backlog/experiments only] | `Fix issues`). Re-read spec and baseline from disk after approval.
