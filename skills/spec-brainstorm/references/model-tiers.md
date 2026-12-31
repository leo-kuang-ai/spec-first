# Model Tiers

For an authorized dispatch, retry a pre-launch argument rejection at most once (changing only rejected args while preserving scope/capabilities). Queue capacity-limited work until a slot frees; on repeated zero capacity or other launch failures, use the inline fallback below. Always collect an already-launched agent's outcome before retrying (never duplicate a possibly running job).

Never hardcode host or model names; tier by task shape when dispatching the Phase 1.1 grounding scout, Phase 2.6 claim verifier, or opt-in Slack researcher:

- **Extraction tier (grounding scout):** cheapest capable tier when `worker_model_override: supported`; escalate to generation tier on large repos or obscure stacks.
- **Generation tier (claim verifier):** balanced mid-tier when `worker_model_override: supported`; omit and inherit when unsupported/unknown.
- **Ceiling tier (dialogue, approaches, synthesis, unified plan):** runs in the main conversation on the orchestrator model (never dispatched).

**Degradation rule:** when `worker_model_override` is unsupported/unknown, inherit the orchestrator model and preserve read budgets/output caps. When `worker_dispatch_capability` is missing/unknown, run the Phase 1.1 topic scan inline (still writing `{scratch-dir}/grounding.md` for downstream consumers) and verify Phase 2.6 claims inline before Phase 3 with the same budgets.
