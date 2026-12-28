---
name: autoresearch:probe
description: "8 personas interrogate requirements until constraints saturate"
argument-hint: "[Topic: <text>] [Scope: <glob>] [--depth shallow|standard|deep] [--personas N] [--mode interactive|autonomous] [Iterations: N] [--evals]"
---

# Autoresearch Probe Protocol

**Args (`$ARGUMENTS`):** `Topic:`, `Scope:`/`--scope`, `--depth` (`shallow:5|standard:15|deep:30`), `--personas N` (`3–8`, def `6`), `--saturation-threshold N` (def `2`), `--mode interactive|autonomous`, `--adversarial`, `Iterations:`/`--iterations` (def `15`), `--evals`, `--chain`.

If `Topic` missing, batch-ask topic/scope/depth/mode via `request_user_input`.

## Personas & Round Loop

Rotate 8 personas (`Domain Expert`, `End User`, `Skeptic`, `Edge-Case Hunter`, `Ops Engineer`, `Security Reviewer`, `Contradiction Finder`, `Scope Guardian`; `--adversarial` leads with Skeptic, Contradiction Finder, Edge-Case Hunter).

1. **Seed:** Parse topic + code scope into an empty constraint registry.
2. **Round (`1..max_iterations`):** Activate 2–3 personas (`3–5` grounded questions each referencing `file:line`) -> capture answers (`request_user_input` if `interactive`, code-inferred with `high|medium|low` confidence if `autonomous`) -> extract deduplicated atomic constraints -> flag conflicts -> stop early (`SATURATED`) if net-new constraints `< saturation_threshold` for 3 consecutive rounds. Emit `--evals` checkpoints.
3. **Output & Handoff:** Write `constraints.md`, `conflicts.md`, and derived `autoresearch` config inside `autoresearch/probe-{YYMMDD}-{HHMM}/` (`summary.md`), emit `handoff.json` (`source: "probe"`), and run `--chain`.
