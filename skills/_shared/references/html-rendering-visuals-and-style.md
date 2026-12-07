# HTML Rendering: Style Precedence, Diagrams, Wireframes & Affordances (On-Demand)

Load this companion from `references/html-rendering.md` when composing HTML with custom style preferences (`DESIGN.md` / user stylesheet), inline SVG diagrams, requirements wireframes, or advanced HTML affordances (sticky TOC, sub-nav, stats strip, side-by-side columns, tinted callout cards).

## Precedence stack for style preferences

Honor user style preferences in this order (highest to lowest):

1. **In-session conversation** — explicit direction the user gave this run.
2. **Preferred stylesheet reference** named in loaded agent-instruction context (typically `AGENTS.md` / `CLAUDE.md`, but scan loaded context; don't enumerate locations). The reference may be a file path (`docs/style.css`), a URL, a named library ("Tailwind"), or a style brand ("Stripe docs"). Agent-instruction files carry deliberate agent-aware preferences, so this tier sits above DESIGN.md.
3. **DESIGN.md** discovered on the filesystem (see "DESIGN.md discovery" below).
4. **Fallback default** — the opinionated palette / typography choices the agent makes when no preference exists.

### Active-recall at compose time

Before writing the CSS, scan loaded context for any stylesheet reference the user has indicated for documents like this. If found and inlinable (short local file, fetchable URL within budget), inline it into `<style>`. If found but not inlinable (large framework, paywalled stylesheet, named system without a fetchable source), compose CSS in its spirit — typography, color, density cues drawn from the named system. Only fall back to the default style when no preference signal exists.

The single-file invariant is preserved either way. External `<link rel="stylesheet">` is permitted only for CDN webfont CSS (with the offline fallback font stack); never link to an external stylesheet carrying layout, color, or typography rules the doc cannot read offline.

### DESIGN.md discovery

When tier 3 of the precedence stack applies, look for a DESIGN.md file in these locations, first match wins:

1. Worktree root (resolve via `git rev-parse --show-toplevel`).
2. `docs/DESIGN.md`.
3. `.spec-first/DESIGN.md`.

Read once at compose time. Absent → fall through to the fallback default.

Worktree-root only — do not fall through to a main checkout. Users working from a worktree who want HTML defaults can add DESIGN.md to the worktree.

**DESIGN.md is a partial override, not all-or-nothing.** Real DESIGN.md files vary widely: some are token tables, some are CSS variables, some are prose; most are authored for a *product or marketing surface*, not a long-form doc. The governing split: **take the brand's scale-independent identity literally, own the scale-dependent layout values yourself, and skip decoration.**

- **Take literally (scale-independent identity):** the color palette (under the contrast rule), font *weight* and *style*, OpenType features, and radius *character* (sharp vs rounded). These carry the brand and are safe at any size.
- **Own it yourself (scale-dependent layout):** the **type size scale** and **spacing magnitudes**. DESIGN.md values are almost always product/marketing-scaled (display headings at 48-80px, airy ~96px section gaps); read them only as *hierarchy*, then set doc-appropriate values (body ~14-16px, headings ~1.2-1.6× body, comfortable paragraph spacing).
- **Skip decoration:** decorative or atmospheric brand voltage with no content to attach to in a doc — gradient orbs, full-bleed hero photography, motion. Take the palette and feel; do not reproduce the decoration.

Specific cases:

- **Fonts: load only open webfonts; never attempt a proprietary brand face.** A self-contained doc can only load an open webfont (Google Fonts or an open CDN) via the permitted webfont `<link>` plus an offline fallback stack. **Assume a bespoke brand face is proprietary and do not attempt to load it** — Airbnb Cereal, Coinbase Display/Sans, BMW Type, Waldenburg, Circular and the like will not render in a single file; trying just produces a broken fallback. Use the DESIGN.md's own fallback chain, or a family-matched system stack (serif↔serif, sans↔sans, mono↔mono). Load a named face *only* when it is a known open webfont (Inter, Geist, Cal Sans, Roboto…); when unsure whether a face is open, do not try. Honor the DESIGN.md's declared roles (`body` / `display` / `mono`) and never promote a display/decorative face into a body or small-text role. Net: reproduce the brand's serif-vs-sans structure and weight voice, not necessarily its exact faces.
- **Typography-scale mismatch.** DESIGN.md typography tokens are usually sized for product UI — marketing pages, app screens, hero sections — with display headings at 48-80px. A long-form doc needs body at ~14-16px and headings at ~1.2-1.6× body. When the size scale looks product-scaled (the common case), use the **family**, **weight**, and **OpenType feature** assignments (these carry the design language) and pick the agent's own size scale for the doc surface. Apply DESIGN.md sizes literally only when they are clearly doc-scaled — body 14-16px, headings under ~32px.
- **Scope mismatch (product UI vs doc surface).** A DESIGN.md aimed at product marketing or app UI may name button states, input borders, or hero backgrounds tied to *that* surface, not a generic doc. The page surface is the case to judge: a **reading canvas** — white, off-white, or a legible dark — transfers **literally** and should be the doc background; a bright product/marketing-hero surface (`--surface: #c0f0fb`) does not — extract the principle (the design language uses a tinted surface) rather than the literal value when the token is product-UI-scoped.
- **Partial coverage.** When DESIGN.md defines some categories but not others (colors but no spacing scale, typography but no elevation), use it for what it covers and the fallback default for the rest. Do not require DESIGN.md to be complete before honoring it.

## Diagrams

When the section contract calls for a diagram (architecture, sequence, flowchart, state machine, swim lane, data-flow, quantitative comparison), HTML renders it as **inline SVG**. The agent picks the shape that conveys the content fastest — there is no fixed catalog of "approved" diagram types. If the content is quantitative comparison across categories, a bar chart is the right shape; if it's component relationships, a topology diagram; if it's process flow across participants, a swim lane; etc.

**Conceptual diagrams are not wireframes.** The wireframe affordance below is scoped to *UI-shaped requirements* and is excluded for non-visual systems. That exclusion is about wireframes only — a brainstorm about a data model, schema, agent workflow, or migration is still free to use a conceptual diagram (a before/after field map, a source-of-truth fan-out, a state diagram). Don't let the wireframe exclusion suppress a conceptual diagram the content warrants.

**Diagrams complement prose; they never replace it.** A diagram is an accelerant placed next to the prose it illustrates, not a substitute. The IDed prose stays complete and standalone — a reader who ignores every diagram still gets the full content in text, and a text-reading downstream agent (which does not parse SVG geometry) is never left with a relationship that exists only in the picture. This extends the prose-is-authoritative rule above: prose governs not only on disagreement but on completeness, so adding a diagram is not license to thin the prose it depicts.

### Layout legibility for hand-authored SVG

The agent designs SVG coordinates without rendering — layouts that look fine in source can collide in practice. Before emitting, trace each labeled arrow, each shape edge, and each text label:

- **No stroke — arrow *or* shape edge/border — passes through a text label.** If an arrow line/curve, or the border of a box, parallelogram, or other shape, crosses a label's bounding box, the text reads as struck-through and the stroke reads as terminating at the wrong element. Fix by re-routing the arrow, moving the label clear of every edge, or applying `paint-order: stroke fill` with a stroke color matching the diagram background to halo the label. The halo width is a judgment call: narrow enough not to bleed into glyph strokes (a halo whose width approaches the glyph's own stroke width muddies the text color), wide enough to mask the underlying stroke (at least its stroke width plus a hairline). Verify by inspecting rendered text at the target font size — if glyphs look thicker or more colored-toward-halo than the same text outside the diagram, the halo is too wide.
- **Labels inside skewed or rotated shapes sit in the shape's true interior, not its bounding box.** A parallelogram, isometric face, or rotated rect has an interior offset from its bounding box, so a box-aligned (e.g. left-aligned) label spills past the slanted edge. Inset the label to fall inside the actual shape — account for the skew/rotation offset at the label's vertical position — or place it outside the shape with a short leader. This is the usual failure in the **stacked-layers idiom** (offset parallelograms implying z-order), where per-layer labels left-aligned to the container both overflow the lower layers and get crossed by the neighbouring layer's edge. Prefer labelling each layer in its own un-overlapped region, or to the side of the stack.
- **Arrow labels sit adjacent to the arrow's midpoint** (typically within ~10-15px above or beside the line they describe). A label floating at the diagram's edge that readers have to trace back to an arrow is broken — readers will misread.
- **Avoid long curves that traverse the diagram** to connect a component on one side to one on the other. If A and D need a labeled connection across a multi-component layout, prefer reordering boxes so A and D are adjacent, numbered step badges next to each participant that the caption ties together, or a short labeled-channel notation — rather than one curve crossing multiple unrelated elements.
- **Differentiate diagram shapes by geometry first, by fill semantics second.** Geometry (diamond = decision, rect = step, oval = start/end, parallelogram = data) carries the role unambiguously. Fill semantics (accent-soft for highlighted path, warn-soft for fallthrough) carry meaning. Resist introducing additional neutral-tint tiers (a slightly-lighter grey to mark "decision shapes are different from boxes") — when geometry already differentiates, an additional luminance tier adds no information and creates fragility: small RGB deltas survive native browser rendering but can be flattened or inverted inconsistently by dark-mode extensions, accessibility plugins, or printing.

