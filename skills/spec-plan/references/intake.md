# Planning Intake

**Trigger:** Phase 0.2 source discovery through Phase 0.7 scoping synthesis. Apply `SKILL.md` global contract; resolve `references/...` from skill root.

## Core Principles & Quality Bar

1. **Product Contract is source of truth** (enrich requirements-only unified plans in place).
2. **Decisions, not code** (approach, files, risks, test scenarios; directional pseudo-code/DSL only).
3. **Research before structuring**; **right-size by depth**; **defer execution-time unknowns**; **keep plans portable** (no tool-specific executor scripts).
4. **Carry execution direction lightly** (natural-language signal for TDD/characterization/smoke when warranted — no enum or micro-choreography).
5. **Honor user-named resources** (CLI/MCP/URL/file/prior artifact — discover before assuming absent; disclose failure instead of silently substituting).
6. **Inventory before invention** — inspect existing capabilities, owners, and extension points before proposing a new abstraction, adapter, orchestrator, integration seam, or durable source surface; prefer `reuse / extend / compose / new` per `references/planning-evidence-boundaries.md`.

**Quality bar:** Problem frame + scope boundary, first-screen Goal Capsule, requirements traceability, repo-relative file + explicit test paths, decisions with rationale, existing patterns, evidence provenance/limitations when material, `reuse/extend/compose/new` posture when triggered, conditional multi-surface & high-risk coverage, enumerated test scenarios per feature unit, and dependency ordering.

## 0.2 Find Upstream Product Contract

Recognize exactly two durable origin shapes: `spec-brainstorm` requirements-only unified plan (`product_contract_source: spec-brainstorm`) and legacy `docs/brainstorms/*-requirements.{md,html}` (current `spec-prd` artifacts use the legacy shape; do not invent `product_contract_source: spec-prd`). Search order:
1. **Explicit user path:** `requirements-only` unified plan -> enrich in place; `implementation-ready` -> resume/deepen (`references/resume.md`); legacy requirements -> new unified plan in `docs/plans/`.
2. **Recent `docs/plans/*.{md,html}`** with `artifact_contract: spec-unified-plan/v1` + `artifact_readiness: requirements-only` + `product_contract_source: spec-brainstorm`. Skip a superseded sibling only after verifying source path, conversion-time source version, target path, and unchanged scope/blockers (otherwise prompt the user to select).
3. **Legacy `docs/brainstorms/*-requirements.{md,html}`** (read-only historical input; do not migrate).

Relevance requires semantic topic/problem match (30-day recency only raises ordering priority — recheck durable source refs/snapshots/invalidation conditions). If multiple match, ask the user which to use.

## 0.3 Use Upstream Product Contract

- **Requirements-only unified plan:** Scan metadata, Goal Capsule, Product Contract, Open Questions, and Sources; announce in-place enrichment. Capture the exact Product Contract bytes (`<!-- PRODUCT_CONTRACT_START -->`..`END` when present, else `## Product Contract` to next H2) and publish that region **byte-for-byte unchanged**. Immediately after `## Planning Contract`, write: `Product Contract unchanged (byte-preserved upstream source slice)`. Reference R/A/F/AE IDs without restating or normalizing them. Record any product conflict/change outside the region and return load-bearing product changes to the owning producer (load-bearing product conflicts block `implementation-ready` promotion until that producer updates the Product Contract; current-user status, `confirm:auto`, headless mode, or planning judgment never transfer Product Contract ownership to `spec-plan`; no duplicate plan unless explicit `output:` conversion or pipeline override — report old and new canonical paths).
- **Legacy requirements doc:** Announce as origin, carry forward Problem Frame, A/F/AE IDs, Requirements, Scope Boundaries (including `Deferred for later` / `Outside this product's identity`), decisions, dependencies/assumptions, and blocking/deferred questions with `(see origin: <path>)`; verify nothing was silently dropped. Honor PRD fields (`checkpoint-prd`, `can_enter_spec_plan: no`, Handoff Context Slice); producer receipts remain optional diagnostics.
- **No upstream doc:** Direct planning creates a unified plan with `product_contract_source: spec-plan-bootstrap`.

