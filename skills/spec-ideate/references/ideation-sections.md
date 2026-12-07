# Ideation Sections

This is the section contract for the spec-ideate artifact — it describes
*what* a persisted ideation document contains, independent of output
format. It is paired with a format-rendering reference
(`references/markdown-rendering.md` or `references/html-rendering.md`)
that describes *how* the resolved format presents these sections. The
same content renders in either format; only presentation differs.

Load this file at save time alongside the rendering reference matching
`OUTPUT_FORMAT` (see `references/post-ideation-workflow.md` §4.1).

## What the artifact contains

An ideation artifact is a ranked, critiqued candidate set, the grounding
the candidates were qualified against, and a record of what was cut. It
is a human-facing discovery document, not a requirements doc or plan —
keep it about the ideas and their basis, not implementation.

In either format, put a short lead immediately below the title, before the
grounding context: name the leading candidate, the evidence or reasoning
that puts it first, and its largest tradeoff in the reader's terms. Ranking
is not approval. If no candidate survives, say why instead of naming a winner.
Leave the full comparison in Ranked Ideas; no new heading or metadata field.

### Metadata

- **date** — composition date (YYYY-MM-DD).
- **topic** — kebab-case topic slug.
- **focus** — the focus hint, when one was given. Omit when open-ended.
- **mode** — `repo-grounded`, `elsewhere-software`, or
  `elsewhere-non-software`.

Markdown renders metadata as YAML frontmatter at the top of the file.
HTML renders it as visible header text (per the html-rendering hard
invariant: one visible source of truth per value, no hidden
machine-readable copy).

**No status field — not on the doc, not per idea.** An ideation doc is a
point-in-time discovery artifact, not a tracked work item: it carries no
`active → completed` lifecycle and no per-idea "explored" marker.
Tracking mutable workflow progress inside the artifact would create a
second source of truth that drifts — whether an idea was later pursued is
knowable from downstream artifacts (a brainstorm or plan that picked it
up), so it is not duplicated here.

### Grounding Context

The Phase 1 grounding summary the ideas were qualified against — labeled
"Codebase Context" in repo mode, "Topic Context" in elsewhere mode.

### Topic Axes (conditional)

The 3-5 axes from Phase 1.5, one per line. When Phase 1.5 was skipped, a
single line records why (`Decomposition skipped — atomic subject` or
`Decomposition skipped — surprise-me mode`). Omit the section entirely
when not applicable.

### Ranked Ideas

The surviving candidates, ranked. Each idea carries:

- **title**
- **description** — concrete explanation.
- **axis** — the topic axis this idea targets. Omit when decomposition
  was skipped.
- **basis** — tagged `direct:` (quoted evidence) / `external:` (named
  prior art) / `reasoned:` (written-out first-principles argument).
- **rationale** — how the basis connects to the move's significance.
- **downsides** — tradeoffs or costs.
- **confidence** — 0-100%.
- **complexity** — Low / Medium / High.

**Keep idea cards expanded; add a jump-list when the section is long.**
Unlike plan Implementation Units, ideation idea cards are meant to be read
in full to choose a direction — do not hide their substance behind
default-closed `<details>`. But the Ranked Ideas section is typically 5-7
cards and runs long in HTML, so add a within-section jump-list of the
ranked titles (anchor links to each card) at the top of the section, per
the rendering reference's within-section sub-nav affordance.

**Illustrative visuals (optional, per survivor):** decide on whether the idea hinges on a structure a picture carries faster than a sentence (never skip just because prose reads clearly, and never add decorative visuals). Visuals stay illustrative/directional (not a spec) and prose must stand alone. When considering diagrams or inline SVGs for any survivor, load `references/ideation-visual-guidance.md` alongside the format rendering reference.

### Rejection Summary

A table of considered-and-cut ideas with a one-line reason each. When an
axis ended with zero survivors despite recovery, record it as its own
row so the coverage gap is visible rather than silently absent.

## Markdown skeleton

The section shape both formats carry. In markdown it is written
literally (omit clearly irrelevant fields only when necessary); in HTML
the same sections render per `html-rendering.md`.

```markdown
---
date: YYYY-MM-DD
topic: <kebab-case-topic>
focus: <optional focus hint>
mode: <repo-grounded | elsewhere-software | elsewhere-non-software>
---

# Ideation: <Title>

[Leading candidate, why it ranks first, and its main tradeoff; if none survived, say why.]

## Grounding Context
[Grounding summary from Phase 1 — "Codebase Context" in repo mode, "Topic Context" in elsewhere mode]

## Topic Axes
[3-5 axes from Phase 1.5, one per line, OR a single `Decomposition skipped — ...` line. Omit the section if not applicable.]

## Ranked Ideas

### 1. <Idea Title>
**Description:** [Concrete explanation]
**Axis:** [Topic axis this idea targets — omit when decomposition was skipped]
**Basis:** [`direct:` / `external:` / `reasoned:` — quoted, cited, or written-out argument]
**Rationale:** [How the basis connects to the move's significance]
**Downsides:** [Tradeoffs or costs]
**Confidence:** [0-100%]
**Complexity:** [Low / Medium / High]

## Rejection Summary

| # | Idea | Reason Rejected |
|---|------|-----------------|
| 1 | <Idea> | <Reason rejected> |

[When applicable, append axis-coverage gaps as their own rows so the gap is visible:]
| - | axis: <name> | recovery skipped (cap reached) — no survivors on this axis |
```

## No process exhaust

Keep engineering-process metadata out of the artifact — no "captured at
Phase X" notes, no skill-pointer "next steps", no italic provenance
lines. The reader wants the ideas and their basis. (HTML carries a
single visible composition-signal footer per the html-rendering
invariant; that is the one provenance element that belongs in the doc.)
