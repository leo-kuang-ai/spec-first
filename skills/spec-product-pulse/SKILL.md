---
name: spec-product-pulse
description: "Generate single-page, time-windowed product pulse reports from analytics, tracing, payments, and read-only DB signals into docs/pulse-reports/. Not for shipping status (spec-promote) or fixing bugs (spec-debug)."
disable-model-invocation: true
argument-hint: "[lookback window, e.g. '24h', '7d', '1h'; default 24h]"
allowed-tools:
  - Read
  - Write
  - Glob
  - Grep
  - Bash
---

# Product Pulse

**Arguments:** `[lookback window, e.g. '24h', '7d', '1h'; default 24h]`

Query read-only product data sources across the requested lookback window and write a single-page report to `docs/pulse-reports/YYYY-MM-DD_HH-MM.md`, surfacing `Headlines` and top actionable `Followup` (if any) in chat. Read-only contract: NEVER mutate product code/DBs/external services; write ONLY `pulse_*` settings under `.spec-first/config.local.yaml` and reports under `docs/pulse-reports/`.

- **Window & buffer:** Recognize `setup`, `reconfigure`, `edit config`, `daily`, `hourly`, `weekly` as routing/schedule cues first (never treat as invalid durations). Default empty args to `pulse_lookback_default` -> `24h`. Apply a **15-minute trailing buffer** (`[now - window - 15m, now - 15m]`) to counter ingestion lag.
- **Core rules:** Present neutral numbers (no hardcoded thresholds); keep single-page; **zero PII** in saved reports; run analytics/tracing/payments parallel and read-only DB queries serial; render fixed p50/p95/p99 latency + top 5 errors; quality scoring uses provider-side de-identified projection only (`not-run` / `quality-source-minimization-unavailable` otherwise — never redact locally after reading raw content); use host blocking question tool one question at a time (multi-select for setup only).

## Workflow & Phase References

1. **Route (`references/config.md`):** Resolve target root via `git rev-parse --show-toplevel` (missing repo -> ask target path only without init/writes). Missing config, unset `pulse_product_name`, or `setup`/`reconfigure`/`edit config` runs Phase 1; otherwise run Phase 2.
2. **First-run interview (`references/setup.md`, `references/interview.md`, `references/strategy-source.md`):** Seed product name + metrics from `STRATEGY.md` -> `VISION.md` -> `PRODUCT.md`, enforce SMART bar + read-only DB gate + `pulse_metric_sources` (`metric=source`), preserve non-pulse keys in `.spec-first/config.local.yaml`, and offer scheduling (note: Phase 3 skips repeating schedule prompts in the same setup run).
3. **Run & assemble (`references/run.md`, `references/report-template.md`):** Re-read config, preserve all 7 per-source receipt states (`confirmed-value | confirmed-zero | not-configured | unavailable | permission-denied | partial | not-run`), and save `docs/pulse-reports/` (`_2.md` collision suffix on same-minute reruns).
4. **Routine schedule hook (Phase 3):** On later ad-hoc runs with schedule keyword (`daily`/`hourly`/`weekly`) or >= 3 runs without a schedule, mention scheduling once via the host's scheduling primitive or platform cron without ever auto-scheduling.
