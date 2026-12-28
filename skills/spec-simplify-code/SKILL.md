---
name: spec-simplify-code
description: "Simplify recently changed code for clarity, reuse, quality, and efficiency while preserving behavior. Use for tidy/refactor passes; use spec-debug for bugs. Not for new features or behavior changes."
argument-hint: "[blank to simplify current branch changes, or describe what to simplify] [proof-test:<path>]"
---

# Behavior-Preserving Code Simplification

**Arguments:** `[blank to simplify current branch changes, or describe what to simplify] [proof-test:<path>]`

Improve clarity, reuse, structure, and efficiency while keeping exact observable behavior, outputs, errors, side effects, and safety checks intact. Prioritize explicit readability over line count.

- **Ownership & mode:** An inspection request is `report-only` (return findings without edits). Explicit cleanup or caller handoff edits ONLY authorized scope and returns to caller without commits/landing. Consume `proof-test:<path>` tokens as protected verification context (remove from scope before resolving targets; multiple paths supported).
- **Bug route-out:** Failures, crashes, or wrong outputs belong to `spec-debug` — name `spec-debug` and stop instead of mixing bug fixes here.

## Step 1: Identify Scope & Protect Proof

1. Resolve target files in order: explicit user scope (authoritative, never widen) -> git branch diff (`git diff origin/main...` / upstream) merged with `git diff HEAD` uncommitted/staged edits -> recently modified files in context. If empty, ask via the host's blocking question tool (chat fallback if absent/errors) — **Never silently skip the question**.
2. **No-yield preflight:** If resolved scope contains ONLY docs/Markdown, generated/vendored code, lockfiles, formatting, or mass-rename churn, return `nothing to simplify` immediately; on mixed diffs, narrow to substantive code/tests.
3. **Boundaries & proof snapshot:** When the caller provides a plan as context, the plan is not additional simplification scope (`plan:<path>` never widens mutation scope). Preserve `session-settled:` architectural splits and package/runtime boundaries. Snapshot all `proof-test:` files, caller verification evidence, and test-only seams (paths + byte digests; missing named proof file blocks preservation claim; never invent prior RED results).

## Step 2: Run 3 Review Lenses

Before assigning any lens, record live dispatch facts (`workflow invocation does not authorize dispatch`):
```yaml
worker_dispatch_authorization: authorized | missing
capability_probe: not_applicable | attempted | unavailable
worker_dispatch_capability: available | missing | unknown
worker_context_isolation: isolated | inherited | unknown
worker_model_override: supported | unsupported | unknown
worker_bounded_parallelism: supported | unsupported | unknown
worker_dispatch_outcome: dispatched | dispatch_authorization_missing | subagent_capability_missing | worker_capability_unproven | dispatch_backpressure_exhausted | inline_fallback
```
Without authorization: set `capability_probe: not_applicable`, `worker_dispatch_capability: unknown`, `dispatch_authorization_missing`, and run all 3 lenses inline/serially. After authorization, inspect live schemas (`subagent_capability_missing` | `worker_capability_unproven`); keep a dependent gate closed when required isolation is unmet, inherit the model when unknown, and run serially when parallelism is unknown (balanced mid-tier only if `worker_model_override: supported`; `model_override_unsupported` / `model_override_unknown` otherwise). Queue capacity backpressure (`dispatch_backpressure_exhausted` triggers serial/inline completion). **Inline fallback retains full coverage of three rubrics, but does not claim three independent reviewers or multi-agent coverage.**

- **Packet & write boundary:** Packets are minimized, allowlisted, and secret-redacted; `provider_trust_domain=external|unknown` workers get no content-bearing source refs beyond that packet without a separate egress authorization. Declare `mutation_scope=forbidden`, omit `mode`, and compare post-run state against baseline (`worker_mutation_unproven` blocks tampered outputs per `docs/contracts/workflows/worker-dispatch-capability.md`).
- **Load verbatim:** Read and pass full file contents of `references/personas/code-reuse-reviewer.md`, `references/personas/code-quality-reviewer.md`, `references/personas/efficiency-reviewer.md`, and conditionally `references/test-value-lens.md` (ONLY when substantive tests are in scope or test-quality review is requested; read-only assessment, never weakens proof).

## Step 3–5: Filter, Apply Safely, Verify & Report

1. **Protect the proof & safety checks:** **Never simplify away a safety check** (trust-boundary validation, data-loss error handling, auth/escaping/sanitization, accessibility). Skip any finding that weakens `proof-test:` or test seams (`Protect the proof`). Include these constraints in every reviewer packet or inline lens; skip false positives cleanly.
2. **Verify (Step 4):** Run full project typecheck + lint, verify protected proof bytes are unchanged, rerun `proof-test:` / targeted tests (broaden for shared utilities; full suite if unscoped), and explicitly report unavailable tools rather than silently skipping verification. Never relax assertions or types to make checks pass.
3. **Summarize (Step 5):** Report applied improvements by dimension (`reuse`, `quality`, `efficiency`), skipped findings, protected proof outcomes/limitations, and check results — NEVER headline net-lines-removed as the metric.
