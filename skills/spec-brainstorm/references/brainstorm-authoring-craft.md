# Brainstorm Authoring Craft & Visualization Guidance (On-Demand)

Loaded from `references/brainstorm-sections.md` when composing/polishing multi-section brainstorm artifacts.

## Doc-Warranted Stress Test

Skip doc creation when **both** hold: (1) brief alignment produced no novel IDed scope/framing/decisions worth preserving, and (2) decisions flow naturally to `spec-plan`, commit message, or `docs/solutions/`. Example: confirming "upstream validation vs. null check" for a small bug fix needs no brainstorm doc; a multi-actor feature with contested scope and conditional behavior does.

## Prose Economy

- **Lead with the decision/outcome**, then reason, then background (one claim + support per paragraph).
- **One idea per sentence:** split any sentence needing multiple parentheticals or semicolon chains.
- **Requirement shape:** one sentence of intent + at most one qualifier; send multi-arm forks ("either A or B") to `Outstanding Questions`.
- **Cut hedges/intensifiers** ("critically", "deliberately", "explicitly", "genuinely", "actually", "simply") and **prefer verbs over nominalizations** ("Demote the grid", not "the demotion of the grid..."). Keep precision verbatim (IDs, dates, actors, domain terms, conditionals, exact thresholds).
- **Resolve in place:** rewrite or delete superseded text rather than stacking "resolutions" or strikethroughs (git holds history).
- **Named single-pass test (run before declaring written):** could a reader spot a contradiction in each section in one pass? Multiple parentheticals or two-outcome requirements fail—split or defer.

## Visualizations

Include a visual whenever a concept has **structural shape worth showing** (never skip just because prose reads clearly; never add decorative visuals for a one-line/single-field change): data-shape transformations, source-of-truth fan-out, state/lifecycle logic, multi-step flows, entity relationships, decision boundaries, quantitative comparisons, or UI/layout/screen-flow changes (**wireframe** in HTML; Mermaid/prose in Markdown). Place next to the illustrated Key Decision, Requirements group, or Flow (not a standalone section). **Diagrams complement prose and never replace standalone IDed text.**

## Agent Agency & Summary vs. Problem Frame

The section catalog is a floor, not a ceiling—add custom sections when content demands it, and choose per artifact whether Acceptance Examples sit in their own section or inline under Requirements. Keep `## Summary` and `## Problem Frame` distinct:

| Section | Question | Direction | Length |
|---|---|---|---|
| `## Summary` | What is proposed? (no problem recap) | Forward-looking | 1–3 lines |
| `## Problem Frame` | Why does this exist? (no remedy restatement) | Backward-looking / situational | Paragraphs |
