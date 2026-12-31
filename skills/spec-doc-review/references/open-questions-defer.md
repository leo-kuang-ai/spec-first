# Open Questions Deferral

Interactive mode ONLY (`mutation_policy: markdown-write`, Markdown-only). **Entry guard:** if `report-only`, STOP without searching for an append site and return the finding in the report-only envelope; never insert Markdown into HTML or ambiguous formats. Entries obey `references/rendering-floor.md` token/consequence rules and grant no apply authority.

## Append Flow

1. **Locate or create `## Deferred / Open Questions` (exact case):** if present (end or mid-doc), append inside it without creating a duplicate; if absent, insert at end of doc (above any trailing `---`/footer; after frontmatter if body empty).
2. **Locate or create `### From YYYY-MM-DD review` (ISO date):** append inside today's subsection if present; else create it as the last subsection with a preceding blank line (multi-day reviews get separate subsections).
3. **Prepare entry (no HTML comments, no `suggested_fix`, no full `evidence`):**
```markdown
- **{title}** — {section} ({severity}, {reviewer}, confidence {confidence})

  {why_it_matters}
```
(`{confidence}` is integer `50`/`75`/`100`; surface co-flagging personas if merged.)
4. **Idempotent compound-key dedup (same-day subsection only):** compute `normalize(section) + normalize(title) + why_fingerprint` from the final rendered visible text (`normalize` = lowercase, stripped punctuation, collapsed whitespace; `why_fingerprint` = first ~120 chars of rendered `why_it_matters` on word boundary, falling back to section+title if empty). Ignore legacy `<!-- dedup-key: ... -->` comments (strip if edited; never write new ones). On key collision compare full rendered consequence before suppressing (record suppressed duplicate in Coverage). Before retrying an unknown write, read back the subsection first; after a successful write, read back to confirm the entry appears once.

## Concurrent Edit Safety, Failure Path & Availability

- Re-read the document from disk before every append via the host's file-edit tool; if content/mtime changed unexpectedly, abort and enter the failure path below.
- **Failure sub-question** (blocking question tool, never silent failure):
  - Stem: `Couldn't append the finding to Open Questions. What should the agent do?`
  - Options: `A. Retry the append` | `B. Record the deferral in the completion report only (don't mutate the document)` (default if session disconnects) | `C. Convert this finding to Skip` (reason: `append to Open Questions failed: <error>`).
- **Upstream availability:** if the document is known unwritable at Phase 4 start, cache `append_available: false` so `walkthrough.md` and `bulk-preview.md` suppress Defer/option C up front (individual mid-run transient failures do not flip the session flag).
