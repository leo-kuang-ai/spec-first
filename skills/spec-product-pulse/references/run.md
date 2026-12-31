# Running the Pulse

Re-read `<repo-root>/.spec-first/config.local.yaml` if Phase 1 edited it; parse `pulse_*` rules via `references/config.md`.

## Dispatch & Receipts

- Resolve strategy metrics strictly from `pulse_metric_sources` (`not-run` / `metric-source-unresolved` for missing/conflicting mappings while running other mapped metrics).
- Record exact receipt per configured/expected source (`source`, `status: confirmed-value | confirmed-zero | not-configured | unavailable | permission-denied | partial | not-run`, `reason_code`, `window`, `freshness`, `values`, `limitations`). Use `confirmed-zero` ONLY for verified measured zero (never missing/empty/auth-fail/timeout/truncated!).
- **Execution order:** Run Analytics, Tracing, and Payments queries **in parallel**; run read-only DB queries **serially** afterward ONLY if `pulse_db_enabled === true` (tight indexed queries only; skip high-cost full scans; emit `not-configured` if disabled).
- **Optional Quality Scoring (`pulse_quality_scoring === true`):** Request provider-projected opaque IDs + minimal dimension text ONLY (`<= 10` sessions); if provider cannot de-identify before returning, do NOT fetch or redact locally — emit `not-run` (`quality-source-minimization-unavailable`). Apply saved `pulse_quality_dimension` anchors without forcing scores; record count distribution + anonymized `< 4` notes with zero PII.

## Assemble & Write (`references/report-template.md`)

Render single-page report (`Headlines`, `Usage`, `System performance` [keep section explaining gap if tracing configured & failed; omit only if out of scope], `Followups`) to `docs/pulse-reports/YYYY-MM-DD_HH-MM.md` (append `_2.md`, `_3.md`... if file already exists). Surface ONLY `Headlines`, first actionable `Followup` (if any), and file path in chat, then run SKILL Phase 3.
