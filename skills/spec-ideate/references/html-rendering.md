# HTML Rendering

Format-rendering rules for HTML artifacts across skills; paired with each skill's section contract. Output mode is exclusive (HTML OR Markdown, never both). Consumers: human readers, report-only `spec-doc-review` (`mutation_policy: report-only`, `mutation_reason: html-artifact`, `fixes_applied: 0` — never invokes Markdown mutation paths), and `spec-work` **only** when the section contract marks the artifact as an implementation-ready software plan.

## Hard Invariants

- **Single self-contained HTML5 file:** CSS in `<style>`, SVG inline, images as base64 or inline SVG; no companion `.css`/`.js`/`.svg`. Only allowed external `<link rel="stylesheet">` is an open CDN webfont paired with an offline fallback font stack. No JS frameworks (small inline `<script>` for TOC/anchor permalinks only).
- **Visible metadata single source of truth:** Render all per-skill frontmatter metadata (including `artifact_contract`, `artifact_readiness`, `product_contract_source`, `execution` when present) as visible HTML text. Never emit hidden copies (`<script type="application/json">`, `data-*` mirrors, or `<meta name="created/origin">` duplicating visible headers); `<time datetime="...">` is acceptable as a parser hint.
- **Stable IDs as anchor AND visible text:** Every ID-bearing item (`R1`, `U1`, `A1`, `F1`, `AE1`, `KTD-1`) carries both `id="r1"` (ASCII-only class/ID/data names) and visible text (`R1.`) inside its heading or cell.
- **Visible provenance footer:** Include `<footer class="composition-signal">Composed <ISO-timestamp> by <skill> from <code><source></code></footer>` at document bottom.
- **Unified plan navigation & section anchors:** Include a visible top nav linking only existing sections, with exact visible headings adjacent to required anchor IDs:

| Logical Section | Required `id` |
| --- | --- |
| Goal Capsule | `goal-capsule` |
| Product Contract | `product-contract` |
| Product Requirements | `product-requirements` |
| Planning Contract | `planning-contract` |
| Implementation Units | `implementation-units` |
| Verification Contract | `verification-contract` |
| Definition of Done | `definition-of-done` |
| Appendix | `appendix` |

## Style Precedence & Format Principles

- **Style precedence:** (1) in-session direction, (2) preferred stylesheet in loaded agent instructions, (3) `DESIGN.md` at worktree root / `docs/DESIGN.md` / `.spec-first/DESIGN.md`, (4) fallback default. Load `references/html-rendering-visuals-and-style.md` when applying custom styles/`DESIGN.md`, inline SVG diagrams, requirements wireframes, or advanced affordances.
- **Measure & layout:** Fallback centered container (`820–960px`, `margin-inline: auto`), running prose `max-width: ~70ch` (using `ch`/`rem`), allowing tables/diagrams/columns to break wider.
- **Content over source layout & prose authority:** Re-choose HTML shapes (tables/cards) by content rather than copying Markdown bullets; prose always governs over diagrams on conflict or completeness.
- **Reference-index hyperlinking (reference index only, never inline prose):** Never invent URLs. Link repo-relative paths to `<repo-url>/blob/<commit>/<path>` only when published web repo + exact commit + matching file are established (otherwise plain `<code>`); link GitHub PRs/issues (`#N`) to `<repo-url>/pull/N` or `/issues/N`; link external trackers only when workspace URL is established in loaded context.
- **Contrast, bold & chips:** Verify text contrast locally inside every tinted container (do not apply page-muted text over soft fills). Leave body `<strong>` at `color: inherit` (accent reserved for chips/links/borders). Keep chips/pills in a row uniform in shape/radius; differentiate chips, risk cards, and scope callouts via uniform full-surface tint + colored eyebrow/label — **never** a one-sided colored border/stripe.

## Section Anatomy

- **Goal Capsule:** Always-visible top panel (who sees what change + what stays unchanged; implementation-ready: rationale, review decision, observable acceptance check, producer authority/risk/stop fields; requirements-only: outcome, product authority, open blockers; ideation uses under-title candidate lead).
- **Requirements:** Group by concern under bold inline headers/sections first, then use `<table>` at 5+ uniform items per group (visible R-ID column; optional reverse-traceability column).
- **Implementation Units:** Repeating `<article>` cards with visible ID chip (`U1`), descriptive `<dl>` strip (`Goal`, `Files`, `Dependencies`), and secondary content (`Approach`, `Test Scenarios`, `Verification`, `Patterns`) inside **default-closed** `<details>` (load-bearing at 3+ units; omit `<details>` only if single unit with no secondary content). Render directive fields like `Execution note` as tinted advisory callout cards, not passive `<dl>` pairs.
- **Key Technical Decisions / Risks / Scope Boundaries:** Flat scannable cards (not collapsible); Risks/Scope use color-coded eyebrow + optional subtle full-card tint (no one-edge stripe).

## Agent-Consumability Rules

Downstream agents read HTML as text source (not DOM parse), so semantic structure **is** the extraction contract:
- Use semantic elements (`<section>`, `<article>`, `<dl>`, `<table>`, `<details>`/`<summary>`) over `<div>` soup.
- Render field labels as visible text (`<dt>GOAL</dt><dd>...</dd>`), never attributes (`data-field="goal"`).
- Keep IDs (`U1.`, `R1.`) as visible text and match section heading text verbatim to the section contract (use eyebrows/sub-headings for editorial framing).
- Never hide meaning in CSS `::before { content: ... }` or background images; keep element/ID/label structure stable across visual refreshes.

## Post-Compose Audit

Check: first visible screen states core change/question/tradeoff; single self-contained file; zero hidden metadata mirrors (`application/json`, `data-*`, `<meta name="created/origin">`); stable IDs as both `id=""` and visible text; exact contract section headings; visible `<footer class="composition-signal">`; default-closed `<details>` (no `open` attribute inside repeating cards; keep ranked ideation cards outside `<details>`); within-section sub-nav for 6+ repeating cards; uncolored body `<strong>`; no one-edge colored stripes; legible SVG labels complementing standalone prose; no JS frameworks; distinct heading hierarchy; no leaked template placeholders or process exhaust.
