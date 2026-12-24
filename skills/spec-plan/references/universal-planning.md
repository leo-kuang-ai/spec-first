# Universal Planning Workflow

Loaded from Phase 0.1b for non-software tasks; replaces software Phases 0.2–5.1.

## Classification, Pipeline & Unified-Artifact Guards

- **Software check:** Classify by task-type, not topic (Rust study guide = non-software; Rust code refactor = software -> return to Phase 0.2).
- **Trivial single-fact lookup:** Only a one-fact question requiring zero retrieval/synthesis exits directly with a concise answer in user terms (no routing narration). Multi-step/analytical questions are **Answer-seeking** below.
- **Pipeline mode (LFG / `disable-model-invocation`):** Output `"This is a non-software task. The LFG pipeline requires spec-work, which only supports software tasks. Use /spec-plan directly for non-software planning."` and stop.
- **Unified artifact guard:** Never label universal-planning outputs `artifact_contract: spec-unified-plan/v1` or emit a `/goal` launch block unless delivering a full software implementation plan.

Commit to one disposition before proceeding (blended "research X, then plan Y" runs answer-seeking first, then Steps 1–3):
- **Plan-seeking** (itinerary, curriculum, runbook, project plan) -> Steps 1–3.
- **Answer-seeking** (investigative/analytical question) -> Answer-seeking flow below (no plan file).

## Answer-Seeking Flow

1. **Non-blocking plan-of-attack:** State a brief right-sized approach in chat and proceed immediately (pause only on a genuine unresolved fork).
2. **Execute (research/analysis only — never edit or run code):** Decompose unknowns needing fresh data via Step 1's research pattern; dispatch parallel workers only with `worker_dispatch_authorization: authorized`, `worker_dispatch_capability: available`, data auth, and bounded-parallelism facts (else run serially with exact fallback reason/limitation). Always read actual local files/code/user-named resources first — never answer about local code from memory.
3. **Deliver in chat (Veil of value):** Surface question-domain thinking and **never hide caveats/gaps/uncertainty**; hide internal skill/mode/phase/routing plumbing. Do not write a plan file (offer to save only if a reusable comparison/summary warrants it; skip offer in headless mode).

## Step 1 & 1b: Research Need & Focused Q&A (Plan-Seeking)

- **Q&A (`<= 3` questions via blocking question tool; fallback to numbered chat only if absent/erroring):** Ask only unknowns that materially change structure, offering informed options + final option `"Skip — just make the plan with reasonable assumptions"`. Skip Q&A if major variables are already clear.
- **Research need:**
  - *Timeless/conceptual:* Skip research; optionally offer targeted search afterward.
  - *Time-sensitive (venues, dates, prices, schedules, current events):* Decompose into `2–5` focused questions, prefer user-named sources first (then web search), dispatch bounded workers only if authorized/available (extraction tier only when `worker_model_override: supported`; else serial), and collate before structuring.

## Step 2 & 3: Structure & Save/Share

Match format to task (never use the software Implementation Units template):
- *High personal preference* -> 2–3 curated options per category; *Logical sequence* -> single prescriptive ordered path; *Hybrid* -> fixed skeleton with marked choice points.
- Prefer scannable bullets/tables over prose; make steps actionable, dependency-ordered, time/resource/contingency-aware, and domain-shaped (itinerary, syllabus, runbook, project/research plan, options menu).

**Save/share checkpoint (blocking question tool):** *"Plan ready. How would you like to receive it?"* -> Option 1 **Save to disk** (ask destination: `docs/plans/` if present, cwd, `/tmp`, or custom path; filename `YYYY-MM-DD-<descriptive-name>-plan.md`; start with `# Title` + `Created: YYYY-MM-DD`, **no YAML frontmatter**). Never offer `/spec-work` or issue creation.
