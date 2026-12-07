# Tracker Detection and Defer Execution

`spec-work` owns the residual-filing policy. Edit `skills/_shared/references/tracker-defer.md` in the source repository; `npm run sync:shared-references` distributes a byte-identical package-local projection to `spec-work` and `spec-lfg`. Installed callers read their own copy.

This reference covers how residual actionable findings are filed in the project's tracker. Loaded by caller workflows (for example `spec-work` Residual Work Gate, or `lfg` residual handling) — not by `spec-code-review`, which stops after the report.

## Owned

- Detect an available project tracker/sink and file explicitly deferred residual findings.
- Return structured filed/failed/no-sink outcomes for interactive and non-interactive callers.

## Not Owned

- Decide whether a finding is valid, whether the user accepted risk, or whether work may ship.
- Let `spec-code-review` file tickets, infer external-action authorization, or drop residuals when no sink exists.

## Trigger

Load only after the Residual Work Gate/caller explicitly selects tracker deferral for structured findings.

## Fallback

If no authorized sink is available before any write, return `no_sink` structured findings to the caller. Once a write is attempted, resolve its outcome under Failure path before considering a fallback. Never lose the residual or prompt a headless caller.

---

## Execution Modes

Tracker-defer has two execution modes. The caller selects one; the detection, fallback chain, and ticket composition are shared.

### Interactive mode

Used by `spec-work` Residual Work Gate and similar caller flows when the user chooses to file tickets. All user-facing prompts fire:

- First Defer of the session with a generic (non-named) label confirms the effective tracker choice.
- Offer recovery choices only after the common Failure path confirms non-creation.
- Labels in the routing question reflect `named_sink_available` (name the tracker) vs fallback generics.

### Non-interactive mode

Used by autonomous callers like `lfg` that must not prompt. Consider only destinations covered by the user's authorization (tracker, project or repository, audience, and finding content).

Non-interactive mode still requires explicit tracker deferral authorization. The caller must supply `tracker_deferral_authorization: authorized`; headless/autonomous execution, delivery authorization, tracker availability, or a residual finding does not grant it. When the fact is missing, do not probe or invoke any external sink. Return every finding in `no_sink` with `tracker_deferral_authorization_missing` so the caller can preserve it in an already-authorized PR body or local artifact.

- No confirmation on the first generic-label Defer; proceed directly.
- After confirmed non-creation, try another destination only if it is already authorized. For example, permission to file in a private Linear project does not authorize GitHub Issues. Apply the common Failure path to any uncertain write.
- On exhaustion without a confirmed ticket, use `failed` for an attempted write; reserve `no_sink` for findings with no attempted write and no permitted, available sink.
- Return a structured result: `{ filed: [{ finding_id, tracker, url }], failed: [{ finding_id, tracker, reason }], no_sink: [{ finding_id, title, severity, file, line }] }`.

The caller decides how to surface the result to the user. The non-interactive mode treats "no sink available" as a data-producing outcome, not a prompt trigger.

---

## Detection

The agent determines the project's tracker from whatever documentation is obvious. Primary source: the project's active instructions and conventions already in its context — no need to open or name specific instruction files. Read a file directly only when the relevant instructions aren't already in context: a subdirectory-scoped instruction file governing the area you're working in, or when you're a fresh subagent that wasn't given the project's instructions. Supplementary signals (when primary documentation is ambiguous): `CONTRIBUTING.md`, `README.md`, PR templates under `.github/`, visible tracker URLs in the repo.

A tracker can be surfaced via MCP tool (e.g., a Linear MCP server), CLI (e.g., `gh`), or direct API. All are acceptable. The detection output is a tuple with two availability flags — one for the named tracker specifically (drives label confidence in Interactive mode) and one for the full fallback chain (drives whether Defer is offered at all):

```
{ tracker_name, confidence, named_sink_available, any_sink_available }
```

Where:
- `tracker_name` — human-readable name ("Linear", "GitHub Issues", "Jira"), or `null` when detection cannot identify a specific tracker
- `confidence` — `high` when the tracker is named explicitly in documentation (or via a linked URL to a specific project/workspace) and is unambiguously the project's canonical tracker; `low` when the signal is thin, conflicting, or implied only
- `named_sink_available` — `true` only when the agent can actually invoke the detected tracker (MCP tool is loaded, CLI is authenticated, or API credentials are in environment); `false` when the tracker is documented but no tool reaches it, or when no tracker is found at all. Drives label confidence: inline tracker naming requires this to be `true`.
- `any_sink_available` — `true` when any tier in the fallback chain (named tracker or GitHub Issues via `gh`) can be invoked this session. Drives whether Defer is offered in Interactive mode, and drives the `no_sink` bucket in Non-interactive mode.

