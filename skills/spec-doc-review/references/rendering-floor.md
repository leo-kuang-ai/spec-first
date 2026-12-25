# Shared Rendering Floor

Single source of truth for human-facing findings across ALL surfaces (`walkthrough.md`, `review-output-template.md`, `synthesis-and-presentation.md` envelope, `bulk-preview.md`, and `open-questions-defer.md` token/consequence rules). Write in concise Simplified Technical English style: short direct sentences, one idea per sentence, consistent terms — shorten sentences, never drop coverage, evidence, or distinct consequences.

## Decision-First Field Order

Readers do not have the document or codebase open; they must be able to decide **Apply / Defer / Skip** directly. Each surface maps these invariants into its idiom (consequence legible up front with zero opaque tokens; recommendation unmistakably marked):
1. **Recommendation:** producer-owned `recommended_action` (`Apply` / `Defer` / `Skip`) stated up front.
2. **Consequence if unchanged (load-bearing):** one short sentence per distinct consequence — what breaks and for whom — with **zero opaque identifiers**.
3. **Change:** one intent sentence describing what the fix achieves and where it lives (prose intent, not raw markup).
4. **Basis:** <= 2 mechanism sentences; gloss every opaque token; **<= 2 opaque anchors total** in the default block.
5. **Trace on request:** omit multi-hop call paths/competing sites from default output; offer one line (`Ask for the call-path detail.`).

## Opaque-Token & Code-Span Policy

Classify opaque tokens (anything requiring opening the doc, tracker, or code) by function:
- **Navigation anchors (`R6`, `U3`, `KTD2`, `AE1`):** gloss at first mention with a short doc-derived handle (`R6 (suppress peer panels on low-stakes calls)`), bare on later mentions; universally understood section names (`Requirements`, `Open Questions`) need no handle. Keep section/ID + handle at discovery and re-resolve after renames/renumbering.
- **Provenance anchors (tickets, PRs):** gloss with role ONLY when it changes the decision (`PR #1776 (prior false-negative that shipped)`); else move to on-request trace.
- **Mechanism symbols (functions, files, line refs):** translate to decision role ("the retry-clearing path"); keep exact symbol only when precise scope drives the decision.
- **Code/block budget:** <= 2 inline backtick spans per sentence (space before/after each); **no diff blocks**; raw code blocks ONLY for <= 5-line genuinely additive content (summarize above 5 lines).