## 0.4 Planning Bootstrap & Route-Out

If no origin exists or input is unclear, suggest `spec-brainstorm` for unresolved product framing or unfamiliar domain territory (blindspot pass), but always allow continuing here. Keep bootstrap brief (problem frame, intended behavior, scope/non-goals, success criteria, blockers/assumptions); tag any unconfirmed load-bearing WHAT as a **planning-time assumption** and return material unresolved WHAT to Phase 0.5's authority guard.

- **Bug-shaped prompt:** When the bug surface is locally reachable (cwd or another local repo), offer `spec-debug` alongside continuing `spec-plan` (in headless mode, skip the menu and continue `spec-plan`). If the target is another local repo, explicitly announce the read path and target `docs/plans/` output path **before** cross-repo investigation, then offer the orthogonal `spec-debug` choice.
- **Atomic ready-to-execute task:** Suggest `spec-work` alongside continuing.

## 0.5 Classify Outstanding Questions (Product-Decision Authority Guard)

Reclassify `Resolve Before Planning` / `checkpoint-prd` / `can_enter_spec_plan: no` / PRD Outstanding Questions into planning work **only** when purely technical/architectural; keep product behavior/scope/success-criteria gaps as true blockers.

- **Authority guard:** Converting a true blocker into an explicit assumption/decision (Option 2) is allowed **only** when the current user has WHAT authority, personally confirms the concrete decision, and has not disclaimed authority. `"Decide it yourself"`, `"don't ask"`, `confirm:auto`, headless/pipeline mode, or user status never transfer WHAT authority. Explicit non-Product-Owner disclaimers disable Option 2 and return to the owning producer (or emit a blocked checkpoint on direct bootstrap).
- **Headless/pipeline fail-closed:** Never silently decide product behavior, route true WHAT blockers into Assumptions, promote readiness, or hand off — return the blocked checkpoint to the producer/owner.
- When true blockers remain and the user passes the authority guard, ask: (1) return to owning producer (`spec-brainstorm`/`spec-prd`), or (2) confirm each decision and record original blocker, decision/assumption, consequence, and accepted risk.

## 0.6 Assess Depth & Conditional Lenses

Classify as **Lightweight** (bounded, low ambiguity), **Standard** (normal feature/refactor with KTDs), or **Deep** (cross-cutting, high-risk, strategic). Load conditional planning lenses only when triggered:
- High-impact production risk -> `references/high-risk-plan-lens.md`
- Durable public/cross-module interface or schema evolution -> `references/interface-and-evolution-lens.md` (not private helpers or review drift)
- User-visible UI/form/state/a11y/responsive behavior -> `references/frontend-engineering-lens.md` (not backend/type/fixture/token-only or pure polish)

Ask one targeted question only if depth is unclear.

## 0.7 Solo-Mode Scoping Synthesis

Fires **only** on solo bootstrap (`product_contract_source: spec-plan-bootstrap`, stayed in `spec-plan`, Phase 0.5 cleared, not Phase 0.1 resume/deepen; upstream-sourced runs use Phase 5.1.5). Re-read `references/output-mode.md` to resolve `SKIP_SCOPING_CONFIRM`, then read `references/synthesis-summary.md`. Compose the internal Stated/Inferred/Out-of-scope draft and emit the solo stage-2 synthesis (scope claim + call-outs only — no units, paths, or PR sequencing; silent proceeding is forbidden). Wait only for pending unauthorized decisions or required confirmation; once Phase 0.5 is clear, autonomous authorization, Lightweight + 0 call-outs, headless mode, or `SKIP_SCOPING_CONFIRM` proceeds per `references/synthesis-summary.md` (routing unconfirmed Inferred bets to `## Assumptions`).
