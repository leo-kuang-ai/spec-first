# Approach Altitude

Loaded from Phase 0.1a (explicit request or accepted proactive offer) to produce a grounded **approach-plan** (how the deliverable will be made) and hold at a checkpoint. Preserves the **code vs. knowledge-work** boundary — `spec-plan` never writes or runs code.

## Stages 1–4

1. **Light recon (cheap grounding):** Skim inputs enough to name concrete bridges (e.g., PDF headings + sampled spans, codebase entry points/module shape — not a full read). If inputs are absent, emit a provisional/ungrounded approach without blocking. Hide recon plumbing (Veil of value).
2. **Compose chat-first approach-plan (file-optional):** Concisely cover how each input will be mined, synthesis/sequencing strategy, deliverable outline, key forks to confirm, and open questions (no software Implementation Units unless the deliverable itself is a software plan).
3. **Checkpoint (blocking question tool; sequence orthogonal axes):**
   - First: `"Execute now, or save for later?"` (offer deepening with save-for-later).
   - Then (only if executing now and domain is unclear): confirm code vs. knowledge-work deliverable.
4. **Route:**
   - **Save for later:** Persist portable agent-agnostic approach-plan to `docs/plans/` (add `execution: knowledge-work` for non-code; never set `artifact_contract: spec-unified-plan/v1` unless full software floor is present; offer deepening).
   - **Execute now — code:** Continue normal `spec-plan` from Phase 0.1b to produce the implementation plan, then hand off to `spec-work`.
   - **Execute now — non-code:** Set `execution: knowledge-work` in frontmatter, **persist** to `docs/plans/`, and invoke `spec-work` with the plan path via the host skill-invocation primitive (never just tell the user to run it).

## Disjointness From Other Approach Surfaces

- **Answer-seeking plan-of-attack** (`references/universal-planning.md`): non-blocking, discarded chat scaffold for non-software analytical questions.
- **Scoping synthesis** (Phase 0.7 / 5.1.5): scope checkpoint *inside* a committed implementation plan.
- **Deepening** (Phase 5.3): confidence pass on an *existing* plan (distinct from optionally deepening an approach-plan here).
