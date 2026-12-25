# Web Research Cache (V15)

Read before dispatching `web-researcher` or appending fresh research. Cache lives at `<scratch-dir>/web-research-cache.json` (`<scratch-dir>` resolved in `references/grounding.md` Phase 1; strictly run-local, never reused across invocations).

## Schema & Reuse Check

Array of `{key: {mode: "repo|elsewhere-software|elsewhere-non-software", focus_hint_normalized, topic_surface_hash}, result, ts}`.

Inspect ONLY this run's private `<scratch-dir>` (never sibling run dirs):
```bash
SCRATCH_ROOT="<private-scratch-dir-for-this-run>"
find "$SCRATCH_ROOT" -maxdepth 2 -name 'web-research-cache.json' -type f 2>/dev/null
```
Match requires identical full `mode` (`elsewhere-software` and `elsewhere-non-software` never cross-reuse), case-insensitive normalized focus hint, and `topic_surface_hash`. On hit, reuse `result` and note `"Reusing prior web research from this session — say 're-research' to refresh."` (on `re-research`, delete matching entry and dispatch fresh). After fresh dispatch, append to `<scratch-dir>/web-research-cache.json`.

- **`topic_surface_hash` (first 8 hex of SHA-256):** elsewhere modes hash normalized topic prompt + Phase 0.4 intake; repo mode hashes normalized focus hint + raw repo discriminator (`git remote get-url origin` -> `git rev-parse --show-toplevel` -> absolute CWD).
- **Degradation:** unreadable cache degrades cleanly to no reuse (disclose limitation; still require `external_research_authorization: authorized`).
