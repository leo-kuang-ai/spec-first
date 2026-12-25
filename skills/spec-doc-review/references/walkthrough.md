# Per-Finding Walk-Through

Interactive mode ONLY (`mutation_policy: markdown-write`). **Entry guard:** if `report-only`, STOP and return the report-only envelope in `references/synthesis-and-presentation.md`. Every terminal block obeys `references/rendering-floor.md`.

## Routing Question (Entry Point)

After anchor-100 `safe_auto` applies, ask the four-option routing question via the host's blocking question tool (pre-loaded per `references/modes.md`; numbered-list fallback ONLY if no tool exists or a call errors — never skip or emit narrative prose). Skip to Phase 5 if only FYI findings remain.

**Stem:** `What should the agent do with the remaining N findings?` (No option labeled `(recommended)` — routing is user-intent.)
- **A.** `Review each finding one by one — accept the recommendation or choose another action` -> walk-through loop below.
- **B.** `Auto-resolve with best judgment — apply per-finding edits the agent can defend, surface the rest` -> `references/bulk-preview.md` (all pending actionable findings; Cancel -> routing question).
- **C.** `Append findings to the doc's Open Questions section and proceed` -> `references/bulk-preview.md` (all pending in Open Questions bucket; suppressed when `append_available: false` with reason appended to stem; Cancel -> routing question).
- **D.** `Report only — take no further action` -> completion report -> Phase 5.

## Loop, Chains & Cascading

Iterate actionable findings (`gated_auto`/`manual`, anchor `75`/`100`, severity order `P0 -> P3`), always visiting any root with `dependents` BEFORE its dependents (orphaned dependents whose prior-round root was suppressed via R29 run standalone). Consume producer-owned `recommended_action` from synthesis 3.5b without recomputing it (`Apply` lacking `suggested_fix` was demoted to `Defer`).

- **Cascading root Skip/Defer:** announce `"Skipping/Deferring this root will auto-resolve N dependent finding(s): {titles}. Continue?"` and ask two options: `Cascade — apply same action to all dependents` (recommended) vs `Decide each dependent individually`. On Cascade: apply root action to dependents (Defer runs `open-questions-defer.md` inline with failure path; Skip records in-memory; annotated `cascaded from {root_title}`). Root `Apply` NEVER cascades.
- **Lazy withdrawal:** when a finding's turn arrives, if earlier answers in this run already resolve/contradict it, skip its block/question, emit a one-line user-facing withdrawal notice, and record `withdrawn` (except when the user explicitly chose `Decide each dependent individually` for that root's cascade). User-settled premise withdrawals (Skip/Defer/user fact) carry forward as rejected-class for R29; **Apply-triggered withdrawals are provisional** (never rejected-class; verified by R30 after batch Apply; failed/unknown writes return them to unresolved scope).

## Per-Finding Block, Stem & Menu

Print markdown terminal block first, then fire blocking question tool (plain text):
```markdown
## Finding {N} of {M} — {severity} {plain-English title}
Section: {section}
**What's wrong** — {why_it_matters}
**Proposed fix** — {prose intent from suggested_fix; <=2 backtick spans/sentence; no diff blocks; raw code <=5 lines only}
**Why it works** — {1–3 grounded sentences}
{Optional conflict-context line when personas disagreed}
```
- **Stem:** `Finding {N} of {M} — {severity} {short handle}.\n{Single yes/no action framing}?`
- **Confirmation between items:** one line (`-> Applied. Edit staged at "<section>".` / `-> Deferred...` / `-> Skipped.`).
- **Fixed four options (never reorder, never substitute `Acknowledge` here):**
  - `A. Apply the proposed fix`
  - `B. Defer — append to the doc's Open Questions section`
  - `C. Skip — don't apply, don't append`
  - `D. Auto-resolve with best judgment on the rest`
- Mark producer-owned `recommended_action` (A/B/C ONLY; never D) with `(recommended)`.
- **Adaptations:** `N=1` omits `Finding N of M` and option D. `append_available: false` omits option B, notes reason in stem, remaps `Defer` recommendation to `Skip` (noted on conflict-context line). Combined `N=1` + no-append shows Apply / Skip only.

## Per-Finding Routing & No-Fix Sub-Question

- **Apply:** add to in-memory Apply set (batched at end; no inline edit). **No-fix guard:** if merged finding lacks `suggested_fix`, do NOT add to Apply set; fire blocking sub-question:
  - Stem: `Apply isn't executable for this finding — the review surfaced the issue without a concrete fix. How should the agent proceed?`
  - Options: `A. Defer to Open Questions  (recommended)` (omitted if `append_available: false`, then Skip is `(recommended)`), `B. Skip — don't apply, don't append`, `C. Acknowledge without applying — record the decision, no document edit` (dedicated `Acknowledged` completion bucket; carries forward as rejected-class for R29; does NOT cascade). Defer/Skip on a root still triggers cascade prompt.
- **Defer:** invoke `references/open-questions-defer.md` inline (position holds during Retry/Record-only/Convert-to-Skip).
- **Skip:** record in-memory, no side effects.
- **Auto-resolve remaining (D):** exit loop to `references/bulk-preview.md` for current + undecided findings (`K already decided`; Cancel returns to current finding).
- **Override rule:** preset actions only (no inline freeform fix authoring; user can Skip/Defer and edit externally).

## State, Batch Apply & Unified Completion Report

State is **in-memory only** (Apply set, decision list, cursor; interrupted walk-through discards pending Apply cleanly, while already-executed Open Questions appends remain on disk; no cross-session persistence).

At loop exit: apply the accumulated Apply set directly in one pass via host edit tool (no fixer subagent; defensive no-fix check skips any fixless item into failures rather than aborting batch), then run R30 readback (`references/synthesis-multi-round.md`).

**Unified completion report (all Interactive terminal paths):**
- Order (omit zero-count buckets): (1) **Failures** above list; (2) per-finding entries grouped as `Applied / Deferred / Skipped / Acknowledged / Withdrawn` (with title, severity, action, append location / skip reason / ack reason / settling trigger); (3) summary counts (`N applied, ...`); (4) Coverage (FYI, residual concerns); (5) end-of-review Verdict.
- **Zero-findings degenerate case (after `safe_auto`, routing skipped):**
  - Clean: `All findings resolved — N fixes applied.\n\nVerdict: Ready.`
  - With FYI/residual: `All actionable findings resolved — N fixes applied. (X FYI observations, Y residual concerns remain in the report.)\n\nVerdict: Ready.`
