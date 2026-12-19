# Persona Catalog

16 reviewer personas organized into always-on, cross-cutting conditional, and stack-specific conditional layers, plus spec-first local prompt assets. The orchestrator uses this catalog to select which reviewers to spawn for each review.

## Always-on (4 structured personas + 2 local prompt assets)

These six run on admitted full reviews. Apply the lite exception in `references/select-and-route.md` before dispatch. Inline uses selected criteria locally without launching personas or claiming independent results.

**Structured persona prompt assets:**

| Persona | Prompt asset | Focus |
|---------|-------|-------|
| `correctness` | `correctness-reviewer` | Logic errors, edge cases, state bugs, error propagation, intent compliance |
| `testing` | `testing-reviewer` | Coverage gaps, weak assertions, brittle tests, missing edge case tests |
| `maintainability` | `maintainability-reviewer` | Structural quality, complexity deletion, 1k-line regressions, coupling, type-boundary leaks, dead code, premature abstraction |
| `project-standards` | `project-standards-reviewer` | CLAUDE.md and AGENTS.md compliance -- frontmatter, references, naming, cross-platform portability, tool selection |

**spec-first local prompt assets (unstructured output, synthesized separately):**

| Prompt asset | Focus |
|-------|-------|
| `agent-native-reviewer` | Verify new features are agent-accessible |
| `learnings-researcher` | Search docs/solutions/ for past issues related to this PR's modules and patterns |

## Conditional (10 personas)

Spawned when the orchestrator identifies relevant patterns in the diff. The orchestrator reads the full diff and reasons about selection -- this is agent judgment, not keyword matching.

| Persona | Agent | Select when diff touches... |
|---------|-------|---------------------------|
| `security` | `security-reviewer` | Auth/tenant/resource authorization, untrusted model/tool/web outputs crossing into a reachable dangerous sink, credential handling, privileged agent/tool actions (also evaluated on `cross_layer_seam` for client-trust/SSR leaks and `supply_chain_or_release` for build/CI/runtime boundaries per `references/select-and-route.md`); not schema-only drift or unreachable dependency advisories |
| `performance` | `performance-reviewer` | Database/ORM query patterns, algorithmic complexity, large-scale transformation, batch processing/fan-out, or caching strategies have specific resource implications; mere async/concurrent execution or caching data structures is insufficient to address them. |
| `api-contract` | `api-contract-reviewer` | Changes in external consumption such as route/request/response, serializer, event schema, API version, or evidence of downstream calls to public package signature (also escalated on Stage 1b `high_fanin_files` or `cross_layer_seam` per `references/select-and-route.md`); internal module exports alone are insufficient to trigger. |
| `frontend-quality` | `frontend-quality-reviewer` | Internal-only diff review for user-visible forms/navigation/components, async state completeness, semantic HTML/ARIA, keyboard/focus, contrast, responsive/layout/motion; semantic activation, not file extension |
| `data-migration` | `data-migration-reviewer` | Migration files, schema dumps (`db/schema.rb`, `structure.sql`), backfill scripts, data transformations — **not** model/query-only changes without migration artifacts |
| `reliability` | `reliability-reviewer` | I/O/async failure handling, retry/timeout, correlation propagation, telemetry emission, alert owner/action/runbook, health checks (also evaluated on `supply_chain_or_release` for runtime/rollout resilience per `references/select-and-route.md`); not pure in-memory transforms |
| `adversarial` | `adversarial-reviewer` | Diff has >=50 changed executable lines excluding tests, generated files and lockfiles, OR Stage 1b `high_fanin_files` is non-empty per `references/select-and-route.md`, OR touches auth, payments, data mutations, external API integrations, or other high-risk domains, OR adds/modifies a **silent-pass verification mechanism** — a guard whose failure mode is going green while the real thing is red: CI/CD gating logic, merge-blocking checks, build/deploy steps, coverage/lint gates, or test infrastructure/mocks that could mask production. This trigger fires on the *mechanism* independent of line count and the auth/data heuristics. Scope guard: it does **not** fire on ordinary per-feature test assertions — a unit test asserting business logic is `testing`'s job — only on gating/CI/build/deploy/harness changes |
| `previous-comments` | `previous-comments-reviewer` | **PR-only AND comment-gated.** Reviewing a PR that has existing review comments or review threads from prior review rounds. Skip entirely when no PR metadata was gathered in Stage 1, OR when Stage 1's `hasPriorComments` flag is false (no `reviews` and no `comments` on the PR). |
| `fullstack-seam` | `fullstack-seam-reviewer` | **Cross-layer / SSR-RSC gated.** Stage 1b `cross_layer_seam: true` (diff crosses ≥ 2 layers among `frontend`, `backend`, `data`) OR diff semantically crosses an SSR/RSC or Server Action (`'use client'`/`'use server'`) boundary: audits DB ↔ API/BFF ↔ UI payload/type/error/cache-invalidation seams, SSR/RSC runtime boundaries, end-to-end interaction failure loops, and half-wired dead seams without duplicating single-layer UI, security, performance, or test-mock findings. |
| `domain-state-integrity` | `domain-state-integrity-reviewer` | Diff materially touches domain state machines/status transitions, billing/payments/ledger/quota/inventory mutations, idempotency keys, distributed locks, queue/webhook consumers, scheduled reconciliation jobs, or cross-store dual-writes; not ordinary stateless CRUD, pure UI, or generic I/O timeouts. |

## Stack-Specific Conditional (2 personas)

These reviewers cover runtime behavior the always-on personas do not specialize in. Structural and maintainability concerns live in the always-on `maintainability` persona — do not spawn extra stack reviewers for philosophy or convention-only passes.

| Persona | Agent | Select when diff touches... |
|---------|-------|---------------------------|
| `julik-frontend-races` | `julik-frontend-races-reviewer` | Stimulus/Turbo controllers, DOM event wiring, timers, async UI flows, animations, or frontend state transitions with race potential |
| `swift-ios` | `swift-ios-reviewer` | Swift files, SwiftUI views, UIKit controllers, `.entitlements`, `PrivacyInfo.xcprivacy`, `.xcdatamodeld`, `Package.swift`, `Package.resolved`, storyboards, XIBs, or semantic build-setting / target-membership / code-signing changes in `.pbxproj` |

## Spec-First Conditional Local Prompt Assets (migration-specific)

Use `deployment-verification-agent` when the migration-artifact gate applies **and** the change is risky (destructive DDL, backfills, NOT NULL without default, column renames/drops). Schema drift and migration safety live in the `data-migration` persona — not a separate typed agent.

| Prompt asset | Focus |
|-------|-------|
| `deployment-verification-agent` | Go/No-Go deployment checklist with SQL verification queries and rollback procedures |
