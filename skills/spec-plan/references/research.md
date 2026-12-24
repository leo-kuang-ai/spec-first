# Planning Research

**Trigger:** Phase 1 local/external research and flow analysis. Apply `SKILL.md` global contract and `references/planning-evidence-boundaries.md`.

## Dispatch Authorization, Model Tiering & Launch Hygiene

All specialist prompts under `references/agents/` are skill-local worker seeds (never standalone typed agents; never preload them merely because inline fallback is active — load inline only when a positive trigger fires and concise caller scope lacks needed criteria).

- **Dispatch boundary:** Public `spec-plan` invocation does **not** authorize subagents, parallel work, Slack, or external data access. Record `worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, and `worker_bounded_parallelism`, normalized as `worker_dispatch_outcome`. Missing auth forbids discovery, fixes `not_applicable + unknown`, records `dispatch_authorization_missing`, and runs bounded lenses inline/serially. Only after explicit user/upstream dispatch auth may session registry/schema be checked (`provider_untrusted`): confirmed absence -> `subagent_capability_missing`; incomplete/ambiguous -> `worker_capability_unproven`.
- **Model tiering:** Caller-owned. Request mid-tier for `slack-researcher`/`web-researcher` only when `worker_model_override: supported` (else inherit and disclose `model_override_unsupported`/`model_override_unknown`). Inherit model for architecture/migration/deepening unless current facts establish a cheaper capable tier.
- **Launch hygiene (applies to Phase 1, deepening, and review):** Correct a pre-launch arg rejection once without changing scope/capabilities; queue capacity-limited work (bounded fallback on repeated zero capacity); collect launched outcomes before retrying.

## 1.1 Local Research (Always Runs) & Execution Signals

Build a concise planning context summary from origin or request + root `STRATEGY.md` (legacy `PRODUCT.md`/`VISION.md` only if absent/insufficient) + root `CONCEPTS.md` (advisory vocabulary; surface conflicts without overriding Product Contract).

- **Current-tree orientation (never cached across runs/branches/worktrees):** Within tool authorization, inspect target repo git identity, dirty state, root + scoped `AGENTS.md` (`CLAUDE.md` fallback), stack, and direct source refs; record degraded facts if unreadable.
- **Research execution:** For Lightweight plans, start with bounded inline reads (reclassify if risk/contracts warrant). Skip `learnings-researcher.md` if `docs/solutions/` is absent/empty. When authorized and warranted, dispatch in parallel (else apply inline sequentially):
  - `references/agents/repo-research-analyst.md` (Scope: `patterns`, with planning summary + current-tree orientation).
  - `references/agents/learnings-researcher.md` (with planning summary).
  - **Conditional `references/agents/agent-native-planning-strategist.md`:** Dispatch only for agent/MCP/plugin/skill/prompt/workflow-automation work, existing agent surfaces changing capabilities, high-volume/language-shaped primary domain actions, or UI/API-vs-agent parity risk (skip cosmetic/narrow non-agent work).
  - **Opt-in `references/agents/slack-researcher.md` (never auto-dispatch):** Run only if tools available + user asked + external/dispatch auth granted (pass prior brainstorm Slack section to focus on gaps). If tools + asked without auth -> do not search, record gap; if tools + not asked -> mention Slack tools detected; if no tools + asked -> note Slack plugin required.
- **Provenance & dossiers:** Pass authorized scope + current source identity to every leaf; verify refs/freshness/limitations before synthesis (Slack silence != approval; skills != API truth; leaf conflicts on WHAT return to Product Contract owner). Prefer concise gist + durable direct refs (optional private run-local dossier for bulky evidence; unreadable dossier = missing evidence).
- **1.1b Execution direction signals:** Silently carry lightweight natural-language signals (TDD/test-first, characterization-first on fragile legacy code, smoke-first for config/packaging/UI) into relevant units; ask only if sequencing/risk materially depends on it.

## 1.2–1.3 External Research Decision & Dispatch

1. **Stage 1 (Explicit request wins):** Prompt or origin asking for external input (prior art, competitor scan, web, official docs, best practices, alternatives, named external tech) requires external research unless explicitly opted out (`"no web research"` -> skip and note). Generic verbs (`"improve"`) never trigger it.
2. **Stage 2 (Intent):** Classify as `implementation-guidance` (approach settled -> how to build well), `landscape / option-discovery` (unsettled external options), or `mixed` (landscape first, then implementation guidance).
3. **Stage 3 (Implicit signals & execution):** Skip with brief note when strong local patterns exist and Stage 1 did not fire. When Stage 1 fired, topic is high-risk (security/payments/privacy/external APIs/migrations/compliance), or local patterns are absent/thin, load `references/external-research.md` for full Stage 3 signals and Phase 1.3 dispatch (`best-practices-researcher.md`, `framework-docs-researcher.md`, `web-researcher.md`).

## 1.4–1.5 Consolidation, Reclassification, Tracing & Flow Analysis

- **1.4 Consolidate:** Land external findings directly in KTDs, Alternatives, Risks, or Sources (no padded appendix). Record internal flag: was external research **load-bearing** (materially shaped KTD/Alternative/Scope/Risk) for Phase 5.3.2? Record explicitly if requested external research was unavailable.
- **1.4b Reclassify Lightweight -> Standard** if research reveals external contract surfaces (external/CI env vars, public APIs/CLI flags, CI/Docker/deploy configs, exported shared types, externally linked docs). Note consumer evidence honestly (`unknown != non-existent`; consumer discovery is not an extra precondition for contract changes).
- **1.4c Decision-critical behavior trace:** When a decision depends on unestablished trigger/state/failure behavior, run one bounded direct-source trace inline (or authorized `spec-explain`); attribute rationale to records or mark inferred.
- **1.5 Flow & edge-case analysis (Standard/Deep or unclear flows):** Apply `references/agents/spec-flow-analyzer.md` (authorized dispatch or concise inline lens) to find missing edge cases, state transitions, and handoff gaps; feed concerns through `structure.md` § 3.8 before creating units.
