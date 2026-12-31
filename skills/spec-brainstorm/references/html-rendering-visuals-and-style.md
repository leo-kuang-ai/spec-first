# HTML Rendering: Style Precedence, Diagrams, Wireframes & Affordances (On-Demand)

Companion to `references/html-rendering.md`; load when applying custom styles/`DESIGN.md`, authoring inline SVG diagrams or requirements wireframes, or using advanced HTML affordances.

## Style Precedence & `DESIGN.md` Rules

Apply in descending order: (1) in-session direction; (2) preferred stylesheet referenced in loaded agent instructions (inline short local/fetchable CSS into `<style>`, or compose in its spirit if non-inlinable — never link external layout/color stylesheets); (3) `DESIGN.md` discovered once at compose time in worktree root only (`git rev-parse --show-toplevel`, then `docs/DESIGN.md`, then `.spec-first/DESIGN.md` — never fall through to main checkout); (4) fallback default.

**Partial override split for `DESIGN.md`:**
- **Take literally (scale-independent identity):** color palette (respecting local contrast), font weight/style, OpenType features, radius character, and legible reading-canvas page background (white, off-white, or legible dark).
- **Own doc scale yourself:** body `~14–16px`, headings `~1.2–1.6×` body, readable paragraph spacing. Apply `DESIGN.md` sizes literally only when clearly doc-scaled (headings `<32px`); translate product/hero bright surface tokens (`#c0f0fb`) as tinted accents, not page background. Use partial coverage for what is defined and fallback defaults for the rest.
- **Skip decoration:** gradient orbs, hero photography, motion.
- **Open webfonts only:** Load only known open webfonts (e.g., Inter, Geist, Roboto) via CDN `<link>` + offline fallback. Treat bespoke/proprietary brand faces as unloadable; use declared fallback chains or family-matched system stacks, honoring `body`/`display`/`mono` roles (never promote display faces to body text).

## Inline SVG Diagrams

Render conceptual/quantitative diagrams (topology, sequence, flowchart, state, swim lane, bar chart) as **inline SVG** whenever the content warrants it — the wireframe exclusion for non-visual systems never suppresses conceptual diagrams. Diagrams accelerate standalone IDed prose and never replace it (text-reading downstream agents do not parse SVG geometry).

**SVG legibility checks before emitting:**
- **Zero stroke/text collisions:** Never let arrow strokes or shape borders cross text labels; reroute, reposition, or halo with `paint-order: stroke fill` matching diagram background (wide enough to mask the stroke without muddying glyphs).
- **True interior for skewed/rotated shapes:** Inset labels inside the actual geometry of parallelograms/isometric/stacked layers (or place outside with short leaders) so edges do not cut text.
- **Local arrow labels & routing:** Place arrow labels within `~10–15px` of the arrow midpoint; avoid long curves crossing unrelated boxes (reorder adjacent boxes, use numbered step badges, or short labeled channels).
- **Geometry first, fill semantics second:** Differentiate roles by shape (diamond = decision, rect = step, oval = start/end, parallelogram = data) and meaningful semantic fills (accent/warn) — avoid fragile subtle grey luminance tiers that break in dark mode/print.
- **Plan diagrams are authoritative:** Never add hedging captions ("directional sketch, not a spec") to plan SVG diagrams; prose-is-authoritative already governs conflicts.

## Wireframe Mockups (Requirements Docs Only)

Triggered per UI-shaped requirement in requirements-only outputs (`spec-brainstorm`, never implementation-ready `spec-plan` or non-visual requirements):
- **Low-fidelity static only:** Gray layout boxes, placeholder copy (`[Product name]`, `[CTA label]`), inline SVG or simple HTML/CSS; no JS interaction, working inputs, live data, or visual styling specs. One wireframe per distinct visual concept.
- **Mandatory directional caption:** Every wireframe must display adjacent wording equivalent to: *"Directional only — illustrates the intended user-facing shape. Exact colors, spacing, copy, and component choices are placeholders for review, not requirements."*

## Affordance Idioms

Use selectively when content benefits:
- **Sticky TOC sidebar:** Two-column desktop / top-collapsed mobile with small inline `IntersectionObserver` `.active` script only when default-closed `<details>` + static top TOC is insufficient and layout/dark-mode safety is reliable.
- **Within-section sub-nav:** Anchor list (`<ul>` of `<a href="#u1">`) above sections with 6+ repeating cards (zero JS).
- **Eyebrow labels & stats strips:** Small-caps context labels above headings; top stats strip for 3+ quantifiable signals.
- **`<details>`/`<summary>`:** Always default-closed inside repeating cards (never add `open`).
- **Side-by-side columns & full-tint callout cards:** Parallel comparisons (`Before`/`After`, `Request`/`Response`); subtle full-card tint + colored eyebrow for `Deferred`, `Open Questions`, and unit `Execution note` callouts (never one-edge colored stripes).
