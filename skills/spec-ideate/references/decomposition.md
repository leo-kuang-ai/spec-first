# Topic-Surface Decomposition (Phase 1.5)

Read after Phase 1 grounding before deciding whether decomposition applies. Inherits `SKILL.md` dispatch authorization/capability boundaries (inline fallback preserves evidence coverage without claiming independent agents).

## Axis Decomposition (Orchestrator-Side, Zero Extra Grounding)

Decompose the topic into **3–5 orthogonal axes** (capped at **3** when tactical scope is active) naming *what surfaces to think on* (frames = *how* to think; axes = *what* to think on):
- Orthogonal (each idea maps to one central axis), derived from actual grounding (not generic templates), same granularity level, named in topic language (not directory names or meta-language).
- **Skip conditions:** fewer than 3 orthogonal axes emerge -> record `Decomposition skipped — atomic subject`; surprise-me mode -> record `Decomposition skipped — surprise-me mode`.

## Evidence Scouts (Repo Mode, When Axes Exist)

Run one extraction-tier role per axis (max 5; max 3 under tactical — never keep more axes than scouts), in bounded parallel when authorized/capable else serially inline. Pass absolute `<scratch-dir>` and kebab-case `<axis-slug>`:

> Gather evidence about **{axis}** scoped to {focus/subject}. Search with native file-search and content-search tools, then read targeted ranges (~20 reads). Write `{scratch-dir}/evidence-{axis-slug}.md` (<= 150 lines of verbatim quotes/snippets with `file:line` pointers covering pain points, workarounds, TODO/FIXME, patterns, and leverage — extraction only, no ideas, write less rather than padding). Return ONLY a 3–5 line gist + absolute path + entry count.

Append returned gists + paths (NOT full dossiers) under `Evidence: <axis>` and append the axis list (or skip reason) under `Topic axes` in the consolidated grounding summary (`references/ideation-sections.md` renders it under Grounding Context). Skip scouts when decomposition skipped, in surprise-me, or in elsewhere modes.
