---
name: autoresearch:evals
description: "Analyze iteration results: trends, plateaus, regressions, recommendations"
argument-hint: "[path/to/results.tsv] [--format text|json|md]"
---

# Autoresearch Evals Protocol

**Args (`$ARGUMENTS`):** Optional TSV path, `--format text|json|md`, `--compare <path>` (v2.2.0 placeholder).

## Discovery & Parsing

1. Use positional path or scan `./` (including v2.0.03 legacy root TSVs) and `autoresearch/*/*-results.tsv`. If ambiguous or missing, ask once via `request_user_input`.
2. Parse `# metric_direction`, header columns (handling missing `timestamp` / `metric_value` / `error_count` v2.0.03 aliases and all v2.0.03 status labels), and data rows.

## Column-Aware Analysis & Output

Activate analysis per detected header columns: `metric` (trend, 3-step plateau, biggest jumps), `delta`, `status` (keep/revert/crash/streaks), `guard`+`guard-metric`, `severity`, `hypothesis`+`status`, `commit` (diff hotspots), `technique`, `dimension` (`X/12`), `candidate_label`+`judge_verdict`, `error_type`, `classification`, `convergence_count`.

Output a concise report (`Key Metrics`, `Trend Analysis`, `Patterns`, `Recommendation`) to console (`30–50` lines), plus `evals-summary.md` (`--format md`) or `evals-summary.json` (`--format json`).

## Mid-Loop Checkpoint Standard (for `--evals`)

- **Adaptive interval:** `floor(max_iterations / 3)` (min `1`; `10` unbounded; override `--evals-interval N`; e.g., `reason:8->2`, `learn:10->3`, `debug/security:15->5`, `fix/scenario:20->6`, `core:25->8`).
- **Format:** 5-line checkpoint block showing start->end, kept ratio, trend, and one-line recommendation; advise early stop on 3 consecutive plateau checkpoints; write `evals-summary.md` at completion.
