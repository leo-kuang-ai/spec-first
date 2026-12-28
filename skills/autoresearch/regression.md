---
name: autoresearch:regression
description: "Layered regression stability gate: capture baseline behavior on the base ref, diff the candidate, verdict STABLE/UNSTABLE before you push"
argument-hint: "[Base: <ref>] [Scope: <glob>] [--select auto|full|affected] [--samples N] [--noise-band %] [--matrix] [--max-runs N] [--baseline-cache] [Baseline: <prebuilt-ref>] [--probe|--no-probe|--probe deep] [--predict --reason --debug --fix --fix-cycles N --evals --evals-interval N --chain]"
---

# Autoresearch Regression Protocol

**Args (`$ARGUMENTS`):** `Base:`/`--base` (default `git merge-base HEAD main` else `main`/`master`), `Scope:`/`--scope`, `--select auto|full|affected` (def `auto`), `--samples N` (def `7`), `--noise-band %` (def `5%`), `--matrix` (off), `--max-runs N` (def `200`), `--baseline-cache` (on), `Baseline: <prebuilt-ref>`, `--probe` (def) | `--probe deep` | `--no-probe`, `--predict`, `--reason`, `--debug`, `--fix`, `--fix-cycles N`, `--evals`, `--evals-interval N`, `--chain <targets>`, `Iterations:`. Set `SKILL_DIR` inline to the loaded `autoresearch` skill directory when calling bundled scripts.

A regression is a **green->red transition ONLY**. Never gate on `red->red`, `absent->red`, or `flake->red`.

## Setup & Baseline Capture

1. Auto-detect verify commands (`package.json`, `Makefile`, `nx`, migrations, bench/snapshot/size scripts). Confirm via one batched call to the host's blocking question tool; auto-skip in CI / no-TTY / `--mode autonomous` / complete config / chained handoff.
2. Unless `Baseline: <prebuilt-ref>` is given, run `git worktree add --detach <full-sha>` into `baseline/<full-sha>/` (reuse via `--baseline-cache`), init submodules + lockfile deps, and match per-dim setup tiers (`api-contract`: file-diff; `functional`/`integration-e2e`/`data-migration`: full env). Clean up worktrees (`remove` + `prune`) on exit or crash; warn on index locks.

## Classification & 8-Dimension Registry

Match baseline vs candidate units by **test-id first, then path** (`regression-eligible` = gated; `pre-existing`, `new-coverage`, `flaky`, `baseline-unavailable` = excluded from HARD failure; print detection prob `1 - (1 - p)^n`).
- **HARD:** `functional` (green-set diff), `api-contract` (schema/export breaking diff), `data-migration` (opt-in; allowlist DB URL strictly by anchored host `localhost`/`127.0.0.1`/service name or DB `_test`/`_ci` suffix — never bare substring — plus explicit confirm; missing down-migration is forward-only advisory), `integration-e2e`.
- **SCORE (weights):** `flakiness` (`0.30`), `performance` (`0.30`; independent process launches per sample, warmups discarded, Mann-Whitney U + `max(noise-band%, k*stdev)` with `k=2`), `resource` (`0.20`), `visual-ui` (`0.20`; legacy `visual`).

`--select auto` (`jest --findRelatedTests` / `nx affected`) is static-import best-effort; name the mapper/blind-spot caveat (`--select full` for high stakes). Warn/confirm if projected `dims * axes * samples * matrix_cells > --max-runs`.

## Differential Loop, Verdict, Hunter & Fix

Run per `(dim, axis, run)` (`diff` default, `repeat N×`, `full`, `matrix`), logging rows to `autoresearch/regression-{YYMMDD}-{HHMM}/regression-results.tsv` (`-r2/` suffix on collision) with exact header:
`# metric_direction: higher_is_better`
`iteration\ttimestamp\tdimension\taxis\ttier\tclassification\tbaseline\tcandidate\tdelta\tregressed\tsubscore\tseverity\tstatus\tfile_line\tdescription`

- **Verdict (`bash "<loaded-skill-dir>/scripts/score-regression.sh" verdict <results.tsv>`):** Any eligible HARD regression -> `UNSTABLE` (`exit 1`); missing baseline -> `BASELINE_UNAVAILABLE` (`exit 1`); malformed TSV/bounds -> `INVALID_INPUT` (`exit 2`, no verdict); else `STABLE` (`exit 0`) iff `stability_score >= 95` (or `REG_THRESHOLD` in `0..100`, renormalized weights). List unassessed HARD dims separately.
- **Hunter & `--fix`:** Bisect HARD regressions via `debug` ONLY on **3/3 reproduction**. `--fix` allows up to 3 cycles (`--fix-cycles N`), stopping if blocking set fails to strictly shrink; final re-gate runs full battery.
- **Outputs & Handoff:** Write `stability-report.md`, `dimensions/<dim>.md`, `evals-summary.md` (`--evals`), and `handoff.json` (`version: "2.1.0"`, `source: "regression"`, family `status`, `verdict: STABLE|UNSTABLE|BASELINE_UNAVAILABLE`, `regression_state: REGRESSION_FOUND|REGRESSION_FIXED|none`, `results_tsv`, `findings`, `config`). `STABLE` never authorizes deploy without explicit approval.
