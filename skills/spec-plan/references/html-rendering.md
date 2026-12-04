# HTML Rendering

This is a format-rendering reference — it describes how to render any
artifact in HTML, independent of which skill is producing it.

It is paired with a section contract (`plan-sections.md`,
`brainstorm-sections.md`, etc.) that describes *what* the artifact contains.
This reference describes *how* HTML specifically presents it. The same
content rendered by different skills shares the same HTML principles.

The HTML artifact is the *only* artifact the skill produces for that run —
output mode is exclusive (markdown OR HTML, never both). Report-only
`spec-doc-review` and human readers consume HTML directly. `spec-work` is a
consumer only when the producer's section contract identifies the artifact as
an implementation-ready software plan; it is not a consumer of
requirements-only brainstorm or ideation HTML. The agent-consumability rules
below make those artifact-kind-specific reads work. HTML review does not grant
document mutation authority:
`spec-doc-review` resolves `mutation_policy: report-only` with
`mutation_reason: html-artifact`, keeps `fixes_applied: 0`, and returns
findings or producer-fix candidates without invoking Markdown mutation paths.

## Hard invariants

These hold regardless of which skill produced the artifact.

- **Single self-contained HTML5 file.** No companion `.css`, `.js`, or
  `.svg` files. CSS lives in `<style>`. SVG lives inline. Images are
  base64 data URIs or inline SVG. The one permitted exception is a
  `<link rel="stylesheet">` to a CDN webfont CSS endpoint (Google Fonts,
  Bunny Fonts, etc.), paired with an offline-readable fallback font stack
  so the doc remains readable if the CDN is unreachable.
- **All metadata appears as visible text — single source of truth.**
  The artifact's metadata (title, type, date, etc. — exact
  fields per-skill, defined in the section contract) renders as visible
  HTML elements that downstream agents and humans read. No hidden
  machine-readable copy in any form: no `<script type="application/json">`
  frontmatter block, no `data-*` attribute mirror, and no
  `<meta name="created">` / `<meta name="origin">`
  in `<head>` duplicating the same values that appear in the visible
  header. One representation for each value — drift across two copies is
  the failure this rule prevents.

  The text-and-attribute redundancy in `<time datetime="2026-05-12">2026-05-12</time>`
  is acceptable because the attribute is a parser hint, not a hidden copy.
- **Stable IDs as anchor IDs AND visible text.** Every ID-bearing item
  (R-IDs, U-IDs, A-IDs, F-IDs, AE-IDs, KTDs) gets `id="r1"` on its
  element AND appears as visible text inside the element (e.g., the
  text "R1." inside the table cell or heading). Downstream agents find
  the ID in source the same way they find it in markdown.
- **Source / composition signal.** A visible footer at the bottom of
  the doc names the composition timestamp and the source identifier
  (the user prompt context, the upstream brainstorm doc when one
  exists, or just the composing skill name when there's no external
  source). Example shape:
  `<footer class="composition-signal">Composed 2026-05-17T14:23Z by spec-plan from <code>docs/brainstorms/...-requirements.md</code></footer>`.
  Under exclusive output mode this signal is the artifact's own
  provenance — there's no markdown sibling to reference. Omitting it
  leaves readers unable to tell how stale the rendering is.
- **ASCII identifiers.** Class names, element IDs, data attribute names
  are ASCII-only.
- **Unified plan navigation.** Unified plan artifacts include a visible
  navigation region near the top of the document. It links to stable section
  anchors for `goal-capsule`,
  `product-contract`, `planning-contract`, `implementation-units`,
  `verification-contract`, `definition-of-done`, and `appendix` when those
  sections exist. Requirements-only artifacts omit links to absent
  implementation sections.
- **Visible readiness metadata.** If the artifact has `artifact_contract`,
  `artifact_readiness`, `product_contract_source`, or `execution`, render
  those values in the visible header metadata. Do not hide a duplicate copy in
  JSON, `data-*`, or `<meta>` tags.

## Precedence stack for style preferences

Honor style preferences in order: (1) in-session direction, (2) preferred stylesheet reference in loaded agent instructions, (3) `DESIGN.md` at worktree root / `docs/DESIGN.md` / `.spec-first/DESIGN.md`, (4) opinionated fallback default. Preserve the single-file invariant (external `<link>` only for open CDN webfonts with offline fallback). When custom stylesheets or `DESIGN.md` are present, load `references/html-rendering-visuals-and-style.md` for partial-override, font, and scale-adaptation rules.

## Format principles

These shape what "good" HTML looks like; the agent applies them per
artifact based on content.

### Readable measure, not full bleed

Long-form text is unreadable at full viewport width — past ~80 characters
per line the eye loses the return sweep and scanning slows. As a
fallback-default (precedence tier 4, overridden by in-session direction or
DESIGN.md), center the document in a content container and hold prose to a
comfortable measure.

