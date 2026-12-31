# Pulse Config Keys and Routing

Resolve repo root via `git rev-parse --show-toplevel` (if unavailable, request target path only without inferring config from cwd). Read `<repo-root>/.spec-first/config.local.yaml`; reports always belong to `docs/pulse-reports/`.

## Active `pulse_*` Keys

- `pulse_product_name` (required; unset triggers Phase 1), `pulse_lookback_default` (`1h | 24h | 7d | 30d`, def `24h`)
- `pulse_primary_event`, `pulse_value_event`, `pulse_completion_events` (`0-3` CSV)
- `pulse_quality_scoring` (`true|false`, def `false`), `pulse_quality_dimension` (`"<name + 1-5 anchors>"`; clarify legacy unanchored dims before numeric scores)
- `pulse_analytics_source`, `pulse_tracing_source`, `pulse_payments_source`
- `pulse_db_enabled` (`true|false`, def `false`; read-only only)
- `pulse_metric_sources` (CSV `metric=source` for every active strategy metric incl. class defaults — missing/conflicting legacy mappings stay `not-run` with `reason_code: metric-source-unresolved` rather than falling back to analytics)
- `pulse_pending_metrics` (`no data` CSV), `pulse_excluded_metrics` (omitted CSV)
- `pulse_schedule` (`daily | weekly | manual | ask-again-after-3-runs` + time/day)

**Routing:** Unset `pulse_product_name`, missing file, or `setup` / `reconfigure` / `edit config` -> Phase 1; else Phase 2.
