# High-Risk Plan Lens

Load when request, Product Contract, or current source indicates high-impact production behavior (semantic readiness lens; scripts check deterministic facts only; low-risk work stays lightweight).

## Trigger Matrix (Explicit Plan-Time Decisions Required)

| Trigger | Required Plan-Time Decisions |
| --- | --- |
| Money, ledger, billing, refund, settlement, irreversible write | invariant, idempotency boundary, audit trail, failure handling, compensation/rollback |
| Auth, authz, permissions, audit, sensitive data | actor, permission rule, enforcement point, denial behavior, audit/privacy boundary |
| Privacy/PII flow (logs, analytics, clients, exports, caches, telemetry, 3rd parties) | data categories, transfer path, minimization/masking, retention, owner-visible verification |
| High QPS, large data, long-running work, bulk export | expected scale, limiting strategy, latency/throughput posture, resource bound, observable signal |
| Cross-service RPC, webhook, queue, MQ, retry | contract, idempotency/dedupe, retry policy, ordering assumption, final failure/manual recovery |
| Scheduled/recurring background job | idempotency, overlap protection, schedule/catch-up, monitoring/alerting, final failure/manual recovery |
| State machine, cancellation, compensation, partial completion, dead state | allowed transitions, terminal states, compensation, stuck/dead-state recovery |
| DDL, migration, backfill, reindex, cache consistency, irreversible data change | sequence, compatibility window, backup/rollback, backfill posture, verification query/check |
| Data/ML schema or derived-data consistency | source of truth, schema evolution, recompute/backfill, online/offline consistency, compatibility window, verification metric |
| Rollout, feature flag, external integration, customer-visible ops risk | rollout gate, success/failure signal, owner, rollback trigger, support/runbook impact |
| CI, build, deploy, or release control affecting production | production build context, stand-in fidelity/gaps, artifact/config parity, failure signal, production proof |

**Landing:** Place concrete decisions in Product/Planning Contract, Units, System-Wide Impact, Risks, Verification Contract, DoD, or Open Questions/Deferred (vague `"handle errors"` / `"add monitoring"` never closes the lens). Keep `artifact_readiness` below `implementation-ready` while any launch-blocking risk question remains open.

## Production Readiness & Risk-Driven Assurance Tracking

- **On-call & telemetry:** Define failure to detect, responder, decision, and recovery before choosing signals. Each signal names purpose, owner, correlation propagation, cardinality/privacy bound, and proof (emission + query/dashboard/alert path).
- **Stand-ins, flags & staged rollout:** State how CI/staging matches production and require separate production proof for fidelity gaps. Feature flags name safe default, owner, cohort, success/failure signals, rollback trigger, and removal condition. Staged rollouts name entry/exit criteria, observation window, owner, support impact, rollback action, and actionable runbook alerts.
- **Trust chain (semantic exit gate; avoid rigid ritual on low-risk work):**
  - Record **Product Contract confirmation** (`confirmed` | `unconfirmed` | `inherited` + basis; declare correlation limitation if same agent authored everything without owner sign-off).
  - Name the **largest unproven risk** and map load-bearing acceptance/failure modes to proof intents (`required` | `optional` | `not applicable` | `deferred` with owner/unblock/limitation).
  - Separate evidence authority (`transcribed` vs `provider-confirmed`) from `source-bound` (final revision/fingerprint) — neither implies the other.
  - Perform **required-proof reconciliation** at closeout: every `required` intent maps to an actual result, explicit not-applicable reason, deferral, or unbound limitation (omitted required intent blocks `complete`/`verified` even if other checks are green).

## Review Checks & Specialist Reuse

Verify: high-risk KTDs state tradeoffs and why rejected alternatives lost; cross-layer failures specify cleanup/retry/compensation/idempotency; privacy traces beyond DB into logs/analytics/clients/exports/caches/3rd parties; verification matches claim (unit tests != migration/rollout proof). Reuse smallest applicable specialist during authorized deepening: `architecture-strategist`, `security-sentinel`, `data-integrity-guardian`, `performance-oracle`, `deployment-verification-agent`, `agent-native-planning-strategist`.
