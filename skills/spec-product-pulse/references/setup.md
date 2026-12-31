# First-Run Setup

Read on first run or `setup`/`reconfigure`/`edit config`.

1. **Seed (`references/strategy-source.md`):** Resolve product name and metrics from current repo docs (`STRATEGY.md` -> `VISION.md` -> `PRODUCT.md`) and show candidates for correction.
2. **Interview (`references/interview.md`):** Collect in order (1–8): Product name, Primary engagement event, Value-realization event, Completions/conversions (`0-3`), Quality scoring opt-in (AI only, with context disclosure), Data sources (MCP nudge + strict read-only DB gate), System performance (`top 5 errors` + `p50/p95/p99`), and Default lookback window (`1h|24h|7d|30d`), enforcing the SMART bar without inventing values.
3. **Save config:** Resolve `<repo-root>/.spec-first/config.local.yaml`, offer `.gitignore` entry if unignored, merge flat `pulse_*` keys preserving all non-pulse keys (`work_delegate_*`, `plan_*`, etc.), show config for one edit pass, and run section 9's **scheduling recommendation** (hand off to harness scheduling primitive or explain cron/CI options — never auto-schedule) before entering Phase 2.