Detection is reasoning-based. Do not maintain an enumerated checklist of files to read. Read the obvious sources and form a confident conclusion; when the obvious sources don't resolve, the label falls back to generic wording and the agent confirms with the user before executing (Interactive mode only).

---

## Probe timing and caching

Availability probes run **at most once per session** and **only when Defer execution is imminent**. Never speculatively at review start, never per-Defer, never per-walk-through-finding. The cached tuple is reused for every Defer action in the same run.

Typical probe sequence:

1. Consult the project's instructions already in context for tracker references — don't open or name specific instruction files; read one directly only when the relevant instructions aren't in context (subdirectory scope, or a fresh subagent). If nothing found, set `tracker_name = null`, `confidence = low`.
2. **Probe the named tracker when one was found.** For GitHub Issues, run `gh auth status` and `gh repo view --json hasIssuesEnabled`. For Linear or other connector/MCP-backed trackers, first discover available tools via the platform's tool-discovery primitive (e.g., `ToolSearch` in Claude Code) rather than assuming absence from an unloaded tool, then verify the discovered tool is responsive. For API-backed trackers, verify credentials wherever the platform exposes them (environment, connector auth, or a documented secrets location) — not only shell env vars. Set `named_sink_available` from the probe result.
3. **Probe the GitHub Issues fallback to compute `any_sink_available` only when that destination is authorized.** An unapproved fallback is not an available sink for this finding.
   - If `named_sink_available = true`: `any_sink_available = true` (no further probes needed).
   - Otherwise, probe GitHub Issues via `gh auth status` + `gh repo view --json hasIssuesEnabled` (skip if already probed in step 2). If it works, `any_sink_available = true`.
   - Otherwise, `any_sink_available = false`.

When Interactive mode's routing question is skipped entirely (R2 zero-findings case), no probes run. When the cached tuple is reused across a session, any `named_sink_available = true` from the session's first probe stays cached — do not re-probe per Defer.

---

## Label logic (Interactive mode)

- When `confidence = high` AND `named_sink_available = true`: the routing question's option C and the walk-through's per-finding Defer option both include the tracker name verbatim. Example: `File a Linear ticket per finding`, `Defer — file a Linear ticket`.
- When `any_sink_available = true` but either `confidence = low` or `named_sink_available = false` (a fallback tier is working instead): the labels read generically — `File an issue per finding`, `Defer — file a ticket`. Before executing the first Defer of the session, the agent confirms the effective tracker choice with the user using the platform's blocking question tool.
- When `any_sink_available = false`: option C is omitted from the routing question, option B (Defer) is omitted from the walk-through per-finding options, and the agent tells the user why in the routing question's stem.

Non-interactive mode skips label decisions; availability does not grant authority to write.

---

## Fallback chain

When the named tracker is unavailable or no tracker is named, consider candidates in this order. Before probing or writing, limit candidates to authorized destinations. In interactive mode, obtain authorization for a different destination and audience before using it. In headless mode, keep the finding if no authorized destination remains.

1. **Named tracker** (MCP tool, CLI, or API the agent can invoke directly, identified via Detection above)
2. **GitHub Issues via `gh`** — when `gh auth status` succeeds and the current repo has issues enabled (`gh repo view --json hasIssuesEnabled` returns `true`)
3. **No sink before any write** — retain the finding in the interactive report or return it in `no_sink` to a headless caller. After an attempted write, use the Failure path instead.

An in-session task is not a durable fallback.

---

## Ticket composition

Every Defer action creates a ticket with the following content, adapted to the tracker's capabilities:

