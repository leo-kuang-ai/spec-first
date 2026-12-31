# Goal Handoff

Load on demand **only** when the user selects **Run as a goal** for an `artifact_readiness: implementation-ready`, `execution: code` Durable plan (`spec-work` does not also run).

## Thin Objective Construction

Generate at handoff time (never embed in the plan doc). **Deletion test:** remove any specific command, file path, U-ID dependency, stop condition, or DoD item — the objective must stay identical across plans except `<plan-path>`. Carry the current user's explicit authorization ceiling onto the goal target without inferring extra delivery permission.

> Implement `<plan-path>` to its Definition of Done; the plan serves as authority — scan headings, do not read the entire document; read the Goal Capsule first, then work through units in dependency order, reading each unit along with its cited R/F/AE/KTD and any Product Contract Key Decision whose exact `Governs R...` links name that unit's cited R-IDs; run the plan's Verification Contract gates and satisfy each unit's test scenarios; track progress externally, outside the plan file; submit, push, or create a PR/merge only when the user has explicit authorization for the corresponding action and scope; the release strategy in the plan is a recommendation, not authorization; surface a genuine blocker (something that alters scope or contradicts the plan) rather than guessing, using judgment on details left open in the plan.

## Observed Interface & Lifecycle Rules

Select only an actually observed interface (never infer from host name):
- **Goal tools available:** Check schemas separately for creation, inspection, and completion. Invoke creation (`create_goal`) only when explicitly requested and no unfinished goal exists; reuse an active goal only after confirming it belongs to this full task/top-level owner (never touch unrelated goals). After implementation, review, residual, and verification gates pass, close Markdown plan `active -> completed` before terminal goal completion (`update_goal`). Report missing lifecycle capabilities and respect paused/blocked states.
- **Documented user command only:** Present the objective + exact documented command and state execution has not started (never assume `/goal` exists or force a menu return).
