---
name: spec-compound
description: "Document a recently solved problem as a reusable learning in docs/solutions/, seeding only its investigated area in CONCEPTS.md. Use after solving and verifying work; route standalone CONCEPTS.md bootstrap or cross-doc refresh to spec-compound-refresh."
argument-hint: "[optional: brief context] [mode:headless]"
---

# spec-compound

**Invocation:** `[optional: brief context] [mode:headless]` (strip recognized `mode:` flags; preserve remaining context/quoted paths).

**Outcome & Done:** one recently solved, verified problem becomes a source-grounded learning under `docs/solutions/`, applicable validations pass, vocabulary capture is recorded (including no qualifying terms), and the truthful mode report is emitted.

## Evidence, Authority & Preconditions

- **Project intelligence boundary:** graph candidates locate material only; durable promotion requires current source, tests, logs, docs, contracts, or owner evidence (`provider_untrusted` candidates, empty results, and handoff artifacts cannot become confirmed knowledge). Fall back to bounded direct reads when providers are unavailable.
- **Counterfactual bar:** capture only reasoning not readily recoverable from final code/tests/docs whose loss risks recurrence or substantial rediscovery. A completed task, large diff, or explicit invocation never lowers the bar. Update a materially inaccurate existing learning instead of duplicating.
- **One problem per run:** never batch multiple learnings. If unsolved/unverified, write nothing and route to `spec-debug` (repairs) or `spec-work` (implementation). Route standalone `CONCEPTS.md` bootstrap to `spec-compound-refresh` and exit.
- **Mode & authority:** read `references/modes.md` before any action (default Full; Lightweight requires low-risk, bounded, verified learning—high-risk material never downgrades; `mode:headless` runs Full without session history, blocking prompts, enhancement, or instruction-file edits). Only the orchestrator writes product files; candidates stay in verified owner-private scratch until semantic promotion and target existence/SHA-256 rechecks pass (per-target atomic rename is not a multi-target transaction). Session-history reads require separate explicit restricted-read authorization. No source-code mutation, commit, push, or generated-runtime edit is authorized.

## Full Mode (Read Each Reference Before Its Step)

Resolve skill-local paths from `SKILL_DIR` (directory containing this `SKILL.md`); user-repo paths stay relative to the target repo.

1. **Research (`references/research.md`):** create verified private scratch; parent classifies (`context.json`) and drafts (`solution.md`) from session evidence; search related docs inline (delegate finder only when warranted and authorized).
2. **Session history (`references/session-history.md`):** eligible, separately authorized interactive Full runs only; record skipped/failed/irrelevant outcome and continue.
3. **Assembly & grounding (`references/assembly.md`):** await Phase 1 inputs; assemble candidate, validate frontmatter/promotion shape, capture vocabulary, ground claims.
4. **Optional enhancement (`references/enhancement.md`):** interactive Full only when specialized review adds value; revalidate changed candidates before promotion.
5. **Publication (`references/promotion.md`):** make semantic promotion decision, recheck targets, publish atomically per target, report partial failures honestly.
6. **Refresh & discoverability (`references/refresh-and-discoverability.md`):** post-publication selective refresh check + instruction-file discoverability check.
7. **Report (`references/report.md`):** emit truthful output, checks, vocabulary result, limits, and refresh recommendation (no follow-up menu; return control to active caller).

## Lightweight Mode

Read `references/lightweight.md` instead of Full. Never dispatches workers, reads session history, seeds absent `CONCEPTS.md`, or edits instruction files; reduced research never waives semantic promotion.
