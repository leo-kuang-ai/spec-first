# Tracker Detection and Defer Execution

Source: `skills/_shared/references/tracker-defer.md` (`npm run sync:shared-references` distributes byte-identical copies to `spec-work` and `spec-lfg`). Loaded only when a caller workflow (e.g., `spec-work` Residual Work Gate or `spec-lfg` — never report-only `spec-code-review`) explicitly selects tracker deferral for structured residual findings.

- **Owned:** Detect an available authorized tracker/sink, file deferred findings, and return structured `filed`/`failed`/`no_sink` outcomes.
- **Not owned:** Validating findings, risk-acceptance/ship decisions, inferring external-action authority, or dropping residuals.
- **Fallback:** If no authorized sink is available before any write, return `no_sink` without losing residuals or prompting headless callers. After any write attempt, resolve via Failure Path before considering fallbacks.

## Execution Modes

- **Interactive mode (`spec-work` Residual Work Gate):** Prompts fire — confirm effective tracker choice before the first generic-label Defer of the session; offer recovery only after Failure Path confirms non-creation; match option labels to `named_sink_available`. Use the host's blocking question tool (discover via tool-discovery if unloaded; fall back to numbered chat options only if absent or failing — never skip silently).
- **Non-interactive mode (`spec-lfg` / autonomous callers):** Never prompt; consider only destinations covered by explicit authorization (`tracker_deferral_authorization: authorized` — headless mode, delivery auth, tracker availability, or a finding never grant it). If missing, do not probe or invoke external sinks; return all findings in `no_sink` with `tracker_deferral_authorization_missing` so the caller preserves them in an authorized PR body or local artifact. Skip generic-label confirmation; after confirmed non-creation, try another destination only if separately authorized (e.g., private Linear auth != GitHub Issues auth). Return `{ filed: [{ finding_id, tracker, url }], failed: [{ finding_id, tracker, reason }], no_sink: [{ finding_id, title, severity, file, line }] }`.

## Detection, Probe Timing & Caching

Infer tracker from active project instructions already in context (read files directly only for missing subdirectory scope or fresh subagents; supplementary signals: `CONTRIBUTING.md`, `README.md`, `.github/` PR templates, repo tracker URLs). Produce `{ tracker_name, confidence, named_sink_available, any_sink_available }`:
- `confidence`: `high` when explicitly named/linked as canonical; `low` when thin/conflicting/absent.
- `named_sink_available`: `true` only when the detected tracker is invocable (MCP loaded, CLI authed, or API creds present).
- `any_sink_available`: `true` when any authorized tier in the fallback chain is invocable.

**Probe at most once per session, only when Defer is imminent** (skip on zero-findings; reuse cached tuple across all Defers):
1. Check context for named tracker; if none, `tracker_name = null`, `confidence = low`.
2. Probe named tracker: GitHub -> `gh auth status` + `gh repo view --json hasIssuesEnabled`; MCP trackers (e.g., Linear) -> run platform tool-discovery before assuming absent, then verify responsiveness; API trackers -> check platform-exposed credentials.
3. If `named_sink_available = false` and GitHub Issues fallback is authorized, probe `gh` (unless already probed) to set `any_sink_available`.

**Interactive labels:** `high` + `named_sink_available = true` -> name tracker verbatim (`File a Linear ticket per finding` / `Defer — file a Linear ticket`); `any_sink_available = true` otherwise -> generic label (`File an issue per finding` / `Defer — file a ticket`) + confirm effective tracker on first Defer; `any_sink_available = false` -> omit Defer/Option C and explain why.

## Fallback Chain & Ticket Composition

Authorized candidates in order: (1) Named tracker; (2) GitHub Issues via `gh` (`gh auth status` + `hasIssuesEnabled: true`); (3) No sink before any write (interactive report / headless `no_sink`). An in-session task is never a durable fallback.

**Ticket content (every finding returned exactly once):**
- **Title:** Merged finding `title` (<= 10 words).
- **Body:** Problem statement (may enrich from readable `{artifact_path}/{reviewer}.json` `why_it_matters` in the same run using `finding_id`, else fall back to merged summary — never re-run review), `suggested_fix` when present, direct quoted evidence (state gaps, never invent), and metadata (`Severity`, `Confidence`, `Reviewer(s)`, `Finding ID: <fingerprint>` where `finding_id = normalize(file) + line_bucket(line, +/-3) + normalize(title)`).
- **Labels & length cap:** Severity (`P0`–`P3`) + reviewer category when supported. If body exceeds tracker limit, keep actionable core + `finding_id` and link a continuation only to materialized sanitized repo-local evidence (never link session-temp `artifact_path`).

## Failure Path & Per-Tracker Behavior

Timeout, lost response, or generic error after sending a create request never proves non-creation. Before retrying or switching sinks, reconcile read-only at the original authorized destination by exact `finding_id` (existing receipt or authorized lookup; empty/partial search alone != absence):
- **Confirmed match:** Return `filed` with existing URL; stop writing.
- **Unresolved (multi-match or no authorized lookup):** Return `failed` with uncertainty in `reason`; retain finding; never retry or switch sinks (not `no_sink`).
- **Confirmed non-creation (explicit pre-create rejection):** Cache confirmed unavailable trackers for this run. Interactive mode offers via blocking question tool: `Retry on <tracker>` (once), `Fall back to next sink` (only if authorized), or `Convert to Skip — record the failure`. Non-interactive mode never prompts and never publishes to an unauthorized audience; on exhaustion after an attempted write, return `failed` (reserve `no_sink` for pre-attempt unavailability).

| Tracker | Interface | Invocation & Body | Labels |
| --- | --- | --- | --- |
| Linear | MCP (preferred) / API | Create in documented project/workspace; assign reporter if exposed; Markdown | Priority field or body |
| GitHub Issues | `gh issue create` | Authorized repo; omit absent labels up front; retry without label only after confirmed non-creation rejection; Markdown | `--label P0`..`P3` if present |
| Jira | MCP / API | Documented project; plain text when MCP lacks Markdown conversion | Priority field |
| No sink (pre-attempt) | — | Interactive: omit Defer, keep in report; Non-interactive: `no_sink` | — |
