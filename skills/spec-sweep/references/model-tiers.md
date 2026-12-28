# Model Tiers

For authorized native dispatch, retry a pre-launch argument rejection once (preserving scope/data authority/capabilities). Queue capacity-limited work; repeated zero capacity or launch failures fall back inline (collect already-launched outcomes before retrying; never duplicate source reads/writes).

Never hardcode model names:
- **Extraction tier (source-persona fetch):** cheapest capable when `worker_model_override: supported` (escalate on large/obscure sources).
- **Generation tier (media analyzer):** balanced mid-tier when `worker_model_override: supported` (inherit if unsupported/unknown).
- **Ceiling tier (decision round & plan reconciliation):** orchestrator model in main conversation (never dispatched).

When override/dispatch is unavailable, inherit orchestrator model or run inline keeping the same budgets and scratch artifact paths.
