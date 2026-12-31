---
name: autoresearch:security
description: "STRIDE + OWASP security audit with red-team adversarial personas"
argument-hint: "[Scope: <glob>] [Focus: <area>] [Iterations: N] [--diff] [--fix] [--fail-on <severity>] [--evals]"
---

# Autoresearch Security Protocol

**Args (`$ARGUMENTS`):** `Scope:`/`--scope`, `Focus:`, `Depth:`/`--depth` (`quick:5|standard:15|deep:30+`), `Iterations:` (def `15`), `--diff`, `--fix`, `--fail-on <severity>`, `--evals`, `--chain`.

If `Scope` missing and no `--diff`, scout stack/routes and batch-ask via `request_user_input`. Load `references/security-checklist.md`.

## Threat Setup & Attack Loop

1. **Setup:** Inventory deps, secrets templates, infra, API routes, trust boundaries, DB assets, and CI pipelines; write `overview.md`, `threat-model.md`, `attack-surface-map.md`, and TSV inside `autoresearch/security-{YYMMDD}-{HHMM}/` with header:
   `# metric_direction: higher_is_better`
   `iteration\ttimestamp\tfinding\tseverity\towasp\tstride\tevidence\tfile_line`
2. **Loop (`1..max_iterations`):** Pick untested OWASP A01–A10 / STRIDE vector -> rotate red-team persona (`Security Adversary`, `Supply Chain`, `Insider Threat`, `Infra Attacker`) -> verify concrete `file:line` exploit path (no unverified theory) -> log finding (`Critical|High|Medium|Low|Info`) and print coverage every 5 iterations. Composite score = `(owasp_tested/10)*50 + (stride_tested/6)*30 + min(findings, 20)`.
3. **Wrap-Up:** Write `findings.md`, `owasp-coverage.md`, `recommendations.md`, `evals-summary.md` (`--evals`), run `--fix` / `--fail-on` gates, and emit `handoff.json` (`source: "security"`) before `--chain`.
