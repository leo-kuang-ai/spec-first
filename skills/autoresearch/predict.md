---
name: autoresearch:predict
description: "5 expert personas debate proposed changes before implementation"
argument-hint: "[Scope: <glob>] [Goal: <text>] [--depth shallow|standard|deep] [--adversarial] [--chain <targets>]"
---

# Autoresearch Predict Protocol

**Args (`$ARGUMENTS`):** `Scope:`/`--scope`, `Goal:`/`--goal`, `Depth:`/`--depth` (`shallow:3p×1r | standard:5p×2r | deep:8p×3r`), `--personas N`, `--rounds N`, `--adversarial`, `--budget N` (def `40`), `--fail-on <severity>`, `--incremental`, `--chain`.

If `Scope` or `Goal` missing, batch-ask Scope/Goal/Depth/Chain via `request_user_input`.

## Workflow

1. **Reconnaissance:** Build file inventory, dependency graph, API surface, data flow, and test map (`--incremental` updates changed files only).
2. **Isolation & Persona Load:** Load `references/predict-personas.md` (`5` default or `--adversarial` hostile set). Run the same two-level capability + authorization check as `references/reason-judge-protocol.md` before isolated dispatch; without authorization or true isolation, execute personas serially in shared context, disclose `persona_isolation: degraded-shared-context`, and never claim independent corroboration.
3. **Analyze & Debate:** Each persona outputs `title`, `severity`, `confidence (0-100%)`, `file:line`, and `recommendation` (`budget / persona_count` max), then cross-examines with counter-evidence across debate rounds.
4. **Consensus, Report & Gate:** Deduplicate by `file:line`+issue, record dissent, enforce an **anti-herd counter-argument** if all agree, rank by `severity * avg_confidence * agreement`, write `summary.md` & `debate.md` in `autoresearch/predict-{YYMMDD}-{HHMM}/`, enforce `--fail-on` CI exit code, and emit `handoff.json` (`source: "predict"`) for `--chain`.
