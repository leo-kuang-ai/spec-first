# Scoping Synthesis

Loaded at Phase 0.7 (Solo, pre-research) or Phase 5.1.5 (Brainstorm-sourced, pre-write). Scoping synthesis is a **scope/decisions checkpoint**, never a plan preview: surface scope, architecture posture (`reuse / extend / compose / new`), and scenario-level test scope — **never** Implementation Units, file paths (unless the path itself is the fork), PR/commit sequencing, effort estimates, flags, JSON shapes, status codes, exact errors, signatures, SQL, or numerical attestations ("all 9 requirements covered").

## Stage 1 (Internal Draft) -> Stage 2 (Chat Output)

1. **Stage 1 (internal only — never paste verbatim):** Draft three buckets: **Stated** (explicit user/origin anchors), **Inferred** (agent bets filling gaps), and **Out of scope** (deliberate exclusions). In rich-context sessions, compress proactively: upstream-validated facts are Stated, and plan-body specifics still stay at decision altitude.
2. **Stage 2 (chat output — summary leads, call-outs follow; no framing block above, no floating questions):**
   - **Solo (Phase 0.7):** Forward-looking **Scope claim** + **Call outs**.
   - **Brainstorm-sourced (Phase 5.1.5):** **Brainstorm-scope restatement** (1–2 sentences in origin vocabulary) + **Plan-specific scoping decisions** (HOW coverage, adjacent work, scenario test scope) + **Call outs**. Read from the upstream Product Contract (not a `## Synthesis` section).
   - **Pre-emit mechanical scan:** Strip all bare IDs (`AE\d+`, `R\d+`, `F\d+`, `A\d+`, `U\d+` -> plain names) and non-fork file paths. Omit `"Call outs:"` header when zero forks survive.

| Plan Depth | Restatement (Brainstorm) | Scope Claim / Scoping (Ceiling) | Call-Outs Typical / Cap |
| --- | --- | --- | --- |
| Lightweight | 1 sentence | 1–3 lines prose | 0–2 / 3 |
| Standard | 1–2 sentences | 3–5 lines or 2–4 bullets | 1–3 / 4 |
| Deep | 1–2 sentences | 4–6 lines or 3–6 bullets | 2–5 / 6 |

- **Affirmability + Keep + Detail tests:** Keep a call-out only if the user can affirm/redirect it **without reading code** AND it is a real fork, non-obvious behavioral default, non-obvious exclusion, or cheap-now-expensive-later correction (cut mechanical/deferred-impl items). Each bullet must be **1–2 lines conversational max**; if over cap or 4+ lines, collapse sub-decisions into one higher-level fork.

## Confirmation, Auto-Proceed & `SKIP_SCOPING_CONFIRM` Templates

Check Phase 0.5 product blockers first (never bypassed). When WHAT is closed and autonomous planning/writing/continuation is authorized, proceed without reconfirming unless stage-by-stage confirmation was requested (mark as authorized execution, not item-by-item user review). Merging user revisions neither revokes existing execution authorization nor acts as manual confirmation if new substantive decisions/permissions arise.

- **Lightweight + 0 call-outs (mandatory announcement):**
  ```text
  Planning: [1-3 line summary]

  No open decisions to weigh in on — proceeding to [research / plan-write]. Interrupt if I have the scope wrong.
  ```
- **Opt-in `SKIP_SCOPING_CONFIRM` (`confirm:auto` / config, any tier):**
  ```text
  Planning: [1-3 line scope claim]

  Scoping confirmation is off, so I'm proceeding to [research / plan-write] without waiting. Inferred scope is recorded under Assumptions in the plan — interrupt if I have it wrong.
  ```
- **Solo confirmation (when waiting; add "and our brief discussion" only if Phase 0.4 had dialogue):**
  ```text
  Based on your request, here's the scope I'm proposing to plan against:

  [scope claim]

  **Call outs:** (omit header if 0)
  - [1-2 line decision-level fork]

  Confirm and I'll proceed to research, drawing on this scope. (You can also redirect to /spec-brainstorm if this is bigger than you initially thought — I'll stop here and load it for you.)
  ```
- **Brainstorm-sourced confirmation (when waiting):**
  ```text
  The brainstorm scopes [1-2 sentence restatement in origin vocabulary].

  This plan [plan-specific scoping decisions].

  **Call outs:** (omit header if 0)
  - [1-2 line plan-time fork]

  Confirm and I'll write the plan next, drawing on the brainstorm, research, and this synthesis.
  ```

## Circularity Soft-Cut, Headless Mode & Self-Redirect

- **Soft-cut:** Track touched decision dimensions across rounds (by underlying decision, not phrasing; merged call-outs inherit touched status). Fire the blocking question **only** when the same dimension is revised twice: `Proceed and continue to [research / plan-write]` vs `Hold off — keep discussing before continuing`.
- **Headless / pipeline mode:** Only after Phase 0.5 cleared every true product blocker (otherwise fail closed to Phase 0.5). Compose Stage 1 internal draft, skip Stage 2 and announcements, and route Inferred bets to Planning Contract `### Assumptions` with source, impact, and invalidation conditions (never relabeled user-confirmed; KTDs/units may cite them).
- **Self-redirect:** If user signals another workflow (`/spec-brainstorm`, `/spec-work`, `/spec-debug`), stop `spec-plan`, suggest it, and offer to load it without pushing back.

## Doc Shape After Confirmation (No `## Synthesis` Section, No Process Exhaust)

| Internal Draft Element | New / Legacy Unified Plan | Brainstorm-Sourced Enrichment (Byte-Preserved Product Contract) |
| --- | --- | --- |
| Stage 2 Summary | Product Contract `### Summary` (1–3 lines forward-looking; distinct from backward-looking `### Problem Frame`) | Goal Capsule or concise Planning Contract orientation (never touch Product Contract) |
| Stated | Product Contract `### Requirements` / `### Problem Frame` | Remain untouched in Product Contract; cite stable IDs |
| Inferred | Planning Contract `### Key Technical Decisions` / Units (interactive) OR `### Assumptions` (headless / `SKIP_SCOPING_CONFIRM`) | Same — never claim user approval on unconfirmed assumptions |
| Out of scope | Product Contract `### Scope Boundaries` (`#### Deferred to Follow-Up Work`) | Planning Contract `### Implementation Scope Boundaries` (product-scope changes return to producer) |
