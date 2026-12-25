# Research Inputs

For an authorized dispatch, retry a pre-launch argument rejection at most once (preserving scope/capabilities). Queue capacity-limited work until a slot frees; repeated zero capacity or other launch failures fall back inline using the same contract and scratch path. Always collect an already-launched worker's outcome before retrying; disclose substitutions without claiming independent coverage.

Inline the contents of required skill-local contracts (`references/schema.yaml`, `references/yaml-schema.md`) into any dispatched worker prompt (resolve `SKILL_DIR` explicitly; pass repo and scratch paths). Scratch is ephemeral; only the orchestrator publishes durable files.

### Phase 0.5: Auto-Memory Scan

If a host-injected `"user's auto-memory"` block (Claude Code only) is already present in system prompt context, scan semantically for relevant notes; if found, pass as a labeled supplementary block (`conversation history and codebase findings take priority`) and tag any adopted notes with `(auto memory [claude])`. Otherwise skip silently.

### Phase 1: Research

The parent owns classification (`context.json`) and body drafting (`solution.md`) because they require full session evidence (failed attempts, reasoning). Missing session evidence stays an explicit gap—never reconstruct history from the final diff.

Search related docs inline for small corpora; delegate Related Docs Finder only when corpus size warrants separate context AND Dispatch Authorization Boundary is satisfied. Absent/empty corpus → explicit empty `related.json`; incomplete/unreadable search → record limited coverage (never claim no overlap).

**Private scratch setup (before any dispatch):**
```bash
RUN_ID=$(date +%Y%m%d-%H%M%S)-$(head -c4 /dev/urandom | od -An -tx1 | tr -d ' ')
umask 077
SCRATCH_DIR="$(mktemp -d "${TMPDIR:-/tmp}/spec-first-compound.XXXXXX")"
[ -d "$SCRATCH_DIR" ] && [ ! -L "$SCRATCH_DIR" ] || { echo 'private scratch creation failed' >&2; exit 1; }
chmod 700 "$SCRATCH_DIR"
echo "$SCRATCH_DIR"
```

**Run-local orientation & source-tree binding:**
- Record current repo/worktree identity and dirty state; read root instructions and `CONCEPTS.md` directly (run-local only, never cached across runs/branches/worktrees; disclose unreadable sources).
- Before the first code-behavior claim, bind the source tree: record full commit ID (committed behavior) or cited file paths + SHA-256 digests (owned uncommitted behavior), and carry it into Assembly (leave claims unresolved if unavailable or mixed).
- Glob `docs/solutions/` fresh every run.
- Recheck private scratch ownership/non-symlink before atomic write (same-dir temp + rename). Artifacts: `context.json` (parent classification), `solution.md` (parent body draft), `related.json` (Related Docs Finder), `session-history.md` (session-history synthesis when run). Dispatched workers confirm non-empty write and return only the path—or return full output inline if `RUN_ID`/write failed.
- Run session history (Full interactive with separate explicit restricted-read authorization only) after/alongside research; without authorization, record `restricted_read_authorization_missing` and skip session roots/schemas.

### Research Roles

1. **Parent Classification (`context.json`):**
   - Read `references/schema.yaml` and `references/yaml-schema.md`; never invent enum values, categories, or fields (preserve local terms in `module`/`tags`).
   - Determine track (`bug`: `symptoms`, `root_cause`, `resolution_type`; `knowledge`: `applies_when`, bug fields optional), category path, and filename `[sanitized-problem-slug].md` (no date suffix—`date:` frontmatter is canonical).
   - Write YAML frontmatter skeleton (including `category:`, `source_refs:`, `invalidation_condition:`), category dir, filename, and track.
2. **Parent Body Drafting (`solution.md`):**
   - Preserve failed alternatives, unique measurements, cross-file invariants, and root-cause reasoning. Incorporate auto-memory as supplementary only (note contradictions).
   - Ground every code-behavior claim in the defining source line (cite symbol + path; soften/attribute unverifiable claims). Cite PR numbers over bare commit SHAs; phrase unmerged fixes as pending (`"fix opened in #N, unmerged as of this writing"`).
   - **Bug track sections:** `Problem`, `Symptoms`, `What Didn't Work`, `Solution` (before/after code), `Why This Works`, `Prevention` (concrete tests/lint/config).
   - **Knowledge track sections:** `Context`, `Guidance`, `Why This Matters`, `When to Apply`, `Examples`.
3. **Related Docs Finder (`related.json`):**
   - Grep-first pre-filter across `docs/solutions/` (including aliases across categories): run parallel case-insensitive native content searches on frontmatter (`title:`, `tags:`, `module:`, `component:`). Narrow if `>25` candidates; broaden to body if `<3`. Read first ~30 lines (frontmatter) to rank, then full-read strong/moderate matches only.
   - Assess **semantic overlap** (problem, root cause, applicability, solution, prevention—not word counts): **High** (same lesson + conditions), **Moderate** (distinct cause/condition/remedy), **Low** (contextual only). Flag stale/contradicted docs as refresh candidates. Never authorize consolidation/deletion.
   - Related GitHub issues: prefer `gh issue list --search "<keywords>" --state all --limit 5`, fallback to GitHub MCP if connected, else skip and note.
