# Deepening Workflow

Loaded only when Phase 5.3.2 determines deepening is warranted (executes 5.3.3–5.3.7, then load `references/plan-handoff.md` for 5.3.8–5.4). When high-risk signals apply, pair with `references/high-risk-plan-lens.md` as semantic readiness criteria.

## 5.3.3 Score Confidence Gaps

For each section compute: **Trigger count** (matching checklist problems) + **Risk bonus** (`+1` if high-risk and section materially bears on it) + **Critical-section bonus** (`+1` for `Key Technical Decisions`, `Implementation Units`, `System-Wide Impact`, `Risks & Dependencies`, `Open Questions` in Standard/Deep plans).

- Candidate if **2+ points** (or **1+ point** on a materially relevant high-risk section). Pick top **2–5** sections (**1–2** for high-risk Lightweight). If `deepened:` is already set, prefer un-deepened sections with comparable scores.
- **Section checklists:**
  - *Requirements:* vague/untraced requirements, missing success criteria, dropped origin A/F/AE IDs.
  - *Context/Research/Sources:* cited patterns/learnings unused in decisions/units; generic research; ungrounded advisory/provider/dirty/cross-repo evidence missing provenance, freshness, limitations, or plan impact.
  - *Key Technical Decisions:* missing rationale/tradeoffs/rejected alternatives; unaddressed design fork; missing agent-native parity/workspace/approval decisions; proposed abstraction/seam/durable surface missing `reuse / extend / compose / new` posture, thin-glue bounds, or rejected-owner reason; value-free wrappers or forced incoherent reuse.
  - *Open Questions:* hidden product blockers, planning questions wrongly deferred, unsupported resolutions, vague deferrals.
  - *High-Level Technical Design:* wrong medium, implementation code instead of directional pseudo-code, missing HTD on Standard/Deep plans with DSL/API/multi-component/state-heavy flows.
  - *Implementation Units:* unclear dependencies, missing file/test paths, vague/oversized/micro-step units, thin/blank test scenarios on feature units (`Test expectation: none` is non-feature only), vague verification outcomes, missing agent-native checks, renumbered U-IDs, missing origin F/AE-ID citations.
  - *System-Wide Impact:* missing callbacks/middleware/parity/agent surfaces, omitted materially-considered surfaces (must be `in-scope`/`out-of-scope`/`deferred`), weak failure propagation/lifecycle/cross-layer coverage.
  - *Risks/Docs/Ops:* unmitigated risks, missing rollout/migration/security/privacy/perf treatment, unclosed `high-risk-plan-lens.md` decisions.

## 5.3.4 Report & Conditional Section-to-Specialist Candidate Map

Announce: `Strengthening [section names] — [brief reason for each]`. Select **1–3 specialists per section** (usually `<= 8` total). All names are skill-local seeds under `references/agents/<name>.md` (never `subagent_type`/typed agents). **Applicability gate:** load/dispatch a specialist only when its positive trigger fired, the section poses an unresolved question for it, and current source/origin does not already close it.

- **Requirements / Open Questions:** `spec-flow-analyzer`, `repo-research-analyst` (`Scope: architecture, patterns`).
- **Context / Research / Sources:** `learnings-researcher`, `framework-docs-researcher`, `best-practices-researcher`, `web-researcher` (landscape/unsettled external options), `git-history-analyzer` (only when historical rationale is missing).
- **Key Technical Decisions:** `architecture-strategist`, `pattern-recognition-specialist`, `agent-native-planning-strategist` (conditional), `framework-docs-researcher`/`best-practices-researcher` (external grounding).
- **High-Level Technical Design:** `architecture-strategist`, `repo-research-analyst` (`Scope: architecture, patterns`), `agent-native-planning-strategist` (conditional), `best-practices-researcher` (DSL/API).
- **Implementation Units / Verification:** `repo-research-analyst` (`Scope: patterns`), `pattern-recognition-specialist`, `agent-native-planning-strategist` (conditional), `spec-flow-analyzer` (flow sequencing).
- **System-Wide Impact:** `architecture-strategist`, `agent-native-planning-strategist` (conditional), plus risk-matched `performance-oracle` / `security-sentinel` / `data-integrity-guardian`.
- **Risks / Operational Notes:** risk-matched `security-sentinel`, `data-integrity-guardian` (plan migrations/backfills — not PR `data-migration-reviewer`), `performance-oracle`, and `deployment-verification-agent` (**only** for real persistent migration/backfill, staged/flagged rollout, multi-version compatibility, or production launch verification — never ordinary module edits).

Pass each specialist: scope prefix (if supported), plan summary, exact section text, fired checklist triggers, depth/risk profile, and specific question. Require decision-changing findings only — **no implementation code or shell commands**.

## 5.3.5–5.3.6 Execution Mode & Targeted Research

- **Direct mode (default)** for small sets. **Artifact-backed mode** only when `>5` agents, long excerpts, or bulky high-risk analysis would crowd context: create one OS-temp dir via `SCRATCH_DIR="$(mktemp -d -t spec-plan-deepen-XXXXXX)"` (never `.context/`), pass the resolved absolute `<scratch-dir>` to each subagent to write one compact artifact (3–7 findings, rationale, concrete plan change) and return a short summary.
- **Dispatch vs inline fallback:** Launch generic workers (omit `mode` parameter) only with `worker_dispatch_authorization: authorized`, `worker_dispatch_capability: available`, and required data auth; otherwise run concise lenses inline sequentially (`dispatch_authorization_missing` / `subagent_capability_missing` / `worker_capability_unproven`), loading a full asset only when needed. Re-evaluate remaining triggers after each inline gain and stop once closed. On conflicts: repo/origin evidence > generic advice; official docs > secondary summaries; record real tradeoffs explicitly.

## 5.3.6b Interactive Finding Review (Interactive Mode Only)

Skip in auto/pipeline mode. Group recommendations by **issue/decision** (side-by-side options, costs, rationale, sources — never bundle unrelated options). For each decision ask: `Accept` / `Reject` / `Discuss` (after brief discussion, re-ask `Accept` / `Reject` only). If **0 findings accepted**, report `"No findings accepted — plan unchanged."`, load `references/plan-handoff.md`, and jump directly to Phase 5.4 (skip 5.3.7 and 5.3.8; leave OS-temp `$SCRATCH_DIR` for debugging).

## 5.3.7 Synthesize & Integrate at Owning Decision

Strengthen only selected sections (interactive: accepted findings only). Deepening may tighten prose and delete superseded text in place. Update `deepened: YYYY-MM-DD` when substantively improved.
- **Preserve invariants:** **Never renumber existing U-IDs** (keep IDs on reorder; original ID stays on split + next unused ID for new unit; keep deletion gaps); preserve `KTD<N>` IDs and authentic settlement provenance; never add implementation code/git choreography/generic `Research Insights` dumps/full rewrites; never silently resolve product ambiguities (record under `Open Questions`, suggest `spec-brainstorm`); never rewrite the byte-preserved Product Contract.
- **Judge concerns (`structure.md` § 3.8):** Recheck evidence/harm, deduplicate by underlying failure, mark each `applied`, `deferred`, `considered-and-not-built`, or `withdrawn` with reason; count only active actionable findings at handoff; never treat self-check as independent review.
