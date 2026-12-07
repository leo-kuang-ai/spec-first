# Triage, Environment Sanity, Brainstorm Signals, And Escalation Details (On-Demand)

Load this reference from `skills/spec-debug/SKILL.md` when fetching external issue trackers, running the environment sanity checklist, deciding whether a bug requires `spec-brainstorm`, or applying Smart Escalation after 2–3 exhausted hypotheses.

## Issue Tracker Fetch Details (Phase 0)

- **GitHub (`#123`, `org/repo#123`, github.com URL):** Parse the issue reference from `<bug_description>` and fetch with `gh issue view <number> --json title,body,comments,labels`, adding `--repo <org/repo>` whenever the reference or URL names a different repository (a bare `<number>` resolves against the current repo). For URLs, pass the URL directly to `gh`.
- **Other trackers (Linear URL/ID, Jira URL/key, any tracker URL):** Fetch using available MCP tools or URL content. If fetch fails (auth, missing tool, non-public page), ask the user to paste the relevant issue content. Always include the full comment thread — comments frequently contain updated reproduction steps, narrowed scope, prior failed attempts, stack traces, or a pivot to a different suspected root cause. Extract reported symptoms, expected behavior, reproduction steps, and environment details from the combined thread.

## Environment Sanity Checklist (Phase 1.2)

Before deep code tracing, confirm the environment is sane:
- Correct branch checked out; no unintended uncommitted changes.
- Dependencies installed and up to date (`bun install`, `npm install`, `bundle install`, etc.) — stale `node_modules`/`vendor` is a frequent false lead.
- Expected interpreter or runtime version (`.tool-versions`, `.nvmrc`, `Gemfile`, etc. vs active runtime).
- Required env vars present and non-empty.
- No stale build artifacts (`dist/`, `.next/`, compiled binaries from an earlier branch).
- Dependent local services (database, cache, queue) running at expected versions when plausibly involved.

## Observability And History Signals (Phase 1.3)

- Check recent changes in touched files: `git log --oneline -10 -- [file]`.
- For regressions ("it worked before"), use `git bisect` (see `references/investigation-techniques.md`).
- Check project observability tools when available: error trackers (Sentry, AppSignal, Datadog, BetterStack, Bugsnag), application logs, browser console output, database state.

## When To Suggest `spec-brainstorm` (Phase 2)

Suggest redesign only when the bug cannot be properly fixed within the current design:
- **Wrong responsibility or interface:** the fix requires moving responsibility between modules, not correcting logic within one.
- **Requirements are wrong or incomplete:** the code does exactly what it was written to do — the spec is the problem.
- **Every fix is a workaround:** you keep wanting to add special cases or flags because surrounding code rests on an assumption that no longer holds.

Do not suggest brainstorm merely because a bug is large when the fix itself is clear.

## Smart Escalation Table (Phase 2)

If 2–3 hypotheses are exhausted without confirmation, diagnose why:

| Pattern | Diagnosis | Next move |
| --- | --- | --- |
| Hypotheses point to different subsystems | Architecture/design problem, not a localized bug | Present findings, suggest `spec-brainstorm` |
| Evidence contradicts itself | Wrong mental model of the code | Step back, re-read the code path without assumptions |
| Works locally, fails in CI/prod | Environment problem | Focus on env differences, config, dependencies, timing |
| Fix works but prediction was wrong | Symptom fix, not root cause | The real cause is still active — keep investigating |

For an authorized probe dispatch, correct a pre-launch argument rejection once without changing the hypothesis, read-only scope, or required capabilities. Capacity-limited work stays queued until a slot frees; repeated zero capacity uses the bounded sequential path. Other launch failures run the same probes sequentially. Once a probe launches, collect its outcome before retrying; inline probes do not provide independent context evidence.
