# Backend / Mid-Platform Service Surface Template

Compose with `00-generic.md` (machine contract in `references/prd-output-template.md`). Define observable product states, business contracts, consistency, compatibility, failures, and ops readiness only — never API fields, DB schemas, middleware, or service splits. Direct human questions to the current user only; load industry overlays only on explicit signal.

## Service Profile & State Semantics

- **Profile:** Business capability, primary actors/consumers (`User/Admin/Internal/External`), core business objects, invocation timing (`Sync/Async/Batch/Event`), compatibility scope (`Old clients/callers/data/third parties`), funds/privacy/irreversible data.
- **State semantics:** Define product meaning, entry conditions, allowed actions, terminal states, reversibility, cancel/expire/fail/duplicate-event/unknown-state outcomes (not internal state-machine implementation).

| Status | Meaning | Entry condition | Allowed actions | Visible outcome |
| --- | --- | --- | --- | --- |

## Atomicity, Contracts, Errors, And Batch/Config

- **Atomicity & idempotency:** Outcomes that must succeed together, partial-success/failure states, retry expectations; repeated requests, concurrent updates, or duplicate async messages must never double-apply business effects and must expose final state.
- **Producer/consumer contracts (product meaning only, no wire protocol/types):** `Producer | Consumer | Event/Request | Success | Failure | Timeliness | Compatibility`.
- **Errors & degradation:** Consumer response, user-visible result, retryability, degraded behavior, and manual handling for downstream-down, timeout, duplicate, state conflict, and partial success.
- **Batch / reconciliation / compensation:** Window, data scope, completion criteria, rerun safety, failure list, manual intervention, post-compensation visible status.
- **Config & legacy data:** Config meaning, default, scope, effective timing, invalid/unset fallback (no config-center implementation); migration, unmigrated behavior, and rollback impact for existing data/callers.

## Security, Continuity, And Supplemental Acceptance

- **Security/data & continuity:** Authorization, sensitive data, export, audit, retention, deletion; key operating windows, acceptable latency, degraded UX, alert actions, rollback/backfill impact, manual fallback.
- **Acceptance:** Legal/illegal transitions, duplicate/concurrent events, downstream failure/timeout/partial-success/retry, old callers/data/rollback, batch rerun/compensation, product idempotency.
- Promote only state/error/compatibility/source-of-truth/default/consumer-contract gaps to canonical `Outstanding Questions` (caching/DB/MQ/code splits -> `spec-plan`).
