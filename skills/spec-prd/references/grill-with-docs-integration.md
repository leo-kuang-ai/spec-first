# Grill-With-Docs Integration

Default relentless clarification mode for `create`/`refine` inputs (rough PRD, draft, `reference-claims`, `resume-prd`, `pure-text`, multi-source notes, screenshots/OCR, meeting/chat logs) or whenever the user names `grill-with-docs` / asks for sustained grilling or `CONTEXT.md`/ADR updates. Compact PRD is earned only when source-first reads already close every relevant branch; bypass/route-out requires an explicit reason.

## Embedded Upstream Source Snapshot

The embedded upstream snapshot is historical input, not mutation authorization (snapshot date `2026-06-27`, package-local, zero maintainer-local paths; never separate public entrypoints; adapted candidate-only rules below supersede any upstream context/ADR edit instruction):

```yaml
# Upstream skills adapted:
name: grill-with-docs
name: grilling
name: domain-modeling
```

## Original Behavior Contract

Interview the owner relentlessly until shared understanding is reached, walking down each branch of the decision tree and resolving dependencies one by one:
- Use the parent skill Interaction Method (blocking question tool first, else `chat-fallback`).
- Ask **exactly one question at a time** and wait for feedback before continuing.
- Explore the codebase/docs/tests/contracts first — source-answerable gaps are never owner questions.
- Provide a defensible `recommended_answer`, explain consequences of choosing/rejecting it, and bind each question to a named gap, source attempt, and `PRD_write_target` (consuming `gap + owner_question_or_assumption + PRD_write_target` from Product Expert Lens and returning closure state).

## 2. Four Source-First Session Actions

1. **Challenge against the glossary:** Immediately call out conflicts with `CONTEXT.md`, `CONTEXT-MAP.md`, `docs/contracts/domain-glossary.md`, or ADRs and ask which meaning governs.
2. **Sharpen fuzzy language:** Replace vague/overloaded terms ("account" -> Customer vs User) with canonical terms + avoid terms/aliases.
3. **Stress concrete scenarios:** Probe happy path, permission/role edges, state transitions, exceptions/failures, negative acceptance, and cross-context handoffs for every load-bearing requirement before a Canonical stop point (each scenario must either expose a gap -> OQ/blocker/`checkpoint-prd` or confirm a named PRD write target; skip ceremony scenarios that do neither; "looks settled" reorders scenarios, never stops a branch).
4. **Cross-reference with code:** Check user statements of current behavior against source/docs/tests/contracts; surface contradictions with evidence and ask which wins.

Apply Canonical scope relevance first (skip out-of-scope items unrelated to authorized behavior, acceptance, permissions, security, or necessary dependencies; never drop real load-bearing gaps for low value or later release). Stop a branch **only** at a Canonical stop point (`SKILL.md`); no owner cap/continue signal -> `checkpoint-prd` fallback, never silent `ready-for-planning`.

## 3. Persistence & Candidate-Only Promotion Rules

- Write durable closure strictly under `docs/brainstorms/*-requirements.md` so `spec-plan` never needs external context files to recover requirements.
- Keep `CONTEXT.md`, `CONTEXT-MAP.md`, project glossaries, and `docs/adr/**` completely unchanged during create/refine/validate runs. Product confirmation authorizes PRD WHAT; it does not authorize project-level glossary/context/ADR mutation. Never hand-edit generated runtime mirrors across any of the 9 supported hosts (`.claude/`, `.codex/`, `.agents/skills/`, `.agents/spec-first/agy/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`).
- After PRD-local closure, emit a **candidate-only** promotion block for qualified cross-release terms or ADRs (ADR requires all 3: hard to reverse, surprising without context, real tradeoff):
  ```md
  target kind/path: <CONTEXT/glossary/ADR path candidate>
  proposed meaning: <definition or decision>
  provenance: <PRD/source refs>
  applicability scope: <where it applies>
  real consumer: <who will use it>
  reuse rationale: <why it belongs beyond this release>
  invalidation condition: <what makes it stale>
  write status: not written by this workflow
  ```
