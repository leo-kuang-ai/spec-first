# Blindspot Pass

Converts unknown unknowns into known unknowns by mapping the **decision surface** of an unfamiliar territory (never a tutorial—cut any item that does not end in a user decision, delegation, or deferral).

## Trigger & Territory-Scoped Gate

- **Opening signal:** user flags missing working knowledge ("I know nothing about X", "never touched auth", "don't know what's possible/what to ask").
- **Mid-dialogue signal:** two consecutive answers show the user *cannot evaluate* substance ("I don't know", "whatever you think", "you decide") on domain-judgment questions. Guard against over-firing: an expert who merely hasn't decided yet needs normal interviewing, not a map.
- **Territory-scoped gate:** questions about the user's own problem, users, evidence, and priorities proceed normally. Fire the offer **once per flagged territory** before the first substantive question into it via blocking question (never silently teach). On decline, do not re-offer—record recommended defaults as explicit assumptions. In pipeline/headless runs, never fire the offer (treat as declined).

## Offer

> Part of this sits in territory you've flagged as unfamiliar (<territory>). I can map the decision surface first — the decisions you'll face there, the realistic options for each, and what I'd default to — so you're choosing rather than guessing. Or we keep going with questions and I fill gaps with defaults recorded as assumptions. Which do you prefer?

Options: **Map the territory first** / **Proceed with questions** (defaults become assumptions).

## Building the Map (3–7 Items, <=4 Lines Each)

1. **Ground first:** for in-repo territory, use Phase 1.1 grounding dossier + targeted reads (never model knowledge alone); for external domains, use reachable web tools (when unavailable, label each item `Unverified — from model knowledge, not checked against current sources`).
2. **Surface settled ground:** if codebase/sources already answer a question, show the settled answer with citation rather than putting it in an option menu (never silently resolve off-screen).
3. **Hunt hazards:** wrong-by-default data, silent corruption, unwritten code conventions, reverted/half-built prior attempts.
4. **Item shape (ordered highest product-shape impact first; never pad to 7):**
   - Decision or hazard in user vocabulary (define unavoidable terms of art by what they unlock).
   - Why it matters *for this topic* (tied to what the user said; include ruled-out options here in one clause, never as strawman menu choices).
   - *Decisions only:* 2–4 defensible options (one-clause tradeoff each) + plain recommended default.
   - *Hazards:* no option menu or default (if a hazard forces a mitigation choice, make that a separate decision item).

## Re-Entering Dialogue & Universal Route

Ask **one** multi-select blocking question: *"Which of these do you want to walk through now? Anything unselected takes the recommended default, recorded as an explicit assumption."*
- **Selected decisions:** walk through one per turn as informed single-select menus.
- **Unselected decisions & hazards:** record recommended defaults/constraints as explicit assumptions (in Product Contract on software route, or wrap-up synthesis on universal route).
- **"I want to actually learn this one":** offer (never auto-fire) a `spec-explain` handoff for that item.
- Applies unchanged on the non-software universal route.
