# Strategy Update Run

Required read before inspecting drift, choosing sections, or editing existing `STRATEGY.md`.

- **Shape & ownership (from current content, never git blame alone):**
  - `solely-owned`: uses house template headings (`Target problem`, `Our approach`, `Who it's for`, `Not working on`, `Key metrics`, `Tracks`, `Milestones`, `Marketing` or house equivalents) without foreign tool markers -> align headings/order cleanly within write auth while preserving untargeted bodies.
  - `multi-writer` (any foreign `##` or tool marker): NEVER reorder sections or rewrite foreign bodies; contribute/merge template meanings in place; minimal idiomatic edits on prose-only files without forcing frontmatter/template.
  - Preserve `author-approved` sections (heading + body + position) and unowned docs strictly untouched.
- **Update flow:** Summarize in 3–5 lines + scan full file for candidate drift signals (commit history is signal only, never a pivot verdict) -> target hinted section or ask user (drift candidates first) -> challenge via `references/interview.md` (max 2 rounds, keeping confirmed valid text, offering `Not working on` if missing in house format without duplicating equivalents) -> update `last_updated` ONLY if YAML frontmatter already exists, re-checking protected bounds before write.
