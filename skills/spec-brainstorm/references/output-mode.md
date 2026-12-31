#### 0.0 Resolve Output Mode

Determine `OUTPUT_FORMAT` before any other phase. Format is **exclusive** (`.md` OR `.html`, never both). Precedence: **in-prompt request > user-stated preference > config > default (`md`)**, with a hard pipeline-mode override.

**Config lookup:** resolve `<repo-root>` via `git rev-parse --show-toplevel`, then read `<repo-root>/.spec-first/config.local.yaml` with the native file-read tool (fall through silently if absent or unresolved).

1. **In-prompt request:** detect explicit format requests for *this document* (`output:md|html` shorthand or plain language like "make this a webpage"), case-insensitive, stripping the `output:` token from the feature description. Do not trigger on format words that are subject matter (e.g., "explore an HTML export feature").
   - `output:` (empty) → no-op, fall through.
   - `output:<unknown>` → drop token, fall through, and emit one note above the post-generation menu using the actual resolved format: `Ignored unknown output: value '<value>' — using <resolved_format> instead.`
2. **User-stated preference:** honor an `md`/`html` preference already in session context/memory/active instructions (overrides config). Do not search external files for it.
3. **Config:** use an **active (non-commented)** `brainstorm_output:` matching `md`/`html` (case-insensitive). Ignore lines starting with `#` (commented template examples).
4. **Default:** `OUTPUT_FORMAT=md`.
5. **Pipeline override:** LFG or any `disable-model-invocation` context forces `OUTPUT_FORMAT=md`.

**Token parsing:** strip only literal-prefix flag tokens (`output:`, `mode:`, `delegate:`); preserve other `<word>:<word>` tokens (`feat:`, `fix:`, `chore:`) verbatim.

**Defer rendering refs:** load `references/markdown-rendering.md` or `references/html-rendering.md` at Phase 3 only. `output:` does NOT auto-propagate to `spec-plan` (which resolves `plan_output` independently); explicit conversion reports old and new canonical paths, and pipeline mode writes the canonical `.md` path while leaving any `.html` sibling untouched.
