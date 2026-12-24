# Markdown Rendering

Format-rendering rules for Markdown artifacts across skills; paired with each skill's section contract (`plan-sections.md`, `brainstorm-sections.md`, etc.).

## Hard Invariants

- **YAML frontmatter:** Standard `---` block at top with lowercase `snake_case` per-skill fields (stable across revisions; `status` is section-contract-owned — never invented or suppressed by the renderer).
- **ASCII heading anchors & repo-relative paths:** Keep headings ASCII for predictable anchors (`#implementation-units`) and all file references strictly repo-relative (never absolute paths).
- **Pure Markdown, no hard line wrapping:** No raw HTML (`<div>`, `<details>`, `<style>`). Let paragraphs flow without fixed-column wrapping.
- **Unified plan stable headings:** Use exact ASCII H2s for consumer wayfinding: `## Goal Capsule` (top-loaded before Product Contract and appendices), `## Product Contract` (with `### Requirements`), `## Planning Contract`, `## Implementation Units`, `## Verification Contract`, `## Definition of Done`, and optional `## Appendix`. Requirements-only artifacts omit plan-only sections rather than emitting empty placeholders.

## Format Principles & Section Anatomy

- **Plain ID prefixes (never bold):** `- R1. ...` and `### U1. ...` (not `- **R1.**`).
- **Content shape:** Use prose for narrative rationale; bullets for 3–5 multi-line parallel items; tables only when 5+ items share uniform columns (status, traceability, severity). Use bold leader labels in nested bullets (`- **Trigger:** ...`) instead of H4/H5 headings. Separate top-level H2s with `---` in substantial docs.
- **Section shapes:**
  - *Goal Capsule:* Lead with who sees what change and what stays unchanged (implementation-ready: approach rationale, review decision, observable acceptance check, producer required fields; requirements-only: outcome, product authority, open blockers; ideation uses its under-title candidate lead). No second summary.
  - *Requirements:* Plain `R<N>.` bullets grouped under bold inline capability headers when spanning multiple concerns (table when 5+ uniform rows need extra columns).
  - *Implementation Units:* `### U<N>.` with bold-leader bullets (Goal, Files, Patterns, Test Scenarios, Verification).
  - *Verification Contract / Definition of Done:* Tables naming concrete repo commands (e.g., `npm test`) rather than generic "run tests".
  - *KTDs / Key Flows / Acceptance Examples / Scope Boundaries:* Bold-titled bullets or numbered `KTD-N`; split Scope Boundaries into "Deferred" / "Outside identity" when helpful.
- **Diagrams & code:** Render diagrams as fenced `mermaid` blocks (`flowchart TB` default). Never draw ASCII/box-drawing wireframes (HTML-only; use mermaid layout flowchart or prose; use tables for quantitative data). Always tag fenced code blocks with language; use inline code for identifiers/paths/flags.
- **No process exhaust:** Exclude "Phase X" notes, `## Next Steps` pointers, italic completion timestamps, and agent-flow shepherding.

## Post-Write Audit

Verify: first visible prose states the core change/question/tradeoff standalone; plain unbolded IDs; zero HTML; repo-relative paths; H2 `---` separators on Standard/Deep docs; zero process exhaust; tables only for 5+ uniform items; complete required frontmatter.
