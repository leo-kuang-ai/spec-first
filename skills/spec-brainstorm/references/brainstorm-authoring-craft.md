# Brainstorm Authoring Craft & Visualization Guidance (On-Demand)

Load this file from `references/brainstorm-sections.md` when composing or polishing a multi-section brainstorm artifact (prose economy, doc-warranted edge cases, visualization decisions, agent agency, and Summary-vs-Problem-Frame discipline).

## Decide Whether a Doc Is Warranted (Stress Test)

Skip document creation when **both** hold:
- The user only needs brief alignment — no exploration produced novel scope, framing, or decisions worth preserving in IDed shape.
- Any durable decisions made during the dialogue can flow naturally to downstream artifacts (`spec-plan`, the commit message, `docs/solutions/`) without a brainstorm doc as an intermediary.

The trigger for creating a doc is when the dialogue surfaced enough structural decisions, scope boundaries, or acceptance criteria that downstream consumers (planner, reviewer, future reader) need them in a durable, IDed form — not just as conversational artifacts.

**Stress test:** a brainstorm about a tiny bug fix where the user asks "fix this with a null check or with upstream validation?" and the agent confirms "upstream validation, here's why" doesn't need a brainstorm doc. The decision flows to `spec-plan` (or directly to commit message, or to `docs/solutions/` if it's a pattern worth carrying) without a brainstorm artifact in the middle.

Conversely, a brainstorm about a multi-actor feature with contested scope and several behavioral conditions probably does need a doc — the planning agent needs the structured content the dialogue produced.

## Prose Economy

Match-depth-to-content sizes *which* sections appear and how deep each goes. This sizes *how the kept prose reads*. A section can be material and still be written loosely — the failure mode is a material section padded into a wall of text where contradictions hide and a downstream agent loses the thread. Length that earns its place is fine; wordiness around that length is not.

Hold every kept section to these:

- **Lead with the decision or outcome.** Put the conclusion first, then the reason, then background; keep one claim plus its support per paragraph. Don't bury the chosen scope, an open blocker, or a Key Decision beneath its rationale. This does not override section roles — Summary stays proposal-only, Problem Frame stays motivation-only and never restates the remedy.
- **One idea per sentence.** A Summary is a handful of sentences, not one sentence with five semicolons and four parentheticals. If a sentence needs a second parenthetical to stay true, split it.
- **A requirement is one sentence of intent plus at most one qualifier.** When a requirement would specify two outcomes ("either A or B, planning decides"), state the intent and send the fork to Outstanding Questions — don't write both arms in full inside the requirement.
- **Cut hedges and intensifiers.** "Critically", "deliberately", "explicitly", "genuinely", "actually", "simply" carry nothing a downstream agent acts on.
- **Prefer the verb to the nominalization.** "Demote the grid", not "the demotion of the grid is the deliberate change in this brief".

Precision is not padding: keep IDs, dates, actor names, domain terms, conditionals, and exact thresholds verbatim; when a concrete anchor is knowable from the work already done, use it instead of a vague abstraction. Economy targets the connective tissue around precision, never the precision itself.

**Resolve in place; don't stratify.** When a later decision answers a parked question or supersedes earlier text, rewrite or remove the original entry — don't append a separate "resolutions" layer that leaves the superseded text standing, and don't keep superseded prose as strikethrough. Version control holds the history. Stacked question/resolution strata double the reading surface and hide which text is live.

**Named test, run before the doc is declared written:** could a reader find a contradiction in each section in one pass? A sentence carrying more than one parenthetical, or a requirement specifying two outcomes, fails the test — split it or defer it.

## Visualizations

A brainstorm earns a visual when a concept has a **structure worth showing**, and that decision turns on whether the structure exists, *not* on whether your own prose reads clearly. Calling your prose "clear enough" is the trap that quietly under-produces the visuals a reader actually uses — decide on the shape, not the wording.

Shapes that warrant one: a data-shape transformation (before/after schema or field mapping), a source-of-truth fan-out (one authority feeding many derived surfaces), state-or-lifecycle logic, a multi-step flow, an entity/relationship structure, a decision boundary, a quantitative comparison — and, for any requirement that changes a UI, screen layout, component placement, or screen flow, a **wireframe**. This applies to backend and conceptual work, not only visual products: a data model, sync protocol, or agent workflow earns a conceptual diagram exactly as a UI requirement earns a wireframe.

Match the visual to the shape — a UI/layout shape takes a wireframe in HTML (a mermaid layout diagram or prose in markdown; there is no inline-SVG wireframe in markdown), any other structure takes a conceptual diagram. A visual is cross-cutting, not a section of its own — it sits next to the Key Decision, Requirements group, or Flow it illustrates. **A point with nothing structural to show gets no visual** — a single-field add, a rename, or a one-line change has no structure, and a before/after of one changed line is decoration. One visual per load-bearing concept, never decoration or ceremony.

**Diagrams complement prose; they never replace it.** A diagram is an on-ramp to the prose it illustrates, not a substitute. The IDed prose (Requirements, Key Decisions, Acceptance Examples) stays complete and standalone — a reader who ignores every diagram still gets the full content in text, and a downstream agent that reads the artifact as linear text is never left with a relationship that exists only in an SVG. Adding a before/after diagram is not license to thin the requirement or decision prose it depicts.

## Agent Agency

The catalog is a floor, not a ceiling. When the brainstorm's content doesn't fit any catalog section, introduce a new one — don't force the content into a section it doesn't belong in. Content drives section choices, not vice versa.

The agent also picks per artifact:
- Whether Acceptance Examples render as a separate section or embed in each requirement
- How much depth each present section gets

(Requirements grouping is covered in the Hard Floor item — group by concern by default, rendering a flat list only when all requirements are about the same thing, with continuous R-IDs across groups.)

## Discipline: Summary vs Problem Frame

When both sections are present, they earn separate sections only by holding to different purposes:

| Section | Question it answers | Time direction | Length |
|---|---|---|---|
| `## Summary` | What is this doc proposing? | Forward-looking | 1-3 lines |
| `## Problem Frame` | Why does this proposal exist? | Backward-looking / situational | Paragraphs |

- **Summary doesn't need problem context.** A reader scanning Summary gets the proposal at a glance.
- **Problem Frame doesn't restate the proposal.** It establishes the situation, the specific moment of pain, and the cost shape — then stops. The remedy lives in Summary; restating it in Problem Frame is the duplication that makes the two sections feel redundant.
