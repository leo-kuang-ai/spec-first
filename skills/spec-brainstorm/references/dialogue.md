### Phase 1: Understand the Idea

#### 1.1 Existing Context Scan

Classify each load-bearing gap in run-local reasoning as **source fact**, **current-user decision**, **open exploration**, or **planning-owned HOW** (ephemeral, no persistent table). Before asking a source-sensitive question, note the gap, source attempt/refs, Product Contract write target, and what WHAT planning would otherwise invent. For pure product preferences with no useful source, record `source_attempt: not-applicable` and skip ceremonial lookup.

- **Lightweight:** quick search for the topic/existing equivalents and move on.
- **Standard & Deep — two passes:**
  - **Product grounding:** prefer `STRATEGY.md`; read legacy `PRODUCT.md`/`VISION.md` only when `STRATEGY.md` is absent or lacks needed meaning. Extract by section meaning; explicit project authority and current-user decisions take precedence.
  - **Constraint Check (inline):** orient directly in the current target repo/worktree immediately before use—confirm git root/ref/HEAD and dirty state, then read active project instructions, `STRATEGY.md` (if present), and root `CONCEPTS.md` (if present, advisory vocabulary). Never reuse orientation across runs/branches/worktrees. Disclose degraded/unavailable sources honestly; never claim complete grounding.
  - **Topic Scan (grounding scout):** create an owner-only private scratch dir with `umask 077` + `mktemp -d "${TMPDIR:-/tmp}/spec-first-brainstorm.XXXXXX"` (reject symlink/non-dir, `chmod 700`, recheck before atomic write; ephemeral only, never sole durable evidence). Dispatch one extraction-tier subagent ONLY when `worker_dispatch_authorization: authorized` and `worker_dispatch_capability: available` (may run in background during user think-time); otherwise run the same bounded scan inline/serially and record the fallback reason.
    - **Scout brief:** search with native file/content tools, budget ~20 targeted range reads for `{topic}` (existing equivalents, relevant brainstorms/plans/specs, adjacent behavior, touched tables/routes/config/deps), write `<= 150` lines of verbatim quotes/snippets with `file:line` pointers to `{scratch-dir}/grounding.md` (extraction only, no proposals), and return a 3–5 line gist + absolute path.
    - Carry only the gist in dialogue; read `{scratch-dir}/grounding.md` on demand when specifics are needed, and pass only its path downstream. Wait for it before Phase 2 if still running.

Two scan rules:
1. **Verify before claiming:** read relevant source files before claiming any infrastructure exists or is absent (tables, routes, config, deps, models); label unverified claims as unverified assumptions.
2. **Defer HOW to planning:** keep schemas, migrations, endpoints, and topology out unless the brainstorm itself is a technical/architectural decision.

**Opt-in Slack context (Standard & Deep only, never auto-dispatch):**
- *Tools available + user asked:* read `references/agents/slack-researcher.md`; dispatch a generic subagent seeded with that prompt + topic summary only when Dispatch Authorization Boundary is satisfied (never by named agent type), else run bounded inline with recorded fallback reason.
- *Tools available + user didn't ask:* note `"Slack tools detected. Ask me to search Slack for organizational context at any point, or include it in your next prompt."`
- *No tools + user asked:* note `"Slack context was requested but no Slack tools are available. Install and authenticate the Slack plugin to enable organizational context search."`

#### 1.2 Product Pressure Test

Agent-internal scan of the user's opening for rigor gaps (not a user-facing checklist). Read `references/product-pressure-test.md` for per-tier lenses (Lightweight / Standard / Deep / Deep-product) and synthesis questions; note only gaps that actually exist and surface them during Phase 1.3.

#### 1.3 Collaborative Dialogue

Follow `references/interaction-rules.md`.

- **Decision-relevant conflicts:** when a user term conflicts with `CONCEPTS.md` or a behavior claim conflicts with verified code, surface the evidence before settling if it affects a product decision. Distinguish current behavior from intentional change; `CONCEPTS.md` is advisory (resolve chosen meaning in the Product Contract; never create/edit `CONCEPTS.md`—see `references/plan-write.md`).
- **Blindspot gate:** if Phase 0.3's unfamiliarity tripwire fired—or two consecutive answers show the user *cannot evaluate* substance—read `references/blindspot-pass.md` and offer the territory-scoped pass via blocking question before probing flagged territory. Never silently switch into teaching.
- **Dialogue discipline:** ask what the user is already thinking first; move broad (problem, users, value) → narrow (constraints, exclusions, edge cases); surface dependencies only when scope-material; challenge and propose alternatives.
- **Rigor probes:** each Phase 1.2 gap fires as a **separate** direct open-ended probe (never a menu, phrased per Interaction Rule 6), progressively interleaved before Phase 2. **Attachment** fires as the final rigor probe before Phase 2 when present in the opening (even if narrowing produced a shape). Record genuine uncertainty as explicit Product Contract assumptions rather than skipping probes.
- **Pre-exit integration check:** combine user-stated answers + defaults and probe any non-obvious cross-answer consequence open-endedly now (one probe per genuine combination effect)—do not punt avoidable questions to Phase 2.5 call-outs.

**Exit condition:** exit Phase 1.3 when (or the user explicitly wants to proceed): primary actor is known or marked unknown; desired outcome stated; key in/out-of-scope boundaries known; success criteria/acceptance signals known or recorded as assumptions; every Phase 1.2 gap probed or recorded as an assumption; no integration-check question pending.