- **Page container.** A centered column with a max-width in the ~820-960px
  band (`margin-inline: auto`) keeps the doc off the far edges of wide
  monitors while leaving room for the format's richer shapes.
- **Prose measure.** Hold running paragraphs to roughly 65-80 characters
  (`max-width: ~70ch` on text blocks). The named test: read a paragraph at
  full window width on a wide display — if the return sweep to the next
  line is effortful, the measure is too wide.
- **Let wide content break out.** Tables, diagrams, and side-by-side
  columns may use the full container width (or wider) when the content
  needs it — the measure constraint is for prose, not for everything.

Express the constraint in `ch`/`rem` rather than a single hardcoded pixel
value so it survives font-size and DESIGN.md overrides. DESIGN.md or an
in-session instruction overrides these values; this is the fallback when no
layout preference exists.

### Markdown source is content, not design

When markdown (or markdown-shaped chat context) is part of the input, use
it for semantic content — what the doc is about, what sections exist,
what facts each section establishes. Do NOT treat its bullet-vs-table
presentation choices as authoritative; re-choose the rendering per
content shape in HTML's richer affordance space. If the markdown rendered
13 requirements as a bulleted list, that does NOT mean HTML must render
them as a list — ask whether 13 items sharing `ID + body` shape deserve
a table.

### Prose is authoritative

When a visualization disagrees with the surrounding prose, the prose
governs. If they diverge, the visualization is wrong.

### Hyperlink the reference index

When the doc has a Sources & References (or equivalent reference-index)
section, hyperlink each entry to its canonical destination so readers
can open it directly. A long bare-text list of paths and ticket IDs is
the format's biggest unforced UX miss — the reader has to copy-paste
every entry into a browser or IDE.

Apply linking to three reference shapes:

- **Repo-relative code/doc paths** (`services/foo.ts`,
  `docs/solutions/bar.md`) → `<repo-url>/blob/<commit>/<path>` only when
  existing evidence identifies the web repository, a published commit there,
  and the cited file at that revision. If citing working-tree content, verify
  it matches that blob. For uncommitted changes, unpublished commits or
  uncertain bindings, show the repo-relative path as text. A remote name or
  default branch does not identify the revision the reader needs.
- **Named GitHub PRs/issues** (`PR #636`, `issue #1048`) →
  `<repo-url>/pull/636` or `<repo-url>/issues/1048`.
- **Named external trackers** (Linear `ESP-1705`, Jira `PROJ-123`) →
  link only when the workspace URL is established in loaded context
  (e.g., a `linear.app/<workspace>/...` URL appeared earlier in the
  session or in `AGENTS.md`); otherwise leave as text.

**Do not invent URLs.** Use an established, credential-free web URL and
the host's known link format; otherwise leave entries as `<code>` text. If the external
tracker workspace isn't established, leave as text. A broken or
guessed link is worse than no link.

**Scope: reference index only, not inline prose.** Inline `<code>`
mentions of paths or PRs inside paragraph prose stay as code or text.
Linking every mention would clutter; readers expect clickable jumps
where the doc presents itself as a reference index.

### Stable section anchors for unified plans

When rendering a unified plan, every major logical section gets a stable
anchor ID and visible heading text:

| Logical section | Required id |
|---|---|
| Goal Capsule | `goal-capsule` |
| Product Contract | `product-contract` |
| Product Requirements | `product-requirements` |
| Planning Contract | `planning-contract` |
| Implementation Units | `implementation-units` |
| Verification Contract | `verification-contract` |
| Definition of Done | `definition-of-done` |
| Appendix | `appendix` |

Long HTML plans are agent-consumed as source text as often as they are read in
a browser. Keep the heading text visible and adjacent to the `id`; do not rely
on a nav link alone to carry the section name.

### Text contrast is local

Every text-on-background pairing must hold up on its own. A color that
works for prose on the page background does not automatically work for
a small label inside a tinted container. The most common violation:
applying a generic "muted" text variable (calibrated for prose-on-bg) to
secondary text inside an accent-soft / warn-soft / info-soft container.

Test by reading each filled shape's labels at the rendered scale. If the
subtitle or secondary text feels washed-out against the fill, the choice
is wrong for that local context — pick a color from the same family as
the fill (accent-text for accent-soft, etc.) or drop the muting entirely
and rely on font-size and weight for hierarchy.

### Body bold not colored by default

Reserve accent text color for status chips, ID chips, links, and section
borders. Do NOT color `<strong>` in body content by default. Bold weight
already carries emphasis; applying accent color to every `<strong>` in a
long list overwhelms the eye, especially in dark mode. CSS should leave
`strong` at `color: inherit` unless a specific surface (status pill, ID
chip) is being styled.

### Chips and pills: uniform shape, no one-sided accent

