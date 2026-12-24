# Output Mode And Artifact Paths

Read in full at Phase 0.0 and re-read at point of use before renderer selection, scoping confirmation, or path composition. Resolve `<repo-root>` via `git rev-parse --show-toplevel` only when repo-backed config or a rooted path is actually needed (an explicit user-supplied plan path needs no Git discovery; terminal no-artifact routes never probe config).

**Paths:** Plans live in `docs/plans/`; learnings in `docs/solutions/`; local config in `<repo-root>/.spec-first/config.local.yaml` (missing root/file falls through to defaults). Inside plans use **repo-relative** paths; user-printed chat paths default to absolute.

## Output Mode (`OUTPUT_FORMAT`, Exclusive: `md` OR `html`)

Precedence (highest first):
1. **In-prompt request:** Case-insensitive `output:md`/`output:html` or plain language about *this document's* format ("make the plan a webpage"), ignoring subject-matter formats ("add an HTML export feature"). `output:` alone -> no-op. `output:<unknown>` -> strip token, continue resolution, and print in delivery summary: `Ignored unknown output: value '<value>' — using <resolved_format> instead.` (use actual resolved format, never hardcode `md`).
2. **User-stated preference in current context** (session, memory, loaded instructions — overrides config; never open/search files to find it).
3. **Config:** Active (non-commented) `plan_output:` matching `md`/`html` in `.spec-first/config.local.yaml`.
4. **Default:** `OUTPUT_FORMAT=md`.
5. **Hard pipeline override:** LFG or `disable-model-invocation` always forces `OUTPUT_FORMAT=md`.

**Token parsing:** Strip only literal flag prefixes (`output:`, `mode:`, exact `confirm:auto`/`confirm:ask`, `delegate:`). Pass all other `<word>:<word>` tokens (`feat:`, `fix:`, `chore:`, `confirm:delete-account`) verbatim into the feature description.

**Renderer loading (only after `OUTPUT_FORMAT` settles on an artifact route):** `md` -> `references/markdown-rendering.md`; `html` -> `references/html-rendering.md` (paired with `references/plan-sections.md`).

## Scoping Confirmation (`SKIP_SCOPING_CONFIRM`, Default `false`)

Resolve at the scoping gate (`intake.md` Phase 0.7 / `final-review.md` Phase 5.1.5); **never** clears true Phase 0.5 product blockers. Precedence:
1. **In-prompt:** Exact `confirm:auto` / `confirm:ask` or equivalent plain language (explicit autonomous planning/writing/continuation with closed WHAT implies skip unless stage confirmation is requested; new stage confirmations win). Strip only `confirm:auto`/`confirm:ask`.
2. **User-stated preference in current context** (overrides config; do not search files).
3. **Config:** Active (non-commented) `plan_skip_scoping_confirm:` matching `true`/`false`.
4. **Default:** `ask` (moot in headless/pipeline runs, which already skip chat confirmation).
