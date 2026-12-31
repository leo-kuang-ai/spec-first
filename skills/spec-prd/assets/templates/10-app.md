# App / Client Surface Template

Compose with `00-generic.md` (machine contract in `references/prd-output-template.md`). Direct human questions to the current user only; load `../overlays/securities.md` only on explicit securities/trading signals.

## App Profile & Navigation

- **Profile:** Platform (`iOS/Android/KMP/Desktop`), target users, min OS/version, login/permission prerequisites, entry (`Tab/Home/List/Detail/Deeplink/Push`), rollout (`Full/Gray/Flag/Version-gated`), design evidence (`Figma/Screenshot/None` + `read|unread|degraded`).
- **Entry & return:** Clarify first entry, re-entry, deeplink/push, post-login recovery, tab state, back stack, popups, external links, and interruption recovery (never "keep existing interaction").

| Scenario | Current behavior | Target behavior | Return / Close result | Evidence |
| --- | --- | --- | --- | --- |

## States, High-Risk Actions, And Network Lifecycle

- **Component/page states:** Cover default, loading, empty, error, unauthorized, success, button visibility/disable reasons, double-tap prevention, cancellation, and refresh timing.
- **High-risk actions** (payment, privacy consent, irreversible/sensitive ops): define input constraints, confirmation steps, cancel result, resubmit handling, and user-visible receipt/audit.
- **Network & OS lifecycle:** Define behavior, user copy, recovery, and data consistency for timeout, offline/online, background/resume, OS process kill/reclaim, and partial success.

| Scenario / Operation | Behavior / Constraints | User feedback / Confirm-Cancel | Recovery / Consistency |
| --- | --- | --- | --- |

## Permissions, A11y/i18n, Analytics, And Rollout

- **Permissions & privacy:** Trigger timing, denial path, re-grant entry, and minimization for camera/photos/location/push/biometrics/clipboard/files; PII display, masking, export, deletion, logging.
- **A11y / i18n / display:** Dynamic font, screen reader, contrast, tap target, multilingual/plural/date/currency, small/foldable/landscape/dark mode.
- **Product analytics (no SDK/code):** Event/metric, trigger, required product attributes, acceptance purpose.
- **Compatibility & rollback:** Min version, old clients/data, remote config, server/client order, rollback UX ("technically rollbackable" != zero user impact).

## App Supplemental Acceptance & Open Candidates

- Verify first/re-entry, back-stack/interrupt recovery, loading/empty/error/unauth/poor-network states, double-tap/resubmit/cancel/partial-success, min-version/gray-release boundaries, and recorded design evidence coverage.
- Promote only gaps altering App WHAT, acceptance, scope, permissions, fallback, or analytics/release to canonical `Outstanding Questions` (UI component/architecture HOW belongs in `spec-plan`).