Status chips, ID chips, and metric pills in the same row share one shape
— same border-radius, border weight, and fill treatment. Differentiate
categories only by the chip's overall fill/text color (applied to the
whole pill, like a soft-tint badge), never by an accent on one edge. A
colored stripe or arc on a single side of a pill reads as broken and
asymmetric — as if a border half-failed to render — so avoid it. The same
holds for any element, not just chips: differentiate by a full tint, not
a colored stripe on one edge. If an ID chip should stand out from metric
chips, vary its fill/text color uniformly, not its edge treatment, and
keep every chip in the row a visual set.

### No JS framework runtimes

A small inline `<script>` for active-section TOC tracking or anchor-
permalink behavior is acceptable. React, Vue, Svelte, or any framework
runtime is not. The single-file invariant doesn't permit framework
bundles, and the artifact's longevity doesn't warrant a build dependency.

## Section anatomy

How section types commonly render in HTML. These are patterns, not
contracts — the agent picks shapes that fit the content.

- **Goal Capsule (unified plans)** — an always-visible panel before detailed
  navigation. Lead with who sees what change and what stays the same. For an
  implementation-ready plan, follow with why this approach, what the reviewer
  must decide, and how they can check the result; then show the producer's
  required authority, risk, stop and execution details. Keep it compact;
  link to the detailed owners. For requirements-only output, show the intended
  outcome, product authority and open blockers, not an execution checklist.
  For ideation, use the producer's under-title candidate lead, not a Goal Capsule.
- **Summary / Problem Frame** — semantic `<section>` with prose
  paragraphs. Optionally precede with an eyebrow label (small-caps tag
  above the title) for editorial polish.
- **Requirements** — `<table>` is the default at 5+ uniform items;
  bullets at smaller counts. Concern-grouping takes precedence over the
  flat-table default: when requirements span distinct concerns, group them
  under bold inline headers (or per-group sections) first, then apply the
  5+ table default *within* each group rather than flattening the whole
  section into one table. Each row has the R-ID as visible text in
  its own column. Consider adding a "covered by" column for reverse
  traceability when ID-anchored items have downstream references in
  the same doc.
- **Implementation Units** — repeating `<article>` cards with a stable
  ID chip (visible "U1" text), a metadata strip (`<dl>` with field
  labels and values for Goal, Files, Dependencies), and secondary
  content (Approach, Test Scenarios, Verification, Patterns to Follow)
  inside `<details>` collapsibles, **default-closed**. At 3+ units the
  default-closed rule is load-bearing — rendering all units fully
  expanded turns the doc into one continuous scroll where the reader
  can't see the unit list at a glance. The metadata strip is the
  primary always-visible surface; subsection labels (`<summary>`) are
  clickable affordances for readers to expand on demand. A single unit
  with no secondary content can skip `<details>` entirely; the rule
  fires when content exists to hide. The `<dl>` strip is for *descriptive*
  fields (Goal, Files, Dependencies). A *directive* field — `Execution
  note` is the canonical case, carrying a procedural instruction the
  implementer must act on (e.g. "start with a failing integration test") —
  does not belong in the strip, where it renders as a passive pair styled
  like a date and gets skimmed past. Render it as an advisory callout (see
  Tinted callout cards) so its visual weight matches its actionability. The
  test: descriptive value -> metadata pair; something the reader must act
  on -> callout.
- **Key Technical Decisions** — repeating cards with the decision ID,
  bold decision title (often with inline code for technical
  identifiers), and prose rationale. Flat cards (not collapsibles) —
  these are reference material readers scan, not drill into.
