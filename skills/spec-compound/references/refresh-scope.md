# Scope Selection and Triage

Discover active learnings and pattern `.md` files under `docs/solutions/`, excluding `README.md` files (catalog indexes) and `_archived/` (flag `_archived/` in legacy report section only). When actions rename, consolidate, replace, or delete a catalogued doc, update catalog `README.md` rows mechanically in the same scoped cleanup without classifying `README.md` as a learning.

## Matching Order & Empty-Hint Guard

When a scope hint is given, filter in order and stop at the first match:
1. Subdirectory under `docs/solutions/` -> 2. Frontmatter (`module`, `component`, `tags`) -> 3. Filename -> 4. Content keyword search.
- **No matches:** In interactive mode, report and clarify. In `mode:non-interactive`, if a scope hint was supplied and matched nothing, report the miss cleanly and exit without widening to all docs (`"process everything"` applies ONLY when no scope hint was provided). If zero docs exist overall, recommend running `spec-compound`.

## Broad-Scope Triage (9+ Docs)

Read frontmatter, cluster by module/component, spot-check broken primary file links, and prioritize highest-impact clusters first (ask confirmation in interactive mode; process impact-ordered clusters directly in headless mode).
