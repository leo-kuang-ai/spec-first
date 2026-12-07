# External Research Signals And Conditional Dispatch (On-Demand)

Load this reference from `references/research.md` when Stage 1 fires an explicit external-research request, the topic is high-risk (security, payments, privacy, external APIs, migrations, compliance), or local codebase patterns are absent/thin and external research must be classified and executed.

## Stage 3 — Implicit Signals For External Research

Pay attention to conversation and local-scan signals when no explicit request fired:
- **User familiarity / intent / topic risk / uncertainty level** — files pointed to directly suggest familiarity; security/payments/external APIs warrant caution regardless of user signals.
- **Leverage technology context from local scan**:
  - Pass exact framework identifiers/versions (read fresh from their owning manifest) to `framework-docs-researcher`.
  - Well-established local technology layer → lean toward skipping external research.
  - Absent or thin technology layer (e.g., no existing proto files for a new gRPC service) → lean toward external research.
  - Deployment infrastructure (Docker, K8s, serverless) → pass into downstream research context.
  - Monorepo scoped to one service → pass that service's tech context, not the aggregate of all services.

**Always lean toward external research when:**
- High-risk topic: security, payments, privacy, external APIs, migrations, compliance.
- Fewer than 3 direct local examples of the needed pattern, or only adjacent-domain patterns exist (frame query around the domain gap specifically).
- User is exploring unfamiliar territory or relevant layer is absent/thin.
- Recommendations depend on a genuinely external, **unsettled** option set (intent: landscape), bounded by: (a) option set lives outside the repo, (b) materially shapes a KTD/dependency/architecture choice, (c) no settled local/team choice exists. Improvement verbs alone never satisfy this.

**Skip external research when** (only when Stage 1 found no explicit request):
- Strong local pattern with multiple recent direct examples, user already knows intended shape, or external context adds little value.
- When an explicit request fired alongside a settled local/team choice, **narrow** research to current pitfalls/docs/practices for the chosen stack instead of re-surveying the whole option set.

Announce the decision and intent briefly before continuing (e.g., *"Your codebase has solid patterns for this. Proceeding without external research."* or *"This involves payment processing, so I'll research current best practices first (implementation-guidance)."*).

## Phase 1.3 External Research Execution (Conditional)

Execute only within the authorization boundary in `references/research.md`. When delegation is authorized and the semantic probe yields an eligible candidate, dispatch by Stage 2 intent; when external access is authorized but delegation is unavailable, apply the selected prompt inline or serially. If external access itself is not authorized, record the gap and continue only when non-blocking. Read the selected prompt asset from `references/agents/`; for `web-researcher.md`, pass a focus hint plus the planning context summary and do **not** pass codebase content.

- **Implementation-guidance** — run in parallel:
  - `references/agents/best-practices-researcher.md` with the planning context summary.
  - `references/agents/framework-docs-researcher.md` with the planning context summary and exact frameworks/versions from Phase 1.1 where available.
- **Landscape / option-discovery** — `references/agents/web-researcher.md` with the focus hint and planning context summary. For code-host competitor scans, include project names/URLs, release recency/activity, CLI/UX shape, install path, docs/examples, plugin/extension surfaces, recurring issue themes, and license (treat star counts as weak signal only).
- **Mixed** — **sequential, not parallel**: run `web-researcher` first to map the landscape and produce a shortlist; then run `framework-docs-researcher` and/or `best-practices-researcher` against the shortlisted technologies only when their details materially shape the plan.

**Tool-unavailable handling:** `web-researcher` self-checks for web tools and stops if missing. Never block on this: warn, proceed, and carry the gap into Phase 1.4 so the plan records it honestly — especially when the user explicitly requested external research.
