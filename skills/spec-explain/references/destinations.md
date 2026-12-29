# Phase 4: Destinations, Consent, and Improvement Handoffs

MUST read before rendering menus or acting on destinations. Local file and Leave it are always available.

## Menu & Per-Option Flows

Detect live connectors/tools/MCPs; if visible options exceed host menu caps, use numbered chat options. Ask destination once; obtain audience re-render preference (for external surfaces) and explicit public-destination confirmation in SEPARATE asks (naming a destination != confirmation; missing confirmation cancels send and keeps `.spec-first/workflows/spec-explain/<run-id>/explainer.<html|md>`).

- **Artifact surface:** Re-emit body-only HTML fragment (strip `<!doctype>`/`<html>`/`<head>`/`<body>`, keep inline `<style>`, metadata header, composition footer, zero external requests); return published URL/ref while retaining full standalone `$RUN_DIR` file.
- **Local file:** Copy `$RUN_DIR/explainer.<html|md>` to user path (creating parent dirs; rebase Markdown source links from final destination, or keep repo-relative `path:line` if unknown), and offer host open command (`open`/`xdg-open`/`start`) or print path.
- **Send to Thinkroom:** Only render when a Thinkroom skill/MCP/CLI exists; follow its schema, return doc ref, or fall back cleanly to Local file on error.
- **Leave it:** Materialize under `.spec-first/workflows/spec-explain/<run-id>/explainer.<html|md>` via private temp + atomic rename and report repo-relative path (never leave `$RUN_DIR` as sole copy).

## Improvement Handoffs (Post-Destination Only)

Skip if interaction is unavailable or consent is open; never auto-trigger:
- New capabilities -> `spec-ideate` (if accepted)
- Code clarity -> `spec-code-review mode:simplify` (if accepted)
- UI/UX polish -> user-run only: render ONE form (`/spec-polish`, `$spec-polish` on Codex, or `/skill:spec-polish` on oh-my-pi)
- Contradicted repo docs -> `spec-compound mode:refresh` (never edit repo memory here)
