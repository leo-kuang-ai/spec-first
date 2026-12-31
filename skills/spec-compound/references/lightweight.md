# Lightweight Mode

Read only the private-scratch setup (`references/research.md`), candidate validation (`references/assembly.md`), and publication rules (`references/promotion.md`). Single-pass, **no subagents, no parallel tasks, no session history, no Phase 2.46 enhancement, no separate semantic validator, no `CONCEPTS.md` creation/seeding, no instruction-file edits.** Valid ONLY for low-risk, bounded, source-grounded, verified learnings (high-risk learnings—security/authorization, data integrity, migration/release, privacy/compliance, irreversible mutations—never enter Lightweight; headless forces Full). Reduced research never waives semantic promotion.

## Single-Pass Steps

1. **Extract & bind source:** record full commit ID or cited working-tree paths + SHA-256 digests; scan host-injected `"user's auto-memory"` if present (tag adopted notes `(auto memory [claude])`); read defining source lines before code-behavior claims; cite PR numbers over bare SHAs.
2. **Classify:** read `references/schema.yaml` and `references/yaml-schema.md` → track, category, filename.
3. **Prepare minimal private candidate:** create verified owner-private scratch; check exact proposed final path (if same problem, update in place preserving unrelated metadata + `last_updated: YYYY-MM-DD`; if different problem, pick a distinct filename). Assemble `<private-scratch-dir>/learning-candidate.md` from `assets/resolution-template.md` with grounded `source_refs`, concrete `invalidation_condition`, and YAML-safe quoting (leave final path untouched; record existence + SHA-256).
4. **Update-only vocabulary candidate & discoverability:** if `CONCEPTS.md` exists, read `references/concepts-vocabulary.md` and prepare neighborhood refinements privately as `<private-scratch-dir>/concepts-candidate.md` (record SHA-256; never create/seed). Assess discoverability from active instructions already in context (`no gap` / `gap noted - instruction-file tip emitted` / `not applicable - no active project instructions`); never open or edit instruction files.
5. **Mechanical promotion gate:** run `$SKILL_DIR/scripts/validate-frontmatter.py --promotion <candidate-path>` (or the 4-item manual checklist from `references/assembly.md` if unresolvable; disclose manual check).
6. **Mechanical claims check:** run `$SKILL_DIR/scripts/validate-doc-claims.py` with `--repo-root`, `--target-path`, and `--source-ref <commit>` (or rechecked working-tree digests); adjudicate all FLAG/NOTE/degraded Git results per `references/grounding-validation.md`.
7. **Inline semantic promotion & atomic publication:** re-read defining source lines at the bound commit/digests, confirm low-risk/resolved/grounded/valid `invalidation_condition`, then apply `references/promotion.md` per-target atomic publish (`Documentation skipped` on failure/drift; exact partial report on mid-publish failure).

## Success Output (Only After All Intended Writes Succeed)

```text
✓ Documentation complete (lightweight mode)

File created or updated:
- docs/solutions/[category]/[filename].md
[Vocabulary result + discoverability status + any manual/degraded validation note]

[Optional Tip if active AGENTS.md/CLAUDE.md omits docs/solutions/ or refined CONCEPTS.md]

Note: Created in lightweight mode. Re-run spec-compound in a fresh session for overlap research, specialized reviews, and semantic grounding validation.
```
Suggest `spec-compound mode:refresh` only for an obvious narrow target.
