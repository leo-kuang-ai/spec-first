---
name: autoresearch:scenario
description: "Generate edge cases across 12 dimensions from a seed scenario"
argument-hint: "[Scenario: <text>] [Domain: <type>] [Scope: <glob>] [Iterations: N] [--depth <level>] [--focus <area>] [--evals]"
---

# Autoresearch Scenario Protocol

**Args (`$ARGUMENTS`):** `Scenario:`, `Domain:`/`--domain`, `Scope:`/`--scope`, `Focus:`/`--focus`, `--depth` (`shallow:10|standard:20|deep:40+`), `--format` (`markdown|json|gherkin`), `Iterations:` (def `20`), `--evals`, `--chain`.

If `Scenario` or `Domain` missing, batch-ask via `request_user_input`. Create `autoresearch/scenario-{YYMMDD}-{HHMM}/scenario-results.tsv` (`iteration\ttimestamp\tscenario\tdimension\tclassification\tseverity\tdescription`, no `metric_direction`).

## 12 Dimensions & Loop

Cycle through all 12 dimensions (`Happy path`, `Validation`, `Permissions`, `Concurrency`, `State`, `Scale`, `Failure`, `Security`, `Integration`, `Data`, `UX`, `Recovery` — prioritizing `--focus`):
1. Generate 3–5 specific scenarios (`title`, `dimension`, `classification: new|extension|duplicate`, `severity: critical|high|medium|low`, `description`).
2. Log `new`/`extension` rows only; skip `duplicate`.
3. Mark a dimension saturated after 3 consecutive duplicate-only passes; exit early when all 12 saturate.
4. Emit `--evals` checkpoints, write `scenarios.md` and `edge-cases.md`, and emit `handoff.json` (`source: "scenario"`) before `--chain`.
