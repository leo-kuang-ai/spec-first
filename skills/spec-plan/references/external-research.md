# External Research Signals And Conditional Dispatch (On-Demand)

Load from `references/research.md` when Stage 1 fired an explicit external request, topic is high-risk (security/payments/privacy/external APIs/migrations/compliance), or local patterns are absent/thin.

## Stage 3 — Implicit Signals

- Pass exact manifest-read framework versions, deployment infra (Docker/K8s/serverless), and scoped monorepo service context into downstream researchers.
- **Lean toward external research:** High-risk domain; `<3` direct local examples or only adjacent-domain matches; unfamiliar territory / absent tech layer; or recommendations depending on an **unsettled** external option set (outside repo, materially shapes KTD/dep/architecture, no settled local choice — generic verbs alone never qualify).
- **Skip (only if Stage 1 did not fire):** Strong recent local patterns + known shape. If Stage 1 fired alongside a settled local choice, narrow research to current pitfalls/docs for that chosen stack. Announce decision and intent briefly.

## Phase 1.3 Conditional Execution

Stay within `references/research.md` dispatch and data-access authorization (inline/serial if delegation unavailable; record gap and continue only if non-blocking when external access is unauthorized). For `web-researcher.md`, pass focus hint + planning summary only (**never** codebase content):
- **Implementation-guidance (parallel):** `references/agents/best-practices-researcher.md` + `references/agents/framework-docs-researcher.md` (with exact versions).
- **Landscape / option-discovery:** `references/agents/web-researcher.md` (for code-host competitor scans cover names/URLs, release activity, CLI/UX, install, docs/examples, plugin surfaces, recurring issues, license; stars are weak signal).
- **Mixed (sequential, never parallel):** `web-researcher.md` first for shortlist -> `framework-docs-researcher.md` / `best-practices-researcher.md` only where shortlisted details materially shape the plan.
- **Missing web tools:** Never block — warn, proceed, and carry the gap into Phase 1.4.
