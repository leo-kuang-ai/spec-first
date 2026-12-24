# Resume And Domain Routing

**Trigger:** Phase 0.1 resume, historical completion, approach-altitude, and domain classification. Apply `SKILL.md` global contract.

## 0.1 Resume, Historical Completion & Deepening Fast-Path

Resume discovery requires a resolved target repo (if absent, skip discovery and continue to 0.1a/0.1b; an explicit user-supplied plan path can still be inspected directly with repo-scope limitation noted).

- **Historical plan completion (`completed`, `partially-shipped`, `superseded`):** Triggered only by an explicit user request to finish remaining work (never by read-only review/explanation/deepening). Verify current repo, source, acceptance evidence, successor links, and authorized scope first (historical claims never replace verification):
  - Preserve original plan text, status, and old task-pack pins unchanged (never reset status or rebind old task packs).
  - Reuse an existing active successor named by the user or linked by explicit provenance **only** when scope matches, source refs are reachable, and acceptance stays valid (never pick by date alone; missing provenance or conflicting scope blocks).
  - Otherwise, if unfinished scope is confirmed, create a separate successor in `docs/plans/` (MD `status: active`, HTML no status) citing old plan + current evidence, separating completed vs remaining scope, without rewriting upstream Product Contract; run normal readiness/review and return to `spec-work`/execution owner (if zero remaining scope, deliver verified evidence without an empty plan).
- **Metadata-first eligibility gate:** Read target metadata and major-section outline before choosing resume or deepen. Only `artifact_readiness: implementation-ready` unified plans with all major implementation sections (or complete legacy software plans) may enter the Phase 5.3 deepening fast path. Artifacts with `artifact_readiness: requirements-only`, `can_enter_spec_plan: no`, or missing implementation sections **must** route through Phase 0.2 -> Phase 0.5 (never fire an update-or-create resume prompt for `requirements-only` enrichment inputs; pipeline mode always updates in place without prompting). User wording like `"deepen"` never overrides this gate.
- **Resume & deepen routing:** For normal matching existing plans, confirm update-in-place vs new plan (plans store no per-unit progress; git owns progress). `"deepen"`/`"deepening"` targeting a whole eligible plan triggers the Phase 5.3 interactive fast path (section-specific edits like `"strengthen the risk section"` follow normal resume; existing `deepened:` date still runs normal gap evaluation). Key on **extension first, then frontmatter**:
  - `.html` plan (visible header metadata, no YAML) or `.md` WITH YAML frontmatter -> short-circuit to Phase 5.3 in **interactive mode**.
  - `.md` WITHOUT YAML frontmatter (`# Title` + `Created:`) -> route to `references/universal-planning.md`.
- **Format preservation:** Resume keeps the existing `.md`/`.html` format unless overridden by an explicit `output:` token or **pipeline mode** (pipeline always forces `OUTPUT_FORMAT=md`, writing parallel `<basename>.md` and leaving `.html` untouched).

## 0.1a Approach-Altitude Gate

Runs after 0.1 and before 0.1b (domain-general):
- **Explicit (always honored):** Requests for *how* to produce the deliverable ("plan for a plan", "plan the approach", "don't do it yet — plan how you'd approach it") -> load `references/approach-altitude.md` and hold at approach.
- **Proactive (rare, conservative):** Offer a **single dismissible line** (never a blocking menu, before reading inputs) **only** when **both** *method uncertainty* (genuinely competing methodologies yielding different deliverables — not routine rollout/sequencing variants or mere scale) AND *high cost of getting it wrong* are clearly high. Stay silent when low or borderline.
- **Disjointness (R16):** Investigative/analytical questions without approach-language pass untouched to 0.1b (answer-seeking).

## 0.1b Classify Task Domain

- **Software (build/modify/refactor/deploy/architect code, schemas, infra):** Re-read `references/output-mode.md` to settle pending config/defaults, then continue to Phase 0.2.
- **Non-software or analytical/answer-seeking** (even if mentioning code/repos/APIs, e.g., "how does our approach compare to Y?"): Load `references/universal-planning.md` and skip software phases. Ask only when genuinely ambiguous (e.g., bare `"plan a migration"`).
