# Next-Work Handoff

Use only at LFG closeout after reaching terminal state to offer optional continuity into a separately planned future area (never silently extend the completed plan).

- **Eligibility:** inspect the Step 1 canonical plan for a Product Contract section explicitly naming this plan's area, one or more unplanned future areas, and their relationships (never infer from generic non-goals, deferred implementation work, review residuals, or wish lists; exclude already planned/completed/absorbed/unsupported areas; if ambiguous, make no offer).
- **Selection (judgment criteria, not document order or points):** prefer the area with explicit priority, actionable now, enabled by completed work, unlocking the most downstream work, reducing foundational uncertainty, or benefiting from fresh implementation knowledge. Recheck against actual delivery result.
- **Offer before `<promise>DONE</promise>` (non-blocking; do NOT invoke `spec-handoff` yet):**
  - *Single winner:* `"The clearest next area is **<area>** because <reason>. If you want to continue it in a fresh agent session, I can create a \`spec-handoff\` for that work."`
  - *Real tie:* name the tied areas and offer a selection-focused fresh-session handoff.
  - *No ready candidate:* make no offer.
- **If user accepts later:** resolve `spec-handoff` verbatim from host catalog and invoke `create` with a compact pointer-first brief (never paste the prior Product Contract): Next-session objective, Recommended area/tie, Why next, Authoritative prior plan (repo-relative), Relationship to completed work, Actual delivery state, Carry-forward decisions, Assumptions to revalidate, Other candidates not selected, and Artifact boundary (separate new artifact citing prior plan; do not edit completed plan).
