# Defense-in-Depth

Apply only when a confirmed bug's root-cause pattern recurs in `>= 3` files, would be catastrophic in production, or guards a dangerous/irreversible/security-sensitive operation. Skip for one-off logic bugs.

## Structural Prevention First

After minimal-fix verification passes, check whether recurring sites can reuse an existing shared entry point, value constructor/type constraint, or targeted lint/test rule instead of stacking duplicate checks. Do not extract helpers or new abstractions by default. Implement preventive changes only when bounded to discovered, authorized locations, preserving public interfaces, and backed by current evidence; distinguish and verify them separately from the minimal fix in `Debug Summary`. Otherwise record follow-up recommendations under `Prevention`.

## Four Layers (Select Only Applicable Non-Duplicative Layers)

| Layer | Purpose | Apply When |
| --- | --- | --- |
| 1. Entry validation | Reject invalid input at API boundary | Caller passes bad data that should fail immediately |
| 2. Invariant / domain check | Enforce operation preconditions | State constraints beyond syntactic input checks |
| 3. Environment guard | Refuse dangerous ops in wrong context | Destructive op in tests/dev/prod mismatch |
| 4. Diagnostic breadcrumb | Capture forensic context before risky op | Layers 1–3 could be bypassed and future failures need evidence |

## Application Rules

1. Trace invalid data from origin to failure and place narrow, non-overlapping guards only at distinct failure classes.
2. Prove each guard independently: construct a test/input that bypasses Layer 1 and verifies Layer 2 still catches it.
3. Never add speculative guards without an observed failure mode; include Layer 4 breadcrumbs when upstream bypass remains plausible.
