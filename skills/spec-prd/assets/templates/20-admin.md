# Admin / Middle-Backend Surface Template

Supplement `00-generic.md` for Admin/back-office roles, data scope, workflows, batch actions, exports, and audit trails (machine contract in `references/prd-output-template.md`; ask only the current user; add `../overlays/securities.md` only on explicit signals).

## Admin Profile, Visibility, And Permissions

- **Profile:** Roles (`Ops/Support/Review/Finance/Admin`), data scope (`Global/Org/Tenant/Team/Self/Custom`), entry (`Menu/Workbench/List/Detail/Approval Queue`), task type (`Query/Config/Audit/Batch/Export/Report`), sensitive data, approval model (`Single/Maker-Checker/Multi-level/None`).
- **Visibility vs permission:** Explicitly distinguish menu hidden, unauthorized page entry, disabled button, and filtered data, plus user feedback for each. Define capabilities and data scopes only (no permission codes or auth implementation).

| Role | View | Create | Edit | Approve | Delete | Export | Batch | Sensitive fields |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Lists, Forms, Workflows, Batch, And Export

- **Lists & search:** Default sort/pagination, search match rules, filter combinations, empty/unauth/error states, column visibility/masking, refresh/freshness, cross-page selection.
- **Details & forms:** Display conditions, requiredness, product validation, edit permissions, error copy, draft/cancel/leave-unsaved, duplicate submit, concurrent edit, stale data.
- **Workflow & review:** State -> executable role -> action -> next state -> reject/withdraw -> visible reason. For Maker-Checker: self-review prohibition, reviewer visibility, resubmit after reject, duplicate review, timeout.
- **Batch ops:** Selection scope, max limit, secondary confirmation, all-success / all-fail / partial-success / retry / export-results / insufficient-permission / leave-while-running outcomes.
- **Exports & reports (no library/storage HOW):** Exportable roles, fields, masking, filter inheritance, volume limits, latency, link expiry, failure notice, export audit.

## Audit Logs, Ops SOP, And Supplemental Acceptance

- **Audit log:** `Action | Operator | Object | Before/After | Reason | Time | Queryable roles`.
- **Ops/support:** Trigger conditions, visible evidence, and terminal state for SOPs, scripts, manual compensation, and escalation.
- **Acceptance:** Consistent menu/page/button/field/data-scope permissions; list/filter/sort/empty/unauth; workflow forward/reject/withdraw/dup/concurrency/timeout; batch partial-success/retry; export masking/expiry/failure/audit.
- Promote only role/data-scope/state/approval/export/audit/acceptance gaps to canonical `Outstanding Questions` (permission codes/UI/API HOW -> `spec-plan`).
