# Ideation Visual Guidance (On-Demand)

Load this file from `references/ideation-sections.md` when deciding whether any surviving idea card warrants an illustrative visual (inline SVG in HTML or fenced Mermaid in Markdown).

## Deciding Per Survivor

**Illustrative visuals — decide on the idea's shape, not on how clear the prose reads.** A well-placed visual can make a direction land faster for a human scanning a set of candidates. Decide per survivor — none, a few, or most may warrant one; there is no quota and no cap.

Watch one trap when you make this call: the prose always conveys the idea (that is the hard rule below), and as a text-native reasoner you will tend to read your own prose, judge it "clear," and conclude no visual is needed — which quietly under-produces the visuals that actually help a reader. So "the prose is already clear" is never the reason to skip. The real question is what the idea *hinges on*, and whether that has a shape a picture carries faster than a sentence.

**Concrete-vs-abstract is the wrong axis.** Don't reach for a visual because an idea feels big or conceptual, and don't skip one because it feels small or concrete. A new-feature *concept* is often the best candidate — the reader has to picture an unfamiliar arrangement — while many concrete changes (an error fix, a drop-in dependency swap) have nothing structural to draw. Ask what the idea hinges on, not how abstract it is.

- **Hinges on a structure → lean toward a visual.** A relationship between parts, a flow or sequence, a before/after contrast, a structural arrangement, an analogy mapping (especially cross-domain ideas), a quantitative comparison. A picture lands these faster than a sentence even when the prose is perfectly clear — and it should show the *basis* or the *why-it-matters*, not restate the title. New-feature concepts frequently live here.
- **A single point with nothing structural to show → no visual.** A renamed thing, a copy change, "handle the null case," a drop-in library swap — there is no shape a diagram would add; one here is decoration. Size and abstraction don't decide this: a sweeping concept can still be one proposition ("ship dark mode"), and a small concrete fix can still re-route how two parts talk (real shape, worth drawing).

Decoration — a visual with no shape to show, or one that just restates the title — is the failure mode, and it is slop whether it appears once or five times. A visual that genuinely shows the idea's shape is never slop, however many ideas warrant one.

## Visual Constraints

Two constraints on any visual you do add:

- **Stay at the idea's altitude — illustrative, not a spec.** This is the *opposite* of a plan or requirements diagram. The shared rendering reference treats plan diagrams as authoritative content and forbids "directional sketch" framing; ideation visuals are the reverse — deliberately directional overviews of a direction nobody has committed to yet. Keep them conceptual (contrast, analogy, rough flow). Detailed architecture, sequence diagrams, and wireframes belong downstream in `spec-brainstorm` / `spec-plan` once a direction is chosen, not here.
- **Keep the prose standing alone.** A reader who ignores the visual still gets the complete idea and its basis. The visual accelerates understanding; it never carries content found nowhere else.

Rendering mechanics (inline SVG in HTML with the layout-legibility and halo rules; a fenced mermaid block in markdown when the shape suits it) follow the rendering reference's Diagrams section — but that section's plan-centric, authoritative-diagram framing is overridden here by the illustrative, decide-per-idea stance above.
