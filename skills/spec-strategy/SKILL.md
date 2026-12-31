---
name: spec-strategy
description: "Create or update STRATEGY.md. Use when starting a product, changing direction or roadmap, or when spec-ideate, spec-brainstorm, or spec-plan need upstream product grounding. Not for PRDs or implementation plans."
argument-hint: "[optional: section to revisit, e.g. 'metrics' or 'approach']"
---

# Product Strategy

**Arguments:** `[optional: section to revisit, e.g. 'metrics' or 'approach']`

Maintain concise, durable `STRATEGY.md` using active host date context as product anchor for `spec-ideate`, `spec-brainstorm`, and `spec-plan` (never feature specs/PRDs `spec-brainstorm`, schedules/issue trackers, or plans `spec-plan` — name destination explicitly when declining scope creep). Ground questions in the repo (`references/grounding.md`), ask via host blocking question tool one question at a time (`free-form` for substance, single-select for routing), and never edit `author-approved` or unowned content. Map `positioning`/`approach` -> `Our approach`, `users`/`who it's for` -> `Who it's for`, `boundaries` -> `Not working on`.

## Workflow & Phase References

1. **Grounding (`references/grounding.md`):** Summarize product, users, and recent commits in 3–5 cited lines (separate intent from commit attention; handle empty repos cleanly; offer legacy `VISION.md`/`PRODUCT.md` **fold** vs **link** [default reversible link] when `STRATEGY.md` is absent).
2. **Route by file state:** Missing `STRATEGY.md` -> Phase 1; existing file -> Phase 2 (`references/update-run.md`, which MUST be read before drift check, summary, or section selection; preserves `author-approved` & multi-writer ordering while updating `last_updated` YAML only if present).
3. **First-run interview (`references/interview.md`, `references/strategy-template.md`):** Interview Target problem -> Our approach -> Who it's for -> Key metrics -> Tracks -> Stress test (`Resist a change when ...`, interview check only) -> Not working on (required) -> Milestones/Marketing (optional), capping pushback at 2 rounds/section, drafting cleanly per template headings/order, showing draft once, and suggesting `spec-ideate` / `spec-brainstorm` next.
