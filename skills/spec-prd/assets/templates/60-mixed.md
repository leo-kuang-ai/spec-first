# Mixed / Cross-Surface Template

Compose with `00-generic.md` (machine contract in `references/prd-output-template.md`). Load **only** for real cross-surface, producer/consumer, or source-of-truth changes. Direct human questions to the current user only; load industry overlays independently on explicit signal.

## Cross-Surface Profile & Source-Of-Truth

- **Profile:** Involved surfaces (`App/H5-PC/Admin/Backend/CLI/Third-party`), business outcomes, current vs target source-of-truth, producer, consumers, sync timeliness (product semantics).
- **Source-Of-Truth Resolution:** `Item | Current source | Target source | Non-authoritative mirrors | Conflict rule | Evidence`.
- **Producer / Consumer Map:** `Producer | Artifact/State/Config | Consumers | Expected freshness | Change effect | Failure visibility`.

## Consistency, Async Degradation, And Rollout

- **Cross-surface consistency matrix:** `Capability/State | App | H5-PC | Admin | Backend/CLI | Allowed differences & priority | Source` (explicitly justify every allowed difference and update order).
- **Async sync & degradation:** Define producer/consumer status, user-visible result, recovery/compensation, and eventual-consistency condition for delay, loss/failure, duplicate, out-of-order, and partial surface unavailability.
- **Rollout / backout (product semantics, not task sequence):** Surface release order, compatibility window, feature flags, legacy-version behavior, allowed temporary inconsistency, post-rollback source-of-truth.

## End-To-End Acceptance & Open Candidates

- Verify each consumer's observable outcome after producer updates; delay/duplicate/failure/partial-success/recovery; legacy client/caller/data compatibility; source-of-truth conflicts and negative acceptance; zero double-write, bad overwrite, or unexplainable state after rollback.
- Promote only source-of-truth, surface coverage, allowed-difference, sync-latency, fallback, or E2E acceptance gaps to canonical `Outstanding Questions` (protocols/MQ/DB/deployment HOW -> `spec-plan`).
