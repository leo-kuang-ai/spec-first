---
name: spec-product-pulse
description: "Generate time-windowed product pulse reports from configured signals."
disable-model-invocation: true
argument-hint: "[lookback window, e.g. '24h', '7d', '1h'; default 24h]"
allowed-tools:
  - Read
  - Write
  - Glob
  - Grep
  - Bash
  - AskUserQuestion
---

# Product Pulse

`spec-product-pulse` queries the product's data sources for a given time window and produces a compact, single-page report covering usage, performance, errors, and followups. The report is saved to `docs/pulse-reports/` and the key points are surfaced in chat.

`disable-model-invocation: true` in the frontmatter only stops the model from triggering this skill on its own initiative; it does not block execution when the user's message explicitly directs this skill — in that case read this skill and follow it, starting from the config routing below.

**Done:** the report exists at `docs/pulse-reports/YYYY-MM-DD_HH-MM.md`, its Headlines and first actionable Followup (if any) are surfaced in chat, and Phase 3 has been considered. Missing-source receipts and limitations remain visible; report completion is not proof that every source was available.

The skill does not mutate the product, the database, or any external system. Its only writes are pulse settings appended to `.spec-first/config.local.yaml` (the unified spec-first local config, gitignored, machine-local) and the report file (`docs/pulse-reports/...`). MCP and other data-source tools are invoked read-only; if a tool offers write modes, do not use them.

The fixed `docs/pulse-reports/` contract always renders latency (p50/p95/p99) and top 5 errors by count when system performance data is available. Quality scoring requires provider-side projection; if unavailable, record `not-run` with `quality-source-minimization-unavailable` and do not attempt local redaction after content enters context.

## Interaction Method

Default to the platform's blocking question tool: the host's blocking question tool already in the current tool list, matched by capability (if a matching tool is listed but unloaded, load it through the host's tool-discovery primitive). Fall back to numbered options in chat only when no such tool is in the list or a real question call errors. Never silently skip the question.

Ask one question at a time. Reserve multi-select for first-run configuration only.

## Lookback Window

Interpret the user's current request as a time window when one is provided. Common forms:

- `24h`, `48h`, `72h` - trailing hours
- `7d`, `30d` - trailing days
- `1h` - short-window (useful during launches)

Recognize `setup`, `reconfigure`, `edit config`, `daily`, `hourly`, and `weekly` as routing or scheduling keywords before parsing the window. They are not malformed durations and do not create a schedule. When no explicit duration accompanies them, use the configured lookback or `24h` default.

If the argument is empty, default to `pulse_lookback_default` from config (resolved in Phase 0); if that is also unset, fall through to the hard default of `24h`. If the argument is unparseable, ask the user to clarify.

Apply a **15-minute trailing buffer** to the window's upper bound. Many analytics and tracing tools have ingestion lag; querying right up to `now` under-reports the most recent events. For a `24h` window, query `[now - 24h - 15m, now - 15m]`.

## Core Principles

1. **Read it like a founder.** No hardcoded thresholds. Do not label things "bad" or "good" by default - present the numbers and let the reader judge.
2. **Single page.** If the report is getting long, cut it. A thin window produces a shorter report; do not pad it to a line count.
3. **No PII in saved reports.** Do not include user emails, account IDs, or message content in the report written to disk.
4. **Parallel where safe, serial where it matters.** Analytics and tracing queries run in parallel. Database queries run serially to avoid load.
5. **Memory through saved reports.** Every run writes to `docs/pulse-reports/` so past pulses are browseable as a timeline.
6. **Read-only database access only.** If a database is used as a data source, the connection must be read-only. The interview refuses to accept read-write credentials. Database access is optional - many products complete the pulse with analytics and tracing alone.
7. **Strategy-seeded when available.** Setup and every report resolve current files using `references/strategy-source.md`: prefer STRATEGY, then VISION and PRODUCT when it is absent; read metrics by meaning and follow explicit legacy delegation. Product names and metrics seed measurement-source setup without rewriting strategy documents.

## Execution Flow

Read `references/config.md`, `references/setup.md`, and `references/run.md` at their corresponding phases. These references own detailed config interpretation, interview/setup, and query/report procedures; this entrypoint retains the read-only, local-config, PII, and artifact boundaries.

### Phase 0: Route by Config State

Resolve `<repo-root>` at runtime using `git rev-parse --show-toplevel` as described in `references/config.md`. When the repository is not found, request only the target path and skip initiation, inquiry, or writing. The root directory is verified and the configuration does not exist or `pulse_product_name` is not set, then the initial interview is triggered; explicitly running setup/reconfigure/edit config also requires a verified repository. If valid configuration exists, execute the report.

The active keys include `pulse_product_name`, `pulse_lookback_default`, `pulse_primary_event`, `pulse_value_event`, `pulse_completion_events`, `pulse_quality_scoring`, `pulse_quality_dimension`, `pulse_analytics_source`, `pulse_tracing_source`, `pulse_payments_source`, `pulse_db_enabled`, `pulse_metric_sources`, `pulse_pending_metrics`, `pulse_excluded_metrics`, and `pulse_schedule`. Invalid or missing values use the defaults documented in `references/config.md`; do not guess.

### Phase 1: First-Run Interview

Read `references/setup.md`, which requires `references/interview.md` and `references/strategy-source.md`. It owns strategy seeding, the SMART interview bar, read-write database refusal, preserving non-pulse keys in `.spec-first/config.local.yaml`, and the explicit scheduling handoff.

### Phase 2: Run the Pulse

Read `references/run.md` before dispatching queries. Re-read local config after setup edits, preserve per-source receipts (`confirmed-value`, `confirmed-zero`, `not-configured`, `unavailable`, `permission-denied`, `partial`, `not-run`) and `confirmed-zero` semantics, keep analytics/tracing/payments parallel and read-only DB work serial, and save the report to `docs/pulse-reports/`. Omit out-of-scope performance metrics, not configured sources that failed.

### Phase 3: Routine Hook

Every completed report proceeds here, including first-run and reconfigured reports. First-run setup already offered scheduling through `references/setup.md`; do not repeat that offer in the same run. Phase 3 is a lighter re-surface for later ad-hoc runs:

- If the argument was a known schedule keyword (`daily`, `hourly`, `weekly`), note that this run is ad-hoc and suggest scheduling via the harness's available primitive, or a platform-native option when no scheduling primitive is available.
- If no schedule is on file and this is the third or later pulse run the user has done, mention once that scheduling is available. Don't nag on every run.

Never schedule automatically. Any scheduling handoff requires explicit confirmation.

## What This Skill Does Not Do

- Does not report "what shipped." Shipped work lives in the issue tracker and commit history, not here. Pulse is strictly about user experience and system performance.
- Does not set thresholds or alert the user. The reader interprets.
- Does not persist PII in saved reports.
- Does not mutate the database or any external system. All queries are read-only.
- Does not replace tracing dashboards or analytics tools. It consolidates a single-page read; deep investigation still uses the native tools.

## Learn More

The "read like a founder" posture and the single-page constraint are deliberate. Dashboards with 40 metrics produce attention sprawl; one page with the right four sections forces the reader to notice what matters. The saved-reports folder is designed to be a team's working memory, not a data warehouse - past pulses are grepable, diffable, and disposable.
