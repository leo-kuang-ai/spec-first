#### 0.1 Resume Existing Work

An explicit document path is readable without repo discovery; otherwise scan only a resolved target repo (if none, skip discovery and continue domain routing).

If the user references an existing topic/doc or an obvious recent unified plan exists in `docs/plans/` (`artifact_contract: spec-unified-plan/v1`, `artifact_readiness: requirements-only`, `product_contract_source: spec-brainstorm`):
- Read it and confirm: *"Found an existing requirements-only plan for [topic]. Should I continue from this, or start fresh?"*
- On resume, summarize state, continue from existing decisions/questions, and update in place. If transcript/scratch is missing, recover from durable source refs, snapshots, limitations, invalidation conditions, blockers, and next question; re-check stale refs without inferring closure.
- **Format preservation:** keep the existing `.md`/`.html` format unless overridden by an explicit `output:` argument or pipeline mode (which forces `md` at the parallel `.md` path and leaves `.html` untouched). Legacy `docs/brainstorms/*-requirements.{md,html}` remain readable inputs only; never write new outputs there.

#### 0.1b Classify Task Domain

Ask: **does the task involve building, modifying, or architecting software?**

- **Software** (→ 0.1c / 0.2): references code, repos, APIs, databases, or asks to build/modify/debug/deploy software.
  - **Debug carve-out:** primary intent to diagnose/fix a concrete failure, bug, regression, or error routes out to `spec-debug` here; stay only if the user explicitly wants solution-space exploration rather than a fix.
  - **Verdict-shape carve-out:** weighing whether to **adopt / switch to / replace** a named external technology/library/pattern/platform/architecture for this project is always **Software** so 0.1c catches it—never route it to Neither or Non-software.
- **Non-software brainstorming:** no software signals AND exploratory/decision task → read `references/universal-brainstorming.md` now (replaces Phases 0.2–4; `references/interaction-rules.md` still applies unchanged; never writes `spec-unified-plan/v1` or `requirements-only`).
- **Neither:** quick-help, factual Q&A, or single-step task → respond directly and skip brainstorming.

#### 0.1c Route Verdict Questions to `spec-pov`

Matches when all three hold: (1) **named external candidate** (or bounded user-named set like "X vs Y vs Z"), (2) **whether-to-commit intent** (adopt/switch/migrate/replace/revisit/pick—not "mulling" or "how to design"), (3) judged **against this project** (fit, migration cost, worth it here).

When matched (at intake or later in Phases 1.3–2), **never resolve the verdict inside `spec-brainstorm`** (even without visible repo context): read `references/verdict-routing.md` and offer an interactive `spec-pov` handoff (invoke `spec-pov` on accept; continue unchanged on decline).

#### 0.2 Assess Whether Brainstorming Is Needed

Clear-requirements signals: specific acceptance criteria, referenced existing patterns, exact expected behavior, constrained scope. Keep interaction brief and skip Phases 1.1–1.2, **but still classify tier in Phase 0.3**, then go to Phase 1.3 or Phase 2.5 following `references/synthesis-summary.md`'s Path A / Path B gate (a richly pre-loaded prompt classifies as Standard/Deep → Path B, never Path A).

#### 0.3 Assess Scope

Classify via feature description + light repo scan (ask one disambiguating question if unclear):
- **Lightweight** — small, well-bounded, low ambiguity.
- **Standard** — normal feature or bounded refactor with real product decisions.
- **Deep** — cross-cutting, strategic, or highly ambiguous. Split into:
  - **Deep — feature** (default): existing product shape anchors decisions.
  - **Deep — product**: primary actors, core outcome, positioning, or primary end-to-end flows are materially unresolved (triggers extra Phase 1.2 questions and Product Contract sections).

**Coherent-work check:** separate independently useful outcomes with distinct user value/acceptance boundaries; keep only the user's chosen focus in active Requirements/Flows/Acceptance Examples, and preserve surrounding work/dependencies as labeled contextual candidates (no roadmap). Keep together when splitting breaks shared behavior or independent verifiability. State the boundary in the Goal Capsule.

**Conversation-native visuals:** handle layout/state/flow/diagram decisions via comparison tables, state sequences, ASCII wireframes, or read-only source screenshots (one question at a time). Keep a named blocker if live interaction is indispensable; never generate HTML/CSS/JS, start a browser helper, or create a second artifact.

**Unfamiliarity tripwire:** if the user signals missing working knowledge of touched territory ("I know nothing about X", "never touched auth", "don't know what I should be asking"), read `references/blindspot-pass.md` now (the offer fires territory-scoped before the first substantive question into that territory).
