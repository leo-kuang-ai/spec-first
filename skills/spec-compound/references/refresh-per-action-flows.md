# Phase 4: Per-Action Candidate Flows

Assemble all edits in owner-private scratch first and validate/publish strictly through `references/refresh-publication.md`. Never delete prior content until its replacement and citations verify at their final paths.

## Keep Flow

- Unchanged Keep stays read-only (note any verification gap or code conflict).
- Stale-marker removal requires independent evidence that guidance applies again: prepare a private candidate removing all three stale fields (`status`, `stale_reason`, `stale_date`) and verify target digest before publishing.

## Update Flow

Prepare a private candidate for reference/path/link/metadata repairs only (`refresh-worth-audit.md` owns worth-based shortening). For confirmed relocations, reconcile category frontmatter, update inbound citations + catalog `README.md` rows, rebase relative links to the destination, publish and verify destination/citations, then unlink the old source.

## Consolidate Flow

1. Select the canonical target by accuracy, breadth, and retrieval value.
2. Merge unique evidence, rejected alternatives, unverifiable plausible claims (with sources), and all surviving `invalidation_condition` triggers into a private canonical candidate.
3. Re-evaluate v2 frontmatter (`references/schema.yaml`, `references/yaml-schema.md`, `assets/resolution-template.md`), grounded `source_refs`, and concrete `invalidation_condition`; collapse duplicate catalog `README.md` rows to the canonical target.
4. Validate, publish canonical + citation repairs, verify final paths, then delete subsumed files.

## Split Flow (Recommend-Only in Headless)

With explicit split authorization, draft standalone successors from `references/schema.yaml`, `references/yaml-schema.md`, and `assets/resolution-template.md`, map inbound anchors/catalog rows per fragment, validate every successor and outgoing link, and publish/verify all fragments before unlinking the original (never unlink a surviving same-path target).

## Replace Flow

Draft sequentially (inline or one authorized replacement worker returning private draft only). Materially rewritten successors must re-evaluate v2 schema fields, `source_refs`, and `invalidation_condition`, dropping known-obsolete guidance.
- **Same-path Replace:** Overwrite original path after checks; preserve or repair cited anchors; never enqueue same path for deletion.
- **Different-path Replace:** Update all inbound citations, anchors, and catalog `README.md` rows to the new path; verify destination + citations before unlinking the old file.

## Delete Flow

Verify the full `references/refresh-classify.md` evidence gate (never mislabel worth-based cuts as accuracy auto-Delete), check inbound markdown citations, prepare decorative link/catalog removals, recheck target digests before unlink, and confirm Git or private recovery backup before removing.
