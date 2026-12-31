# Workflow Details, Output Shape, And Boundaries Reference

Load when rendering the grouped setup summary, checking fact schemas, or verifying execution/refresh boundaries.

## Execution & Runtime Refresh

1. Resolve host from the invoked runtime surface (`MCP_SETUP_HOST`); in non-Git multi-repo parents, bare/`--check` diagnoses only (`--repo <child>` narrows to one child).
2. `setup.cjs` validates `setup-registry.v11`, runs authorized MCP/helper/provider checks (`agent-browser` diagnostic-only via sibling `spec-test-browser`; first `graphify extract . --code-only` failure reports `graphify-first-generation-failed`—never retry with `update`).
3. Report `baseline_ready` and `generated_runtime_manifest.status` separately (`baseline_ready=true` never masks stale runtime). Executing `spec-first init` requires separate runtime mutation authorization (use structured `cwd`/`argv` from setup output; never concatenate shell `cd ... && ...`; interactive omits `-y`, headless passes developer name + language; re-verify afterward).

## Grouped Output Shape & Fact Schemas

Group status under: `Execution result` (dependencies vs. runtime manifest), `MCP servers` (explicit `--only` scope), `Helper tools`, `Provider tools` (`readiness_scope`/`probe_status`/lifecycle bits), `Host configured dependencies`, `Install safety`, `Project local config` (`.spec-first` paths, neutral legacy fields), `Project setup facts`, `Verification profile`, `Next steps`. Keep skipped/optional/degraded/action-required rows visible.

- **`tool-facts.json` (`tool-facts.v2`):** `{ schema_version, tools, helper_tools, items, configured_dependencies, schema_capabilities: ["items","configured_dependencies","tool-existence","provider-readiness-generic"], source: { repo_status } }`.
- **`runtime-capabilities.json` (`runtime-capabilities.v1`):** `{ schema_version, direct_evidence: { bounded_source_reads, ripgrep, ast_grep, git_diff, tests_and_logs } }`.

## Boundaries

- **Does:** verify Node/npm/npx + helpers; configure pinned MCP servers to managed/user host targets; replace conflicting managed MCP entries ONLY under `--repair-host-config` (preserving unrelated entries, failing closed on high-priority/unsafe targets); write project setup facts and explicit `--project-config` bootstrap; perform bounded first-gen/repair (`graphify update` on `--refresh`, one `codegraph sync`, one `codegraph index -f`) and contained project hooks; report legacy signals without migrating.
- **Does not:** start watchers/daemons or install Graphify MCP; run first-gen from `--check`/`--plan`/`--verify-only`; treat provider/setup facts as semantic code evidence; write `docs/ai/project-rules.md`; silently migrate legacy config; hand-edit generated runtime mirrors; or block ordinary workflows when direct source evidence suffices.
