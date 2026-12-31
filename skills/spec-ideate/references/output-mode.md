# Ideate Output Mode & Resume

Read before Phase 0 (including before any artifact resume or write).

## 0.0 Resolve `OUTPUT_FORMAT` (Exclusive: `html` OR `md`, Never Both)

Read `<repo-root>/.spec-first/config.local.yaml` (`git rev-parse --show-toplevel`; skip if no git root/file; no second config hierarchy). Precedence:
1. **In-prompt request:** explicit `output:md`/`output:html` or plain-language request about *this document's* format (never trigger on subject matter like "HTML export feature"). Strip only literal flag prefixes (`output:`, `mode:`); pass `<word>:<word>` prefixes (`feat:`, `fix:`, `chore:`) verbatim. Empty `output:` falls through; unknown `output:<val>` drops token, falls through, and emits above Phase 5 menu: `Ignored unknown output: value '<val>' — using <resolved_format> instead.`
2. **User-stated preference** already in context/session/instructions (overrides config; do not search files for it).
3. **Config:** active (non-commented — ignore `#` lines) `ideate_output: md|html`.
4. **Default:** `html` (human-scannable discovery artifact).
5. **Pipeline override:** pipeline or `disable-model-invocation` contexts force `md`.

Defer loading `references/ideation-sections.md` and format-rendering refs (`markdown-rendering.md`/`html-rendering.md`) until Phase 4.1 write time. `output:` does NOT auto-propagate to `spec-brainstorm` in Phase 5.

## 0.1 Recent Ideation Resume Check

If `<repo-root>/docs/ideation/` exists, scan `*.md` / `*.html` from the last 30 days. Offer to (1) continue or (2) start fresh ONLY when topic/path/subsystem overlaps or an open-ended recent doc exists AND issue-tracker intent matches (never cross-resume issue vs non-issue docs).

On continue: read existing doc, summarize prior exploration, preserve prior ideas and rejection summary, and update the existing file in place. Resume format precedence: explicit `output:` this run (writes new-format file, leaves original intact) > resumed file extension > config > default (`html`), with pipeline override still forcing `md`.
