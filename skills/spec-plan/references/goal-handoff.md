# Goal Handoff

Load this reference on demand only when the user explicitly selects **Run as a goal** for an `artifact_readiness: implementation-ready`, `execution: code` Durable plan. `spec-work` does **not** also run.

## Thin Objective Construction

Build a **thin** implementation objective from the plan at handoff time (never write it into the plan document). Refer to the plan's sections rather than copying resolved decisions, exact verification commands, or requirements into the prompt.

**Deletion test:** if your draft mentions a specific command, file path, U-ID dependency relationship, stop condition, or DoD item, remove it — the objective must remain identical across plans except for the substituted `<plan-path>`.

**Authorization ceiling:** carry the current user's explicit authorization ceiling onto the goal target. Pass any explicitly authorized delivery action and scope along with the target; never infer or supplement authorization from the plan, repository conventions, or silence.

**Objective template:**

> Implement `<plan-path>` to its Definition of Done; the plan serves as authority — scan headings, do not read the entire document; read the Goal Capsule first, then work through units in dependency order, reading each unit along with its cited R/F/AE/KTD and any Product Contract Key Decision whose exact `Governs R...` links name that unit's cited R-IDs; run the plan's Verification Contract gates and satisfy each unit's test scenarios; track progress externally, outside the plan file; submit, push, or create a PR/merge only when the user has explicit authorization for the corresponding action and scope; the release strategy in the plan is a recommendation, not authorization; surface a genuine blocker (something that alters scope or contradicts the plan) rather than guessing, using judgment on details left open in the plan.

## Interface Selection & Lifecycle Rules

Select only an actually observed interface (host names never establish capability):

- **Goal tools available:** Inspect current tool schemas for exact invocation and state rules. Creation capability does not prove inspection or completion capability. Invoke a creation tool (e.g., `create_goal`) only when the user explicitly requests a goal and no unfinished goal exists. Reuse an existing active goal only after verifying it belongs to the current full task and this top-level owner is responsible for it; never update an unrelated goal. If no goal exists and none was requested, deliver normally without goal calls. After full implementation, review, residual-risk, and required verification gates pass, perform the Markdown source-plan `active → completed` closeout before terminal goal completion via the available completion interface (e.g., `update_goal`). Report missing inspection/completion capabilities instead of assuming success, and respect paused/blocked state rules without fabricating resumes or transitions.
- **Only a documented user command is available:** Present the objective together with that exact documented command and explain which operation the user must run. Do not assume a literal `/goal` command exists or can be issued by the agent. Deliver this handoff without claiming that the goal started or completed, and without requiring a return to the menu.

Render the goal handoff only for `implementation-ready`, `execution: code` plans with an observed tool or documented user command; otherwise retain the normal execution-owner handoff.
