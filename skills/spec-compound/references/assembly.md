# Candidate Assembly And Grounding

Read `references/schema.yaml`, `references/yaml-schema.md`, and `assets/resolution-template.md` when assembling. Nothing in this file publishes durable targets (Phase 2.46 is `references/enhancement.md`; Phase 2.47 is `references/promotion.md`).

### Phase 2: Assembly & Candidate Validation

**Wait for all Phase 1 inputs** (`context.json`, `solution.md`, `related.json`, and `session-history.md` if run; authorization skip is terminal). Fall back to inline worker return only if its scratch artifact is absent/empty. Inspect cited existing docs before deciding overlap.

1. **Overlap action:**
   - **High** (same problem, root cause, solution): prepare an in-place update to the existing doc (same path/structure, preserve unrelated metadata & supported guidance, re-evaluate Classification Contract v2 fields, add `source_refs`/`invalidation_condition` if absent, add `last_updated: YYYY-MM-DD`, keep title unless framing shifted). If existing corpus already covers the lesson with no verified addition, write nothing and report the covering source. If consolidation spans multiple docs or removes distinct knowledge, recommend scoped `spec-compound-refresh`.
   - **Moderate:** create new doc + flag for Phase 2.5 consolidation review.
   - **Low/none:** create new doc normally.
   - If adding/editing a stale marker, pass `--stale-write` to validate all three fields + date; when guidance applies again, remove all three fields together.
2. **Incorporate session history (if relevant):** fold dead ends into `What Didn't Work` / `Context` and cross-session patterns into `Prevention` / `Why This Matters`, tagged `(session history)`.
3. **Assemble private candidate:** write `<private-scratch-dir>/learning-candidate.md` preserving `assets/resolution-template.md` section order (leave final `docs/solutions/**` untouched; record existing target existence + SHA-256 for drift detection).
4. **Frontmatter & mechanical promotion validation:** check against `references/schema.yaml` and `references/yaml-schema.md` YAML Safety Rules, then run the bundled validator (guarded for `$SKILL_DIR`):
   ```bash
   if [ -n "${SKILL_DIR:-}" ] && [ -f "$SKILL_DIR/scripts/validate-frontmatter.py" ]; then
     bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/validate-frontmatter.py" --promotion <candidate-path>
   else
     echo "Bundled validate-frontmatter.py not resolvable on this platform; applying the parser-safety and promotion checklist manually."
   fi
   ```
   - Exit 0 = mechanical shape passed; exit 1 = fix stderr-named field(s) and re-run until 0.
   - **Manual fallback (only if script unresolvable):** verify (1) exact `---` delimiters, (2) no unquoted ` #` or `: ` in unquoted top-level scalar values, (3) single top-level non-empty `source_refs` string array (quote implicit YAML 1.1 null/bool/number/sexagesimal/date tokens), (4) single top-level non-empty `invalidation_condition` string; disclose manual check in report. (Mechanical validation never replaces semantic promotion.)

### Phase 2.4: Vocabulary Capture

**Unconditionally read `references/concepts-vocabulary.md` first.** Scan the learning candidate AND surrounding conversation for qualifying domain terms, preparing any `CONCEPTS.md` change privately as `<private-scratch-dir>/concepts-candidate.md` (record existing `CONCEPTS.md` SHA-256; do not edit durable file before Phase 2.47).

- Verify behavior assertions against defining source in the bound tree before writing.
- **When creating `CONCEPTS.md` (Full mode only):** seed the learning's investigated area conservatively (clear core nouns only; defer borderline/class-name terms; repo-wide bootstrap belongs to `spec-compound-refresh`) under `# Concepts` with this preamble:
  > Shared domain vocabulary for this project — entities, named processes, and status concepts with project-specific meaning. Seeded with core domain vocabulary, then accretes as spec-compound and spec-compound-refresh process learnings; direct edits are fine. Glossary only, not a spec or catch-all.
- Apply the Mutation & Evidence Contract in `references/concepts-vocabulary.md` to the investigated coherence neighborhood (additions, refinements, synonym folds, scrubs) even when no new term qualifies; report every change (emit `"Vocabulary capture: scanned, no qualifying terms"` ONLY if unchanged). Prepare silently without prompting.

### Phase 2.45: Grounding Validation

Use the bound source version from Phase 1 (`--source-ref <full-commit-id>` for committed behavior; verify cited file SHA-256 digests for working tree; hold claims if version missing or digests drifted). **Read `references/grounding-validation.md` now.**

1. **Mechanical claims check (all modes):** never run `git fetch` without separate network/remote-ref authorization (otherwise use local refs and mark remote merge-state degraded). Run:
   ```bash
   SKILL_DIR="<absolute path of the directory containing the SKILL.md you just read>"
   bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/validate-doc-claims.py" <candidate-path> --repo-root <target-repo> --target-path <final-learning-path>
   ```
   Adjudicate every exit-1 flag (fix / annotate historical / confirm intentional—never auto-rewrite); use manual checklist if script unresolvable and disclose.
2. **Semantic grounding validator (Full & headless; skipped in Lightweight):** dispatch one read-only generic subagent using the template in `references/grounding-validation.md` (covering learning + `CONCEPTS.md` candidate) ONLY when Dispatch Authorization Boundary is satisfied; otherwise run inline with recorded fallback reason (non-independent). Apply verdicts and re-run mechanical check after any body edit.
