# Synthesis Summary

**Synthesis ≠ unified plan artifact.** Synthesis is the scope checkpoint Phase 3 consumes (never a doc preview or substitute; scope-only—zero implementation details like file paths, module names, JSON keys, HTTP codes, SQL, or exact error wording). Fires for **all software tiers** (including Lightweight); skip on Phase 0.1b non-software route.

## Stage 1: Internal Three-Bucket Draft (Never Paste Verbatim)

Compose internally before Stage 2:
- **Stated:** user-stated intent/answers/Phase 2 choice + session-settled choices with provenance (`settled-decisions.md`).
- **Inferred:** agent assumptions/bets filling gaps (highest-value correction surface).
- **Out of scope:** deliberate exclusions, refactors, deferred items. (Items may span two buckets when meaningfully both; flag inclusion-then-exclusion as Inferred.)

## Stage 2: Chat-Time Scoping Synthesis

Conversational shape ("OK, so we're doing X, with Y trade-off, deferring Z, and one thing to double-check is W. Sound right?").

Start with **The problem** (1 plain sentence: user problem + desired outcome, marking any inference; a proposed solution is a means, not the goal), then up to 4 **render-conditional** sections (omit empty sections; never pad):
1. **What we're building** *(always)* — 1–3 forward-looking plain sentences on the shape (no qualifiers like "comprehensive", no Q&A transcript).
2. **Key trade-offs** *(conditional)* — 1–3 bullets + brief why. Keep test: would the user be surprised if omitted? Cut mechanical/inevitable choices.
3. **What's not in scope** *(conditional)* — 1–3 bullets or 1 sentence. Keep test: would a downstream reader ask "why isn't X here?" Cut mechanical excludes.
4. **Call outs** *(conditional)* — 0–3 bullets. Affirmability test: if evaluating requires reading code, cut to doc body. Otherwise keep ONLY: real scope fork, non-obvious inclusion/exclusion, cheap-now-expensive-later bet, or **non-obvious multi-turn consequence** (forward-looking, never filtered as "already implied"). Cut mechanical items, planning HOW, Q&A recaps, and Phase 2 approach recaps. Never leave floating questions adjacent to Stage 2—resolve before presenting.

**Tier bullet budgets (sections 2–4 combined; 1 line ideal, 2 lines max, read-aloud single-sentence test):**

| Tier | Typical | Hard ceiling |
| --- | --- | --- |
| Lightweight | 0–1 | 2 |
| Standard | 2–4 | 5 |
| Deep — feature | 3–5 | 7 |
| Deep — product | 4–7 | 9 |

Above the hard ceiling, **re-cut at higher abstraction** (collapse related sub-decisions)—never raise the cap or bloat bullets into paragraphs. Pre-flight check before emitting: ensure it is conversational, not a doc preview, and compressed vertically as well as horizontally.

## Path A vs Path B Gate & Waiting Rules

Distinguish presentation depth from waiting: when continuation/write authorization is already in place and WHAT is closed, proceed without re-asking approval (existing authorization is never reported as explicit user review; unresolved product issues are never written as confirmed facts). Block only dependent actions when the user requested stage-by-stage confirmation or new substantive product/permission/side-effect gaps arise.

Gated by **two signals**—(1) did any blocking question fire before Phase 2.5 (0.3 disambiguation, 1.3 probes, or 2 approach menu—not internal scans)? AND (2) Phase 0.3 tier:
- **Path A (no blocking questions AND Lightweight):** short 1–3 line announcement (`Proposing: ... [Continue to warranted doc or no-doc handoff.] Interrupt if the shape is wrong.`). Wait only if user explicitly requested confirmation.
- **Path B (any blocking question fired OR Standard / Deep-feature / Deep-product):** full tier-aware scoping synthesis (prevents richly pre-loaded Standard/Deep prompts from collapsing into 1-sentence announcements). When waiting for confirmation, use an **open-ended prompt** (no blocking option menu, per Interaction Rule 5, so options don't steer feedback): *"Tell me what to change, including any previously settled choice you now want to revise."* Resolve whether a doc is warranted (`brainstorm-sections.md`) before naming the next action; never claim an unperformed file/commit/handoff.

## Revision, Circularity Soft-Cut & Self-Redirect

- **Revision:** revising is not confirmation and does not revoke existing task authorization. After merging revisions, if WHAT is closed and scope/risks remain authorized, summarize changes and proceed; otherwise present diffs and wait.
- **Soft-cut on circularity (by decision dimension, not wording/section or raw count):** when the *same underlying decision* (including merged bullets inheriting touched status) is revised twice, check for genuine unresolved disagreement. If unified wait judgment requires a user decision, ask via the host's blocking question tool (fallback numbered chat list): `Proceed with the agreed next step` / `Hold off — keep discussing before the doc`.
- **Self-redirect:** if user feedback indicates the wrong skill (e.g., too small → `spec-work`, bug → `spec-debug`), stop `spec-brainstorm`, suggest the fitting skill, and offer to load it without arguing.

## Doc-Body Routing (When a Durable Plan Is Written)

Never emit a `## Synthesis` section or italic `"Captured at Phase 2.5"` notes. Route Stage 1/2 content into the Product Contract:
- Confirmed problem → `## Problem Frame` (distinct from proposed means)
- "What we're building" → `## Summary` (1–3 forward-looking lines)
- Stated bullets → `## Requirements` (R-IDs) + `## Problem Frame` context; genuinely session-settled choices route **once** to `## Key Decisions` with `session-settled:` provenance and `Governs R...` links (never fabricate deliberation on cold directives; keep technical choices as planning-owned KTDs)
- Inferred bullets & Trade-offs → `## Key Decisions` (with rationale)
- Out-of-scope & What's-not-in-scope → `## Scope Boundaries`
