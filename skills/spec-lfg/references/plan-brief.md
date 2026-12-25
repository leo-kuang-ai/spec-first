# Plan Input And Readiness (Step 1)

When the invoking conversation carries settled product/planning decisions relevant to this task, pass a separate transient brief alongside unchanged `forwarded_arguments`: direction, provenance (`user-directed` | `user-approved`), rejected alternative, one-line reason, open areas, and instruction to report contradictory evidence (demote entries without an examined alternative; omit brief if none qualify; reuse verbatim on retry; model/harness routing is not a product decision).

Invoke `spec-plan` with exact `forwarded_arguments` (enriches an explicit requirements-only unified plan path in place).

- **Terminal stops:** `status: blocked` (including `settled-decision-invalidated`—preserve evidence, never retry), failed, malformed, or non-software.
- **Path gate:** check ONLY the path `spec-plan` reported writing this run (never substitute a pre-existing `docs/plans/` file). If no blocker/error and no reported path, retry once with identical `forwarded_arguments`; a second missing path stops as blocked.
- **Metadata gate:** for `artifact_contract: spec-unified-plan/v1`, require `artifact_readiness: implementation-ready` AND `execution: code` (stop on `requirements-only`, unrecognized readiness, `knowledge-work`, approach/universal plans, or progress-like values). LFG never launches `/goal` directly (`spec-work` owns implementation engine choice).