- **Title:** the merged finding's `title` (schema-capped at 10 words).
- **Body:**
  - Plain-English problem statement — in the same run, may read persona-produced `why_it_matters` from `{artifact_path}/{reviewer}.json` when the returned `artifact_path` is non-null and readable, using the same `file + line_bucket(line, +/-3) + normalize(title)` matching agent mode uses. Falls back to the merged finding's structured finding summary (`title`, `severity`, `file`, `suggested_fix`, and in-band evidence when present) when no artifact match is available. Do not re-run review to enrich a ticket.
  - Suggested fix (when present in the finding's `suggested_fix`).
  - Evidence (direct quotes from the returned artifact when available, otherwise from in-band merged evidence; omit unavailable detail and state the limitation rather than inventing it).
  - Metadata block: `Severity: <level>`, `Confidence: <score>`, `Reviewer(s): <list>`, `Finding ID: <fingerprint>`.
- **Labels** (when the tracker supports labels): severity tag (`P0`, `P1`, `P2`, `P3`) and, when the tracker convention supports it, a category label sourced from the reviewer name.
- **Length cap:** when the composed body would exceed a tracker's body length limit, include the complete actionable core plus finding_id. Link a continuation only when spec-work has materialized sanitized repo-local review evidence; otherwise retain a compact structured finding summary in the ticket. A ticket must not link to a session-temp artifact_path because it can disappear or be machine-specific.

The finding_id is a stable fingerprint composed as `normalize(file) + line_bucket(line, +/-3) + normalize(title)` — the same fingerprint used by the merge pipeline.

---

## Failure path

In both modes, a timeout, lost response or generic error after sending a create request is not evidence that the ticket was not created. Before another write, reconcile read-only at the original authorized destination using the exact `finding_id` in the ticket body and the finding context. Use an existing receipt or an authorized lookup; do not broaden access. An empty or partial search alone does not establish absence.

- Confirmed match: return `filed` with the existing URL; stop writing for this finding.
- Unresolved (including multiple matches or no authorized lookup): return `failed` with the uncertainty in `reason`, retain the finding for reconciliation, and do not retry or switch destinations. This is not a confirmed rejection or `no_sink`.
- Confirmed non-creation (for example, the service explicitly rejected the request before creating an issue): recovery may proceed within the caller's authorization.

**Interactive mode:** only after confirmed non-creation, surface the failure inline and offer the applicable recovery choices using the platform's blocking question tool.

Stem:
> Defer failed: <tracker name> returned <error summary>. How should the agent handle this finding?

Options:
- `Retry on <tracker>` — re-attempt the same tracker once more, only after confirmed non-creation (for example, the service rejected the request before creating anything)
- `Fall back to next sink` — move this finding's Defer to the next tier in the fallback chain (e.g., from Linear to GitHub Issues)
- `Convert to Skip — record the failure` — abandon this Defer, note the failure in the completion report's failure section, and continue the walk-through or bulk flow

**Non-interactive mode:** do not prompt. If no authorized attempt succeeded, return `failed` when an attempted write failed, or `no_sink` when no permitted sink was available. Do not publish to another audience to avoid a residual.

When a named tracker is confirmed unavailable, cache that fact for this run. A cached available alternative still needs matching authorization for this finding.

Only when no blocking question tool is in the current tool list or a real question call errors, fall back to numbered options and waiting for the user's reply (Interactive mode only).

---

## Per-tracker behavior

Concrete behavior per tracker at execution time. The agent may invoke any of these through the appropriate interface (MCP, CLI, or API) — the choice depends on what is available in the current environment.

| Tracker | Interface | Invocation sketch | Body format | Labels |
|---------|-----------|-------------------|-------------|--------|
| Linear | MCP (preferred) or API | Create issue in the project/workspace identified by documentation; assign to the reporter if the MCP tool exposes user context | Markdown | Severity priority field if the MCP exposes it; otherwise include severity in body |
| GitHub Issues | `gh issue create` | Target the authorized repo. Omit absent labels before creation. Retry without a label only after an explicit label rejection confirms the issue was not created, under the mode's recovery rules above. | Markdown | `--label P0` / `--label P1` / etc. when labels exist |
| Jira | MCP or API | Create issue in the project identified by documentation; Jira's markdown dialect differs from GitHub's — use plain text in the body when MCP does not handle conversion | Plain text when MCP does not handle markdown | Severity priority field |
| No sink available before any attempt | — | Interactive: Defer option omitted, findings remain in the report's residual-work section. Non-interactive: findings returned in the `no_sink` bucket for caller routing. | — | — |

Return each finding exactly once, including when creation could not be confirmed; the caller retains the residual.

---

## Cross-platform notes

The question-tool name varies by platform. In Interactive mode, use the host's blocking question tool already in the current tool list, matched by capability; if a matching tool is listed but unloaded, load it through the host's tool-discovery primitive now. Fall back to numbered options in chat only when no such tool is in the list or a real question call errors — a pending schema load is not a fallback trigger. Never silently skip the question.

Non-interactive mode is platform-agnostic: it never prompts, so the platform's question tool is not relevant.
