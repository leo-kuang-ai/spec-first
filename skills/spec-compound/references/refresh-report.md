# Refresh Summary Report Contract

Run `references/refresh-discoverability.md` first, then emit the complete Markdown report (or explicit JSON if requested) grounded strictly in verified filesystem outcomes. Never report scratch candidates as `Applied`.

## Summary Header

Count `Updated`, `Consolidated`, `Replaced`, `Deleted`, or `Marked stale` ONLY when published and verified at final paths (count verified stale-marker removals under `Updated`; keep partial publications uncounted and listed explicitly by path).

```text
Compound Refresh Summary
========================
Scanned: N learnings
Worth lens: off | audit-only | authorized | recommended-only

Kept: X
Updated: Y
Consolidated: C
Replaced: Z
Deleted: W
Skipped: V
Marked stale: S

CONCEPTS.md: <scanned, no qualifying terms | created with N entries (M seeded) | updated — N added, N refined, N folded, N scrubbed, N retired | repo-wide map created with N entries | changes recommended, not published | partial publication>
```

## Per-File & Mode Details

- List every scanned artifact: path, classification, concrete evidence (tag Claude auto-memory notes `(auto memory [claude])`), action taken or proposed, tool vs disclosed manual validation, inline vs independent semantic review, old->new refs (`Update`), canonical + merged content + deleted subsumed paths (`Consolidate`), worth-audit quoted recovery reasoning, and potential code regressions.
- **Headless mode (`mode:non-interactive`):** Never abbreviate. Separate **Applied** (verified published/deleted) from **Recommended** (blocked mutations, non-interactive worth items, failed validations, concurrent drift, recommend-only relocations/splits, category observations, named-guidance conflicts, unverifiable gaps, and discoverability suggestions).
- **Legacy cleanup:** If `docs/solutions/_archived/` exists, list archived files and recommend restore, delete, or consolidate.
