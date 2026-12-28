# Pulse Report Template

Fill after query receipts return (file `<YYYY-MM-DD_HH-MM>.md` under `docs/pulse-reports/`, same wall-clock timestamp in filename & header). Lead with measured interval + key observation/decision gap (no invented units/deltas, no `%` over zero baselines, no hardcoded thresholds, ZERO PII). Re-read `references/strategy-source.md` to omit `pulse_excluded_metrics`, show `no data (instrumentation pending)` for `pulse_pending_metrics`, and show confirmed values or `not-run` (`metric-source-unresolved`) otherwise. Include one receipt line per expected source (`confirmed-value`, `confirmed-zero`, `not-configured`, `unavailable`, `permission-denied`, `partial`, `not-run` with `reason_code`, `window`, `freshness`, `limitations`).

~~~markdown
# {{product_name}} Pulse - {{window}} - {{YYYY-MM-DD HH:MM}} {{TZ}}

## Headlines
- {{window with TZ; main observation and decision-changing limitation}}

## Usage
- **Primary engagement:** {{N}} ({{delta}})
- **Value realization:** {{N}} ({{delta}}) - {{ratio}}
- **Completions / conversions:** {{items}}
- **Strategy metrics:** {{name: value/status (delta)}}
- **Quality sample (if configured):** {{e.g. "8x 5, 1x 4, 1x 2"}}

## System performance
- **Latency:** p50 {{ms}}, p95 {{ms}}, p99 {{ms}} ({{delta}})
- **Top errors** (max 5, descending, zero PII):
  1. **{{signature}}** - {{count}} - {{one-line context}}

## Followups
- {{1–5 concrete actions; omit invented items on quiet fully-observed runs}}

---
Source receipts:
- {{source}}: {{status}}; reason_code={{reason}}; window={{start}} to {{end}}; freshness={{watermark or unknown}}; {{limitation}}
~~~

Omit `## System performance` only when tracing is `none`/out-of-scope; omit quality line when disabled. Surface Headlines verbatim + top Followup (if any) + saved path in chat.
