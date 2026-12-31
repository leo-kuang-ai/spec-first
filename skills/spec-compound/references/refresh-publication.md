# Refresh Candidate Validation and Durable Publication

Read before assembling mutations and again at publication exit. **A candidate is never an Applied result** until every validation, digest check, durable rename, and post-write verification succeeds.

## 1. Private Candidates & Digest Snapshots

- Resolve normalized target repo and authorized write paths; record exact existence and SHA-256 of every target and planned deletion before writing. Never follow symlinks outside owner boundaries.
- Stage full candidates in owner-private scratch grouped by dependency cluster (vocabulary updates, canonical/successor docs, citation/catalog repairs, dependent deletions).

## 2. Mechanical & Semantic Validation

Run frontmatter validation (`SKILL_DIR` = directory of this skill's `SKILL.md`):
- Material rewrite (`Replace`, `Consolidate`, `Split`, worth cut):
  ```bash
  bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/validate-frontmatter.py" --promotion <candidate-path>
  ```
- Stale annotation write: pass `--stale-write` (`status: stale`, non-empty `stale_reason`, `YYYY-MM-DD` `stale_date`)
- Reference-only `Update`: omit `--promotion` (do not add learning frontmatter to `CONCEPTS.md` or catalog `README.md`)

Run claims verification against the recorded commit/digests at final destination:
```bash
bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/validate-doc-claims.py" <candidate-path> --repo-root <target-repo> --target-path <final-learning-path> [--source-ref <full-commit-id>]
```

- `exit 1` (`FLAG`s) blocks publication until repaired or explicitly justified (always remove drafting scaffold); review `NOTE`s even on `exit 0`. `exit 2` blocks publication.
- If Python scripts are unavailable, disclose `validator unavailable: <reason>` and check frontmatter delimiters, single top-level `source_refs` list / `invalidation_condition`, paths, relative links/anchors, and scaffold manually without claiming script pass.
- Approve each dependency group semantically (claims backed, normative guidance preserved, concrete invalidation, valid citations).

## 3. Atomic Publication Sequence

1. Re-verify every target and deletion SHA-256 right before write; any concurrent drift aborts that group cleanly without overwriting concurrent edits.
2. Stage same-directory temp files matching validated candidate bytes and publish via atomic rename in order: (a) approved `CONCEPTS.md`, (b) canonical/successor learnings, (c) citation and catalog `README.md` updates.
3. Re-verify destination bytes, resolved links, and non-empty Git/private backup before unlinking deleted/subsumed paths (never delete untracked/non-Git files lacking backup).
4. Remove clean temp/scratch artifacts on completion; on partial failure, list exact published/deleted/unchanged/pending paths, retain recovery files, and keep the incomplete group uncounted as Applied.
