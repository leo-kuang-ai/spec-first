# Reason Judge Protocol

## Refinement Flow & Isolation

`Author-A (or incumbent)` -> `Critic (adversarial; zero flaws valid, never flatter, 1–10 criteria)` -> `Author-B` -> `Synthesizer AB (unless debate/--no-synthesis)` -> `Blind Judge Panel` -> `Winner -> next incumbent`.

- **Isolation gate:** Cold-start workers require explicit dispatch authorization and live capability; otherwise run inline, disclose shared context, and claim no independence.
- **Randomized judging:** Pass ONLY actually produced candidates (`A`/`B`, optional `AB`) under randomized labels (map retained in `lineage.md`). Resolve majority ranking via identity map; keep tied incumbent on tie (no convergence increment on fresh tie); never select absent `AB`; consensus never overrides source evidence or auth.

## Convergence, Domain Criteria & Outputs

- **Stop modes:** `convergent` (winner repeats `N` times, def `3`), `creative` (iteration limit only), `debate` (no synthesis). **Oscillation guard:** advise early stop on 5+ incumbent flips in 8 rounds.
- **Domain criteria:** `Software` (scalability/maintainability/perf/security/simplicity), `Product` (market/feasibility/diff/risk/timeline), `Business` (ROI/risk/alignment/resources/reversibility), `Security` (coverage/FP/practicality/compliance), `Research` (testability/novelty/evidence/explanatory), `Content` (clarity/accuracy/engagement/completeness/actionability).
- **Files:** `reason-results.tsv` (`round\ttimestamp\tcandidate_label\tjudge_verdict\tconvergence_count\tdescription`), `lineage.md`, `summary.md`, `handoff.json`.
