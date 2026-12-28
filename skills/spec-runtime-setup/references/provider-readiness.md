# Provider Readiness Fields (`provider-readiness.v2`)

Canonical repo contract: `docs/contracts/provider-readiness.md` (schema: `provider-readiness.schema.json`).

- **Lifecycle display bits & metadata:** `installed`, `configured`, `indexed`, `server_reachable`, `query_verified`, plus `native_interfaces`, `first_generation`, `steady_state`, `usage_note` explain boundaries/next actions; **`readiness_status` alone drives decision health**.
- **Graphify `first_generation.scope_provenance`:** separates requested vs. receipt-verified scope bound to `graph.json` — missing/mismatch/invalid receipt → `unknown` first-gen; missing legacy receipt → core `unknown` (advisory-only); mismatched/invalid receipt → `readiness_status=degraded`.
- **`steady_state`:** optional project-local hook facts (`hook_installed`, `hook_verified`, `hook_status=blocked`, `refresh_mode=manual-only`).
- **Display derivation:** human table derives `probe_status` from lifecycle flags; machine field `readiness_scope=installation|artifact` records validated scope (legacy facts without it stay artifact-compatible without inferring installation readiness).
