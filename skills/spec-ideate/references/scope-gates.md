# Ideation Scope Gates (Phase 0)

Read after `references/output-mode.md`. When subject, mode, and format are clear, resolve Phase 0 in one pass.

- **Refine-vs-generate gate (first):** One existing idea to refine/scope into requirements -> route to `spec-brainstorm`; settled product scope + acceptance asking how to build -> route to `spec-plan` (never send a newly generated/selected idea straight to planning).

## 0.2 Subject-Identification Gate

Questioning rules (0.2 & 0.4): ask ONLY for an identifiable subject or elsewhere substance (<= 3 questions total; never ask solution direction, constraints, audience, tone, or success criteria — those belong to `spec-brainstorm`); keep "Surprise me" as a first-class option.

- **Issue-tracker intent (repo mode, subject-identifying):** triggers ONLY on explicit tracker/report phrasing (`github issues`, `open issues`, `issue patterns/themes`, `what users are reporting`, `bug reports`) — NOT bug-focused hints (`bug in auth`, `fix login issue`).
- **Identifiability:** identifiable if a reader knows what concrete feature/concept/doc/flow/topic to ideate on (`browser sniff` = identifiable; bare `improvements`, `quick wins`, `bugs`, empty = vague — repo presence alone does not settle vagueness; on brief-phrase doubt run one quick filename/README check before asking).
- **Scope question (blocking tool):** Stem: `"What should the agent ideate about?"` Options: `"Specify a subject the agent should ideate on"` (re-check once) | `"Surprise me — let the agent decide what to focus on"` (deterministic routing: `repo-grounded` if in git repo, else `elsewhere-software` requiring >= 1 piece of substance in 0.4; skips 0.3 decisions, never routes to non-software) | `"Cancel — let me rephrase"` (exit cleanly).

## 0.3 Mode Classification & 0.4 Elsewhere Substance

For specified subjects (skip on surprise-me):
1. **Repo-grounded vs elsewhere:** prompt content first, topic-repo coherence second, CWD supporting only. Issue-tracker intent = always repo-grounded; pricing/naming/narrative/brand/personal/non-code = elsewhere.
2. **If elsewhere -> software vs non-software:** classify by whether the *subject* is a software artifact/product/page/service (`elsewhere-software`, even for copy/UX/CRO/pricing on that app) vs zero software surface (`elsewhere-non-software`: brand naming, narrative, personal, non-digital business, physical product).

State inferred approach in one plain-language sentence without leaking internal mode labels (`Treating this as a topic in this codebase — about X` / `...product/software topic outside this repo...` / `...naming|narrative|business|personal topic...`). Ask one two-option plain-language confirmation ONLY on genuine ambiguity.
- **Non-software routing:** run Phase 1 elsewhere grounding (skip repo scan and learnings by default; web research only if `external_research_authorization: authorized`), then load `references/universal-ideation.md` in place of Phase 2 software frames and Phase 5 software menu.
- **0.4 Substance gate (elsewhere modes or no-repo surprise-me):** load `references/elsewhere-and-optional-grounding.md` before Phase 1.

## 0.5 Focus, Volume & Scaling

- **Default volume:** ~6–8 ideas/frame (~36–48 raw across 6 frames; ~24–32 across 4 issue frames; ~25–30 post-dedupe) -> keep top **5–7 survivors** (honor explicit overrides like `top 3`, `100 ideas`, `raise the bar`; preserve overrides across issue fallback).
- **`go deep` override:** moves entire fleet to ceiling tier, doubles Phase 2 verification read budget (10 reads), adds a second critic in Phase 3, and **suppresses tactical scope completely**.
- **Tactical scope (`polish`, `typo(s)`, `quick wins`, `small improvements`, `cleanup`, `small fixes`; suppressed by `go deep`):** 3–4 ideas/frame, 2–3 verification reads/agent (restored to >= 5 if explicit raw total exceeds tactical default), <= 3 axes & <= 3 scouts, meeting-test waived in generator + verifier payloads (basis verification kept; fleet/frame set unchanged).

## 0.6 Cost Transparency Notice

Resolve `external_research_authorization: authorized | missing` before Phase 1 (authorized ONLY on explicit current user/upstream request for web/external/provider research or issue-tracker evidence — never inferred from `go deep`, surprise-me, or tool availability; missing records `external_research_authorization_missing` and drops web/issue legs).

Emit one short informational cost line from actual resolved legs (referencing `grounding.md`, `decomposition.md`, `divergent-ideation.md`, `universal-ideation.md`; label unresolved legs conditional; never claim independent agents/diversity when running inline/serially under `dispatch_authorization_missing` / `subagent_capability_missing` / `worker_capability_unproven`).
