# Project-Local Config Bootstrap

Read before any project-local config mutation (`--project-config`).

## Surfaces & Authorization

- **Setup-owned facts:** `.spec-first/config/tool-facts.json`, `runtime-capabilities.json`, `.spec-first/workspace/scenario-fingerprint-setup.json`.
- **Local config bootstrap:** `.spec-first/config.local.example.yaml`, `.spec-first/config.local.yaml`, `.gitignore` rule for `.spec-first/*.local.yaml` (missing local override = `defaults-active`).
- `--check`, `--plan`, and `--verify-only` never bootstrap project config; bare setup reports status only. `--project-config` refreshes the example, creates `.spec-first/config.local.yaml` only when explicitly selected (never overwriting existing without authorization), and ensures `.gitignore` coverage. Never auto-delete or migrate legacy project config/markdown; never install providers or edit host config from project-config actions. Keep writes under the resolved Git root or exact non-Git folder.

## Active Consumers & Verification

Active keys: `verification_profile_path`, `feedback_sources`/`sweep_*`, `pulse_*`, `spec_promote_spiral_optout`, `plan_skip_scoping_confirm`, and document-format preferences `plan_output` (`md`), `brainstorm_output` (`md`), `ideate_output` (`html`) (each consumer owns pipeline overrides). Verify with `setup.cjs --check` (or `--verify-only` only when fact refresh is also authorized) and report example freshness, override state (`created`/`present`/`defaults-active`), `.gitignore` coverage, and legacy signals separately.
