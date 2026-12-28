---
name: autoresearch:plan
description: "Convert a goal into validated Scope, Metric, Direction, Verify config"
argument-hint: "[Goal: <text>] [--chain <targets>]"
---

# Autoresearch Plan Protocol

**Args (`$ARGUMENTS`):** `Goal:` (or positional goal text), `--chain <targets>`, `--<subcommand>`.

If `Goal` is missing, prompt once via `request_user_input` for goal and goal type.

## 7-Phase Conversion

1. **Analyze Goal:** Classify metric-driven vs subjective, natural file scope, and fitting subcommand.
2. **Derive Scope:** Inspect repo structure and propose globs (confirm if ambiguous).
3. **Derive Metric + Direction:** Pick measurable target (`higher_is_better` / `lower_is_better`), or suggest proxy metrics / `autoresearch reason` if non-measurable.
4. **Derive Verify Command:** Craft shell metric command, safety-screen (`rm -rf`, fork bombs, `curl|sh`, creds), and dry-run to confirm numeric stdout.
5. **Derive Guard:** Suggest matching test/typecheck/build command if helpful.
6. **Suggest Iterations:** Default `10–15` (simple), `20–25` (moderate), `30+` (complex), noting `unlimited`.
7. **Present Config & Handoff:** Print ready `autoresearch` block (`Goal`/`Scope`/`Metric`/`Direction`/`Verify`/`Guard`/`Iterations`), ask whether to execute or adjust, and if `--chain` is set write `handoff.json` (`source: "plan"`, `status: COMPLETE`) before invoking next target.
