# Elsewhere, Surprise-Me, And Optional Grounding Legs (On-Demand)

Load from `references/scope-gates.md` or `references/grounding.md` ONLY when Surprise-me, Elsewhere (`elsewhere-software`/`elsewhere-non-software`), authorized Web Research, user-supplied research artifacts, or opt-in Slack apply.

## Phase 0.4: Context-Substance Gate (Elsewhere / No-Repo Surprise-Me)

Apply discrimination test: if swapping one piece of stated context wouldn't change surviving ideas, ask 1–3 narrow questions for **substance only** (URL/file, brief current-state description, or pasted draft — never solution direction/audience/tone). Skip if rich context was provided; re-run 0.2/0.3 if answers shift the subject. On dismissive responses proceed with thin-context note — **exception:** no-repo surprise-me requires >= 1 piece of substance (if still empty after one ask, explain a URL/description/paste is needed and exit cleanly).

## Surprise-Me Grounding Depth & Elsewhere Mode Dispatch

- **Surprise-me depth:** repo scan samples representative files per top-level area + recent PR/commit activity + first-class issue themes (when authorized); elsewhere context synthesis extracts themes/tensions/omissions and web research widens to the domain landscape.
- **Elsewhere Phase 1 (skips codebase scan):** (1) **User-context synthesis** (extraction tier) mapping intake/prompt into topic shape, constraints, pain points, and opportunity hooks; (2) **Learnings search** (`references/agents/learnings-researcher.md` — `elsewhere-software` only; skipped by default in `elsewhere-non-software`); (3) **Web research** (opt-in below). Issue intelligence does not apply.

## Optional Legs: Web Research, Research Artifacts & Slack

- **Web research (V5/V15):** run ONLY when `external_research_authorization: authorized` (else omit and record `external_research_authorization_missing`; explicit skip phrases override everything). Check/append run-local cache via `references/web-research-cache.md`. Seed a generic worker (generation tier when override supported, else inherit) with `references/agents/web-researcher.md`, focus hint, 1–2 sentence context, and mode (zero codebase content).
- **User-supplied research artifacts (all modes):** classify named files BEFORE repo scan: *directive* (specs/TODOs/feedback ideas must obey -> `User-named references` / `<constraints>`) vs *evidence* (reports/surveys/analytics/interviews -> `references/user-research-artifacts.md` / evidence layer, never `<constraints>`; list root `*.md` evidence files on scan's exclusion line so each file takes one path only).
- **Slack context (opt-in, both modes):** never auto-dispatch. If requested and Slack tools exist, run `references/agents/slack-researcher.md` alongside Phase 1; if available but unrequested, note availability in summary; if requested but unavailable, surface install hint.
