# Technical Design for Team Review

Write a review draft in the user's language helping engineers, testers, and release owners decide whether to adopt the design. When reorganizing an existing plan, cite its authoritative path/version and flag source omissions as gaps rather than inventing author decisions; for new designs, start from requirements + current code and flag unknowns.

| Section (use descriptive headings; combine/omit when small) | Reader Questions Answered |
| --- | --- |
| Background, goals & scope | Who has the problem? Recommendation, what changes vs stays unchanged (link PRD instead of repeating). |
| Current behavior & problem | Entry-to-fault trace with code/contract refs; distinguish confirmed limitation vs unfound capability. |
| Proposed design & alternatives | End-to-end request walk, strongest feasible alternative (including no-op), acceptable-cost constraint, diagram if clarifying. |
| Detailed design | Entry points, rules, state ownership, interfaces, errors by flow/module (walk cross-client scenarios consistently). |
| Impact & compatibility | Who changes vs stays unchanged; mixed-version client/data/caller coexistence. |
| Tests & acceptance | Exact test catching each promise violation (e.g., disabled preference vs failed preference read triggered separately); distinguish existing, proposed, and verified results. |
| Implementation & rollout | Ordering, dependencies, integration tests, risky-release signals/stop conditions (flag irreversible writes/notifications instead of promising rollback). |

**Delivery boundary:** Deliver one review draft in chat unless a file is requested (save Markdown at requested path or `docs/reviews/*-design-review.md` with `type: design-review`, `status: draft`). Never overwrite a source plan, alter upstream product decisions, claim `spec-unified-plan/v1` / implementation readiness, or silently substitute formats. Author self-review != independent acceptance. Stop after delivery — do not transition status or execute.
