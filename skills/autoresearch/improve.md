---
name: autoresearch:improve
description: "Research ICP challenges, discover improvements, generate PRDs"
argument-hint: "[Goal: <text>] [--icp <text>] [--discover] [--no-discover] [--seeds <categories>] [--depth shallow|standard|deep] [Iterations: N] [--evals]"
---

# Autoresearch Improve Protocol

**Args (`$ARGUMENTS`):** `Goal:`, `--icp`/`ICP:`, `--discover`, `--no-discover`, `--seeds`, `--depth` (`shallow:5|standard:15|deep:30`), `--features`, `Iterations:`/`--iterations` (def `15`), `--evals`, `--evals-interval N`.

If missing `Goal`/`ICP`, ask once via `request_user_input`. If upstream `handoff.json` exists, verify its repo state still holds (`reused_source: <path>` + freshness check; re-derive stale leads) and map seeds (`probe->ICP/UX`, `predict/debug/security->Competitor/ICP`).

## Context & Research Loop

Resolve product context (`learn-*/summary.md` -> `README.md` >=500c -> manifest description -> 10-file bounded auto-scan unless `--no-discover` -> warn). Create `autoresearch/improve-{YYMMDD}-{HHMM}/` and TSV across 5 categories (`ICP challenges`, `Competitor gaps`, `Market trends`, `UX & experience`, `Revenue & growth`) with header:
`# metric_direction: higher_is_better`
`iteration|timestamp|category|research_question|status|source|insight_problem|insight_mechanism|confidence|classification`

- Reserve iterations `1–5` (one per category), then drill richest signals using the host's web-search capability (or public search fallback), normalizing to `{problem, affected_persona, proposed_mechanism, expected_outcome}` (`new|extension|duplicate`, confidence `HIGH:3+|MEDIUM:2|LOW:1`), cross-checking code.
- Stop early (`SATURATED`) when net-new `< 2` for 3 consecutive non-reserved iterations. Support `--evals` checkpoints.

## Ranking, PRDs & Terminal Handoff

1. Apply ICP gate, Must-have/Nice-to-have/Moonshot bucketing, pairwise ranking inside Must-have (7–10 cap) with confidence + rationale into `improvement-plan.md`, and multi-select via `request_user_input`.
2. Write `prd-{feature-slug}.md` (with `DECISION NEEDED` disclaimer, evidence tiers, suggested technical starting points, `Open Questions`), `research-findings.md`, and `summary.md`.
3. Write `handoff.json` (`version: "2.1.0"`, `source: "improve"`, `status: COMPLETE|SATURATED|USER_INTERRUPT|BOUNDED|ERROR`) and exit (terminal emitter).