### Plan architecture diagrams are not directional sketches

Do not add hedging captions or section preambles to plan SVG diagrams — phrases like "directional guidance for review, not implementation specification" do not belong on plan diagrams or on unit-card technical-design subsections. Plan diagrams render the same authoritative content as the surrounding prose; the prose-is-authoritative rule already governs disagreement. Hedging language is reserved for the wireframe affordance below, which carries a *required* directional caption because the wireframe is explicitly NOT a spec.

## Wireframe mockups (requirements docs only)

When a brainstorm requirement describes a user-facing visual surface (UI feature, screen layout, screen flow, component placement), the HTML rendering may include a wireframe mockup. The trigger is the **requirement**, not the document: any requirement (or requirements group) with a UI/layout shape can carry a wireframe, whether or not the brainstorm as a whole is "a visual product" — a backend-heavy brainstorm with one screen change still earns a wireframe for that requirement. It still applies to brainstorm **requirements** output — the requirements-only unified plan `spec-brainstorm` writes (now under `docs/plans/`), not an implementation-ready plan (`spec-plan`'s enriched output) — and only to UI-shaped requirements — a non-visual requirement (API design, data model, agent workflow, infrastructure) takes a conceptual diagram instead, not a wireframe.

When a wireframe is included:

- **Fidelity ceiling: wireframe, not mockup.** Gray boxes for layout regions, text labels for content placeholders, intentional placeholder copy (`[Product name]`, `[CTA label]`, `[user avatar]`). No pixel-perfect colors, no exact typography choices, no specific component-library references. The wireframe communicates spatial arrangement and structure, not visual style.
- **Static only.** Inline SVG or simple HTML/CSS for layout. No JS interaction, no working form fields, no state changes, no live data.
- **Anti-padding.** One wireframe per distinct visual concept.
- **Mandatory directional caption.** Every wireframe carries an explicit "directional, not the spec" note adjacent to it. Required wording (or close paraphrase): *"Directional only — illustrates the intended user-facing shape. Exact colors, spacing, copy, and component choices are placeholders for review, not requirements."*

Without this caption the wireframe risks being read as a binding visual spec, which the affordance is explicitly designed to avoid.

## Affordance idioms

Common HTML affordances the agent can reach for when content benefits. These are examples, not requirements — the agent picks what each artifact's content warrants. Other affordances not listed here are fine when the content suggests them.

- **Sticky TOC sidebar with active-section indicator** — available when the agent judges navigation will materially help and the implementation is reliable: two-column layout on desktop, collapsed to top-of-page on mobile, paired with a small inline `IntersectionObserver` script that toggles `.active` on the matching nav anchor. Trade-off: a broken sticky TOC (layout collisions, active-section state drift, dark-mode CSS issues) is worse than a static top-of-doc TOC. For most long docs, default-closed `<details>` on repeating cards (see Implementation Units anatomy) already cuts the visible scroll length enough that a static TOC works — reach for sticky only when collapsibles alone don't solve the navigation problem.
- **Within-section sub-nav** for sections containing 6+ repeating cards (Implementation Units, KTDs, Risks at large counts). A short list of card-anchor links (`<ul>` of `<a href="#u1">U1. ...</a>`) rendered at the top of the section gives readers a jump table — no JS needed. Lower-complexity alternative to the sticky TOC for the specific case of long card sections.
- **Eyebrow labels** (small-caps tag above section titles) for editorial polish, especially when section titles are narrative rather than literal.
- **Stats strip** at the top of the doc when the artifact has 3+ quantifiable signals worth surfacing at a glance.
- **`<details>` + `<summary>`** for collapsible secondary content inside repeating cards. All collapsibles start closed — `open` attribute should not appear on any `<details>` inside repeating cards by default.
- **Side-by-side columns** for parallel content (Request / Response, Before / After, Two alternatives).
- **Tinted callout cards** for content that is "different in kind" (Deferred, Open Questions, advisory notes, unit-level execution notes) — a subtle full-card background tint plus a colored eyebrow/label communicates kind at a glance. Avoid a colored stripe on one edge; tint the whole card instead.
