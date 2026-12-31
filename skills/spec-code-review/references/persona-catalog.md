# Persona Catalog

16 reviewer personas organized into always-on, cross-cutting conditional, and stack-specific layers, plus spec-first local prompt assets. Orchestrator selects by reasoning over the diff, not keyword matching.

## Always-on (4 structured personas + 2 local prompt assets)

Run on admitted full reviews (apply Stage 3c lite exception in `references/select-and-route.md` first; inline uses criteria locally without launching personas or claiming independence).

| Persona | Prompt asset | Focus |
|---------|--------------|-------|
| `correctness` | `correctness-reviewer` | Logic bugs, edge cases, state transitions, error propagation, intent compliance |
| `testing` | `testing-reviewer` | Coverage gaps, weak assertions, brittle tests, mock-mirrored illusions, missing error tests |
| `maintainability` | `maintainability-reviewer` | Structural quality, complexity deletion, 1k-line regressions, coupling, type holes, dead code |
| `project-standards` | `project-standards-reviewer` | `CLAUDE.md`/`AGENTS.md` compliance (frontmatter, refs, naming, portability, tools) |

Unstructured local prompt assets (synthesized separately): `agent-native-reviewer` (agent parity for new user features), `learnings-researcher` (`docs/solutions/` past issues matching changed modules/patterns).

## Conditional (10 personas)

| Persona | Agent | Select when diff touches... |
|---------|-------|-----------------------------|
| `security` | `security-reviewer` | Auth/tenant/resource authz, untrusted inputs -> dangerous sinks, credentials, privileged agent/tool actions (`cross_layer_seam` client-trust/SSR; `supply_chain_or_release` CI/runtime); not schema-only drift or unreachable advisories |
| `performance` | `performance-reviewer` | DB/ORM queries, algorithmic complexity, large transforms, batch/fan-out, or caching with material resource cost |
| `api-contract` | `api-contract-reviewer` | External consumption: routes, request/response, serializers, event schemas, API versions, or public package signatures (escalated on `high_fanin_files` / `cross_layer_seam`); internal exports excluded |
| `frontend-quality` | `frontend-quality-reviewer` | User-visible forms/nav/components, async states, semantic HTML/ARIA, keyboard/focus, contrast, responsive layout, or motion (semantic, not extension) |
| `data-migration` | `data-migration-reviewer` | Migration files, schema dumps (`db/schema.rb`, `structure.sql`), backfill scripts, data transforms (not model/query-only edits) |
| `reliability` | `reliability-reviewer` | I/O/async failure handling, retry/timeout, correlation, telemetry, actionable alerts, health checks (`supply_chain_or_release` rollout resilience); not pure in-memory transforms |
| `adversarial` | `adversarial-reviewer` | >= 50 executable lines (excl. tests/generated/lockfiles), OR non-empty `high_fanin_files`, OR auth/payments/data-mutations/external-APIs/high-risk domains, OR any **silent-pass verification mechanism** (CI/CD gates, merge checks, build/deploy steps, lint/coverage gates, test harnesses/mocks able to go green while production is red — triggers regardless of line count; unit tests stay `testing`) |
| `previous-comments` | `previous-comments-reviewer` | **PR-only AND comment-gated:** requires PR metadata + `hasPriorComments: true` |
| `fullstack-seam` | `fullstack-seam-reviewer` | `cross_layer_seam: true` (>= 2 of `frontend`/`backend`/`data`) OR semantic SSR/RSC / Server Action (`'use client'`/`'use server'`) boundary |
| `domain-state-integrity` | `domain-state-integrity-reviewer` | Domain state machines, billing/payments/ledger/quota/inventory mutations, idempotency keys, distributed locks, queue/webhook consumers, reconciliation jobs, or cross-store dual-writes |

## Stack-Specific (2 personas) & Migration Local Asset

- `julik-frontend-races` (`julik-frontend-races-reviewer`): Stimulus/Turbo/React controllers, DOM events, timers, async UI flows, animations, frontend races.
- `swift-ios` (`swift-ios-reviewer`): Swift, SwiftUI, UIKit, `.entitlements`, `PrivacyInfo.xcprivacy`, `.xcdatamodeld`, `Package.swift`/`resolved`, storyboards/XIBs, semantic `.pbxproj` edits.
- `deployment-verification-agent` (local prompt asset): invoke ONLY when `data-migration` artifact gate applies AND change is risky (destructive DDL, backfills, `NOT NULL` without default, column rename/drop).