- **Risks** — cards with a color-coded status eyebrow (e.g., "RISK ·
  MITIGATED" / "OPEN · DEFERRED FOLLOW-UP") and prose body. Communicate
  status through the eyebrow's color plus an optional subtle full-card
  tint — not a colored stripe on one edge (see "Chips and pills").
- **Scope Boundaries** — callout cards distinguished (in-scope vs deferred
  vs outside) by a colored eyebrow/label plus a subtle full-card tint when
  the distinction is meaningful — not a one-edge colored stripe.

The agent picks more elaborate or simpler shapes based on what each
specific artifact's content needs.

## Diagrams, wireframes, and affordance idioms (on-demand)

HTML renders conceptual diagrams as **inline SVG** (complementing standalone IDed prose; plan diagrams are authoritative, never hedged as directional sketches). Requirements docs with UI-shaped requirements may include a static low-fidelity wireframe with a mandatory directional caption. Common layout affordances include within-section sub-nav, `<details>`/`<summary>` (default-closed, no `open` inside repeating cards), stats strips, side-by-side columns, and tinted callout cards. Load `references/html-rendering-visuals-and-style.md` before authoring inline SVG diagrams, wireframes, or advanced HTML affordances.

## Agent-consumability rules

Downstream agents that read HTML under the producer's artifact contract
(report-only `spec-doc-review`; `spec-work` only for implementation-ready
software plans; a skill re-reading its own prior artifact on a resume run; and
future consumers) reason over the HTML as text — the way they reason over
markdown, not via DOM extraction or a script-style parse.

These rules are why such a consumer can locate one item (a single
requirement, unit, idea, or other ID-bearing entry) and reason over it from
source alone — its title, every labeled field, and any diagram's meaning —
with no hidden machine-readable copy to fall back on. The semantic structure
*is* the extraction contract: it is what makes the single-source-of-truth
invariant (no `data-*` or JSON metadata mirror) safe rather than lossy.
Weakening it — `<article>` item boundaries collapsed into `<div>` soup, a
field label demoted to an attribute, one item's content scattered across
distant parts of the doc — breaks that reasoning even when the rendered page
looks identical. Compose so semantic understanding is reachable in source:

- **Use semantic HTML over `<div>` soup.** `<article>` per unit card,
  `<dl>` for metadata pairs, `<table>` for tabular content, `<details>`
  / `<summary>` for collapsibles, `<section>` for top-level doc
  sections. Structure markers carry meaning to a text-reading agent.
- **Render field labels as visible text, not as attributes.** Emit
  `<dt>GOAL</dt><dd>...</dd>`, not `<dd data-field="goal">...</dd>`.
  The label is the semantic anchor.
- **Keep U-IDs, R-IDs, and similar as visible text** in headings and
  table cells, not only as `id=""` attributes. The agent finds "U1." in
  source the same way it finds "U1." in markdown.
- **Match section heading vocabulary to what the section contract
  defines.** When the section contract says "Implementation Units," the
  HTML heading is "Implementation Units" — not "How we'll build it,"
  even if the narrative version reads better. Section heading
  vocabulary is the contract downstream consumers grep for. (Editorial
  re-titles can appear as eyebrow labels, sub-headings, or visual
  framing — but the load-bearing section heading matches the contract
  name.)
- **All semantic content lives in actual HTML text.** No CSS `::before
  { content: "..." }` carrying meaning, no background images as
  content, no semantic info that only renders. Whatever the agent sees
  in source is what it knows.
- **Stable structure is the public API.** Element types, the ID and
  label scheme, and the field-label vocabulary do not break across
  versions. Visual styling can change freely.

## Post-compose audit

Before returning the artifact, scan it for common slips:

- **First screen.** Read the visible opening alone: can the intended reader
  identify the change to check, the product question still open, or the
  candidate worth exploring and its cost, as appropriate to this artifact?
- **Single self-contained file.** No companion `.css` / `.js` / `.svg`.
- **No hidden machine-readable metadata copy.** No
  `<script type="application/json">` frontmatter block, no `data-*`
  attributes mirroring visible values, **no `<meta name="created">` /
  `<meta name="origin">` etc. in `<head>`
  duplicating the visible header**. Metadata lives in visible text;
  one source of truth per value.
- **All stable IDs** appear as both `id=""` and visible text.
- **Section heading vocabulary** matches the section contract names
  (downstream agents grep these).
- **Source / composition signal** is present as a visible footer at
  the bottom of the doc (composition timestamp + source identifier).
- **For 3+ implementation units, put secondary content inside
  default-closed `<details>`.** Keep ranked idea cards expanded so readers
  can compare their basis and tradeoffs: leave that content outside any
  `<details>` instead of setting `open`, which the rule below forbids
  inside repeating cards. Fully-expanded unit cards in a long
  Implementation Units section is a failure mode — the reader can't see
  the unit list at a glance. Verify by skimming the rendered units:
  each `<article>` should render as its ID + title + metadata strip
  with collapsibles below, not as one long block.
- **Within-section sub-nav** is present for sections with 6+ repeating
  cards.
- **Body `<strong>`** is not colored with accent palette.
- **No one-edge colored accent** (a colored stripe/arc on a single side)
  on chips, pills, or callout cards — differentiate by uniform fill +
  colored eyebrow/label instead. A one-sided stripe reads as
  broken/unintentional; chips in a row must be a uniform visual set.
- **`<details>`** inside repeating cards have no `open` attribute.
- **Diagram labels** are legible — no arrow paths crossing text,
  halo width appropriate for font size.
- **Diagrams complement prose, not replace it.** Every relationship a
  diagram conveys is also present in the surrounding IDed prose; no
  content lives only in an SVG.
- **No JS framework runtimes** included. Small inline `<script>` for
  active-section TOC tracking or anchor-permalink behavior is the only
  acceptable JS.
- **Each heading level** is visually distinct from others and from
  inline bold.
- **No template placeholders** (`{skill}`, `<value>`, `[plan title]`)
  leaked into output.
- **No process exhaust** callouts in the artifact.
