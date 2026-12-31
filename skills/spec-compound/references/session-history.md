# Session History

Run ONLY in interactive Full mode with **separate explicit restricted-read authorization** (skipped in Lightweight & headless; without authorization, record `restricted_read_authorization_missing`, do not inspect session roots/schemas, and continue to Phase 2). Restricted-read authorization does NOT grant worker dispatch authority (`references/modes.md` governs synthesis dispatch vs. inline non-independent synthesis).

## Session Context & Tight Payload

After authorization, resolve branch (`git rev-parse --abbrev-ref HEAD`) and repo root (`git rev-parse --show-toplevel`) as separate commands (skip branch filter on detached HEAD/error; use CWD outside Git). Keep payload tight (never pad with extra context blocks or keyword lists):
- Session context (repo name + branch, if resolved), time window (`7 days` default), one-sentence concrete `problem_topic`, filter rule (`"Only surface findings directly relevant to this specific problem. Ignore unrelated work from the same sessions or branches."`), and output schema (`What was tried before` / `What didn't work` / `Key decisions` / `Related context`, omitting empty sections).
- Session history is the final Phase 1 input—never pause or emit a user summary when it returns (`no relevant prior sessions` is a valid input).

## Stage 1: Cheap Discovery + Metadata Probe

Resolve `SKILL_DIR` inline in each shell block; if bundled scripts are missing under `"$SKILL_DIR/scripts/session-history/"`, log the skip visibly and continue to Phase 2:

```bash
SKILL_DIR="<absolute path of the directory containing the SKILL.md you just read>"
if [ -f "$SKILL_DIR/scripts/session-history/discover-sessions.sh" ] && [ -f "$SKILL_DIR/scripts/session-history/extract-metadata.py" ]; then
  REPO_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
  REPO_NAME=$(basename "$REPO_ROOT")
  SCAN_DAYS="7"
  bash "$SKILL_DIR/scripts/session-history/discover-sessions.sh" "$REPO_NAME" "$SCAN_DAYS" --cwd "$REPO_ROOT" | tr '\n' '\0' | xargs -0 bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/session-history/extract-metadata.py" --cwd-filter "$REPO_ROOT"
else
  echo "Session history bundled scripts were not found in this skill's directory; skipping the session-history probe for this run."
fi
```

- Covers Claude Code, Codex, Cursor, and Pi (`~/.pi/agent/sessions/`, `cwd` but no git branch). Initial probe reads up to 200 head lines + 16 KiB tail (non-Cursor); strict `--cwd-filter` excludes missing/mismatched `cwd` before keyword scanning (same-named dirs ≠ same repo). `parse_errors` = I/O read failures; `files_without_metadata` = readable files lacking platform metadata.
- If `_meta.files_processed` is `0` → return `no relevant prior sessions`. If no branch matches (or Codex/Pi), re-run with 2–4 topic keywords (`--keyword K1,K2,...`). Keep at most **5** sessions (excluding current), ranked by branch match, keyword hits, size >30 KB, recency.
- **Escalation gate:** proceed to Stage 2 ONLY if >=1 retained candidate has a current-branch match or >=2 keyword matches; otherwise record `no relevant prior sessions` and skip extraction/synthesis.

## Stage 2: Extraction & Synthesis

Create owner-private scratch (`mktemp -d "${TMPDIR:-/tmp}/spec-compound-sessions-XXXXXX"`) and extract skeletons (plus `extract-errors.py` selectively for dead ends/recurring errors):
```bash
SKILL_DIR="<absolute path of the directory containing the SKILL.md you just read>"
if [ -f "$SKILL_DIR/scripts/session-history/extract-skeleton.py" ]; then
  bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/session-history/extract-skeleton.py" --output "$SCRATCH/<session-id>.skeleton.txt" < <session-file>
else
  echo "Session history bundled scripts were not found in this skill's directory; skipping the session-history probe for this run."
fi
```
Read `references/agents/session-historian.md` and pass its full content + `problem_topic`, `scratch_dir`, `output_path: <private-scratch-dir>/session-history.md`, `sessions` array, output schema, and filter rule. Worker writes `<private-scratch-dir>/session-history.md` atomically and returns only the path (or full prose inline on write failure). If synthesis fails, note it and continue without session context.
