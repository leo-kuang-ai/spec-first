# Product Pulse First-Run Interview

Ask one question at a time using team event names (never ask for API keys/passwords; max 1 pushback round per section, flagging unresolved items `needs-review`). Evaluate metrics silently against the SMART bar (Specific, Measurable, Actionable, Relevant, Timely — push back with plain-English questions).

## 9-Section Interview Checklist

1. **Product Name:** Confirm seeded `strategy-source.md` name or ask directly.
2. **Primary Engagement Event:** Active core usage event (not `pageview`/`login`/`purchase_completed` or vague `"activity"` — distinguish early usage from value delivery).
3. **Value-Realization Event:** Moment product delivered value (confirm explicitly if `same-as-engagement` e.g. one-tap timer, or proxy event / workflow completion; not revenue).
4. **Completion / Conversion Events (`0-3`):** Actionable conversions only (reject vanity `"email_opens"`).
5. **Quality Scoring (optional, AI only):** Disclose that up to `10` provider-projected de-identified sessions enter agent context (never saved to report; abort if provider lacks pre-return identity stripping). Require single reviewable 1-sentence 5-vs-3 scoring anchors stored in `pulse_quality_dimension`.
6. **Data Sources (`pulse_metric_sources`):** Map every signal/strategy metric (`metric=source` CSV; pick canonical owner on overlap; classify uninstrumented strategy metrics into `pulse_pending_metrics` [`no data`] or `pulse_excluded_metrics`). Probe available MCP/CLI/exports (`search_mcp_registry`/`suggest_connectors` only if present in host); warn if `1-2` metrics span `4+` sources or `> 5` sources total. Refuse read-write DB creds unconditionally (require read-only replica/user with cheap indexed scan columns, or skip DB).
7. **System Performance:** Include fixed (`top 5` errors + `p50/p95/p99` latency) with tracing tool name, or `none` (do not customize N or percentiles).
8. **Default Lookback (`1h | 24h | 7d | 30d`):** Custom windows remain per-run args only.
9. **Schedule Offer:** `daily`, `weekly`, `manual` (`pulse_schedule: manual`), or `ask-again-after-3-runs` — hand off to host scheduler or platform docs without inline scheduling.

Merge resulting flat `pulse_*` YAML keys cleanly into `<repo-root>/.spec-first/config.local.yaml` preserving all non-pulse keys.
