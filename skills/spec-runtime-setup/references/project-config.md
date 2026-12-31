# Project-Local Config Bootstrap

Read before any project-local config mutation (`--project-config`).

## Surfaces & Authorization

- **Setup-owned facts:** `.spec-first/config/tool-facts.json`, `runtime-capabilities.json`, `.spec-first/workspace/scenario-fingerprint-setup.json`.
- **Local config bootstrap:** `.spec-first/config.local.example.yaml`, `.spec-first/config.local.yaml`, `.gitignore` rule for `.spec-first/*.local.yaml` (missing local override = `defaults-active`).
- `--check`, `--plan`, and `--verify-only` never bootstrap project config. Bare setup reports status. `--project-config` refreshes the example, creates local config only when selected, and ensures `.gitignore`. `spec-first init` writes only `spec_first_packs` in repo-local targets; its `--all-repos` parent stays advisory-only. It never deletes or migrates legacy config, installs providers, or edits host config. Keep writes under the resolved Git root or exact non-Git folder.

## Active Consumers & Verification

Active keys include `spec_first_packs`, `verification_profile_path`, `feedback_sources`/`sweep_*`, `pulse_*`, `spec_promote_spiral_optout`, `plan_skip_scoping_confirm`, `plan_output`, `brainstorm_output`, and `ideate_output`. `spec-first init` writes `spec_first_packs` and uses it when no pack flag is supplied. Verify with `setup.cjs --check` (or `--verify-only` only when fact refresh is also authorized), reporting example freshness, override state, `.gitignore` coverage, and legacy signals separately.
