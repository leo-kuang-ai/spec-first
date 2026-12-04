# Workflow Details, Output Shape, And Boundaries Reference

Load this reference from `skills/spec-runtime-setup/SKILL.md` when rendering the full grouped setup summary, checking `tool-facts.json` / `runtime-capabilities.json` schema shapes, or verifying detailed setup do/do-not boundaries and runtime manifest refresh procedures.

## Detailed Execution Steps

1. Identify the current host from the generated host-specific runtime surface invoking `spec-runtime-setup`.
2. In a non-Git multi-repo parent directory, bare/check only diagnoses and lists candidate child repos; full-repo batch execution occurs only with explicit installation or graph mode. `--repo <child>` narrows to a single repo; all writes stay inside that child target.
3. Run `setup.cjs` to load `setup-registry.v11`, validate the schema, and expand the effective host/platform registry.
4. Diagnose or install required package-backed MCP tools based on the selected mode; host config writes go only through registry targets and record structured execution facts.
5. Verify baseline helpers and required providers:
   - `agent-browser` is diagnostic/manual-command-only: use sibling `spec-test-browser` wrapper and report degraded exact-origin execution without reinstalling or blocking baseline completion.
   - Follow the readiness matrix for ffmpeg, CodeGraph, and Graphify; `--installation-only` does not build or query graphs.
   - If the pinned Python provider's first `graphify extract . --code-only` fails, report `graphify-first-generation-failed`; do not retry with `update` (reserve `update` for explicit `--refresh` of an existing graph).
   - If the launcher is not on the user's original `PATH`, report the manual action without editing shell profiles. Report hook limitations separately from core query evidence.
6. Run project-local config bootstrap where authorized: bare setup reports example/local/gitignore/legacy status (`defaults-active` when local override is absent); explicit `--project-config` refreshes the example, creates local override, and ensures ignore coverage without auto-deleting or migrating legacy config.
7. Write readiness ledger, reconcile host pointer facts, and project setup facts only when the selected mode authorizes fact writes:
   - Read `generated_runtime_manifest.status` and `baseline_ready` separately; `baseline_ready=true` cannot mask a stale generated runtime.
   - When `stale` or `missing`, report only the structured runtime init next action returned by setup; executing `init` requires separate runtime mutation authorization, and verify itself does not refresh runtime.
   - After authorization, execute according to topology: for the current repo/folder/parent use the action's built-in projection `cwd`; for a single child or all-repos use the `argv` returned by workspace verify; interactive actions omit `-y`, headless actions explicitly pass developer name and language; never concatenate `cwd`/path into a compound shell command; re-verify afterward. If still stale right after `spec-first update`, treat as degraded refresh evidence and display the fallback action rather than reporting ready.
8. Report status clearly enough to act: ready rows need no action; action-required rows name the missing dependency/config/target step; generated runtime manifest rows name the init refresh command when stale or missing.

## Grouped Output Shape

The final setup output should contain:

- `Execution result`: separate `Required MCP/helper dependencies` and `Generated runtime manifest` rows; report `baseline_ready` as dependency readiness and `generated_runtime_manifest.status` as generated runtime freshness.
- `MCP servers`: required baseline MCP tool dependency/host/project readiness, CodeGraph host config readiness, and next action; `--only` subset must explicitly specify scope.
- `Helper tools`: helper install and readiness status.
- `Provider tools`: provider readiness status, derived `readiness_scope` / `probe_status`, and lifecycle display bits when present. Summaries must distinguish install/index readiness from server/query verification.
- `Host configured dependencies`: configured MCP/hooks/allowlist/setup/verification command facts.
- `Install safety`: helper install source, risk, review, and mirror provenance.
- `Project local config`: example config, local override, gitignore safety rule, legacy markdown config signal, and retired legacy local config status. Human labels and machine fields should be de-branded; active setup facts must use `.spec-first` local config paths and neutral legacy field names.
- `Project setup facts`: status for `tool-facts.json` and `runtime-capabilities.json`.
- `Verification profile`: current verification profile visibility placeholder; full profile execution is v1.13 scope.
- `Next steps`: process projects requiring operations; for retrying at the repository level, specify the target child repository; after environment readiness, return to the user's original task.

### Setup-Owned Fact Schemas

`tool-facts.json` records setup-owned tool and helper readiness:

```json
{
  "schema_version": "tool-facts.v2",
  "tools": {},
  "helper_tools": {},
  "items": [],
  "configured_dependencies": [],
  "schema_capabilities": [
    "items",
    "configured_dependencies",
    "tool-existence",
    "provider-readiness-generic"
  ],
  "source": {
    "repo_status": "git-repo"
  }
}
```

`runtime-capabilities.json` records direct evidence posture instead of provider capabilities:

```json
{
  "schema_version": "runtime-capabilities.v1",
  "direct_evidence": {
    "bounded_source_reads": true,
    "ripgrep": true,
    "ast_grep": true,
    "git_diff": true,
    "tests_and_logs": true
  }
}
```

## Detailed Setup Boundaries

### Setup Does
- Verify Node/npm/npx and required helper dependencies.
- Configure warm package-backed MCP servers according to `setup-registry.json`.
- Write host MCP config through managed/user host targets (Kiro `.kiro/settings/mcp.json` / `~/.kiro/settings/mcp.json`, Qoder `.qoder/settings.local.json` / `~/.qoder/settings.json`, Cursor `.cursor/mcp.json` / `~/.cursor/mcp.json`, OpenCode `opencode.json`, Pi `.pi/mcp.json`).
- Replace conflicting managed MCP entries only through authorized `--repair-host-config`; retain unrelated host config and keep blocking high-priority or insecure targets.
- Write project-local setup facts and perform explicit project-local config bootstrap (`config.local.example.yaml`, `config.local.yaml`, `.gitignore`).
- Report legacy project markdown signals and retired legacy local config status without migrating either.
- Perform provider-native first generation or bounded setup repair (`graphify update` on `--refresh`, one `codegraph sync`, one `codegraph index -f`), and project-local auto-refresh hook setup only when the Git effective hooks root is contained by the project.
- Classify parent workspace target ambiguity and foreign residual indicators as advisory facts.

### Setup Does Not
- Start watchers or long-running daemons, or install the optional Graphify MCP server.
- Run provider first generation from `--check`, `--plan`, `--verify-only`, or invalid explicit workspace override paths.
- Treat provider indexes, query probes, or setup facts as semantic code evidence.
- Synthesize project rules or write to `docs/ai/project-rules.md`, or treat `.spec-first/config.local.yaml` as team-shared workflow policy.
- Silently copy or translate legacy project config into `.spec-first/config.local.yaml`.
- Decide issue/PR category, state, scope, accept/reject status, or implementation truth.
- Hand-edit generated runtime mirrors as source, or block ordinary plan/work/review/debug when direct source evidence is sufficient.
