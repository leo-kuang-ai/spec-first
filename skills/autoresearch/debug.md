---
name: autoresearch:debug
description: "Hunt bugs with scientific method: hypothesize, test, falsify, repeat"
argument-hint: "[Scope: <glob>] [Symptom: <text>] [Iterations: N] [--fix] [--evals]"
---

# Autoresearch Debug Protocol

**Args (`$ARGUMENTS`):** `Scope:`/`--scope`, `Symptom:`/`--symptom`, `Iterations:`/`--iterations` (default `15` or `unlimited`), `--fix` (`--chain fix`), `--severity`, `--technique`, `--evals`, `--evals-interval N`, `--chain`.

If both `Scope` and `Symptom` are missing, run a read-only test/lint/typecheck auto-scan, then collect issue, scope, depth (`5/15/30+/unlimited`), and post-find action via one batched `request_user_input`.

## Techniques & Baseline

Choose the best falsification lens (`Binary search`, `Differential`, `Minimal reproduction`, `Trace`, `Pattern search`, `Working backwards`), create `autoresearch/debug-{YYMMDD}-{HHMM}/`, and write TSV:
`# metric_direction: higher_is_better\niteration\ttimestamp\thypothesis\tstatus\ttechnique\tevidence\tfile_line` (metric = confirmed findings).

## Scientific Loop & Checkpoints

1. Review prior TSV vectors; stop early if no untested hypotheses remain.
2. Form ONE distinct falsifiable hypothesis (`"I hypothesize that {X} because {evidence}. Test by {Y}."`).
3. Inspect code, logs, or targeted tests with `file:line` citations.
4. Classify `confirmed`, `disproven`, or `inconclusive` and log to TSV.
5. With `--evals`, print checkpoint every `floor(max_iterations / 3)` (def `10` if unbounded) and recommend stop after 3 flat checkpoints (`evals-summary.md` at exit).

## Summary & Handoff

Print tested/confirmed/disproven/inconclusive counts plus all confirmed bugs (`severity` + `file:line`). Write `handoff.json` (`version: "2.1.0"`, `source: "debug"`, `status`, `results_tsv`, `findings`, `config`) with strict routing shapes: `unresolved_count` (integer; `0` when none unfixed) and `untested_gaps` (array of strings; `[]` when none). Chain `--fix` or `--chain` targets (propagating `--evals`).
