# Supported MCP Tools & Provider Integrity Evidence

Machine source of truth: `skills/spec-runtime-setup/setup-registry.json`, schema version `setup-registry.v11`.

## Required Baseline Tools & Host Targets

| Tool | Category | Command / Requirement |
| --- | --- | --- |
| Sequential Thinking | `mcp` (required) | `npx -y @modelcontextprotocol/server-sequential-thinking@2.2.1` (Node >= 24) |
| Context7 | `mcp` (required) | `npx -y @upstash/context7-mcp@4.9.13` (Node >= 20.18.1) |
| CodeGraph | `mcp` (standard) | `codegraph serve --mcp` |
| Graphify | `provider-cli` (standard) | `graphify` (project skill/hook) |

- **Host MCP targets:** Claude (managed/user JSON `mcpServers`), Codex (bounded TOML `mcp_servers`), Kiro (`.kiro/settings/mcp.json` / `--user-scope` `~/.kiro/settings/mcp.json`), Qoder (`.qoder/settings.local.json` / `~/.qoder/settings.json`), Cursor (`.cursor/mcp.json` / `~/.cursor/mcp.json`), OpenCode (`opencode.json` `mcp`; JSONC sibling blocks), ZCode (`.zcode/config.json` `mcp.servers`; no user scope), Pi (`.pi/mcp.json` / `~/.pi/agent/mcp.json`; needs `pi-mcp-extension`), DeepSeek Harness (no confirmed target; DSH MCP writes are disabled). Secret-like values must remain env references.
- **Helpers (`helper_tools`):** demand-driven (`ffmpeg` only when selected/video; `ast-grep` advisory; `agent-browser` report-only/non-blocking; no host config writes).
- **Entrypoint:** always invoke `node <loaded-skill-root>/scripts/setup.cjs` (never project CWD; `scripts/check-health` is a `--check` shim).

## Archive Integrity, Launcher & Identity Evidence

- **npm warmup (`mcp-warmup-cache.v2`):** runs `npm pack --ignore-scripts --json`, verifies archive SHA-512 + name/version/filename/integrity, then `npx -y file:<archive> --help` (integrity mismatch halts without mirror masking; cache under `.spec-first/cache/mcp-warmup/<host>/<platform>/` binds command hash + full `dependency_identity`; `verification_scope=top-level-package-archive` proves top-level archive only, not transitive deps or live MCP session).
- **CodeGraph archive & launcher:** CodeGraph 1.6.7 verifies top-level npm archive SHA-512 (`npm-pack+npm-install`) then checks actual CLI version. `codegraph-launcher.cjs` resolves the installed version-matched platform package entry directly (Windows uses platform `node.exe`, bypassing npm `.cmd` and auto-download shim; missing/mismatched package returns structured repair error without self-healing cache).
- **Provider installed identity (`provider_identity`):** records resolved package/version/installer/command + `inventory_sha256` (5s probe budget; Python bytecode disabled; doctor compares current env without executing commands from historical facts — changed identity → `stale`, missing/failed probe → `unknown`).
- **Graphify scope & source binding:** `first_generation.scope_provenance.graph_sha256` + `source_snapshot` (`schema_version`, `source_kind`, `source_content_sha256` v2) read via no-follow nonblocking fd (receipt `<=64 KiB`, graph `<=64 MiB`). Source changes during generation record `graphify-source-changed-during-generation` (`degraded`); doctor never marks old graphs `fresh` after source drift.
- **CodeGraph index & read-only artifact evidence (`codegraph-artifact-evidence.v1`):** apply requires valid `status --json` (`index.state=complete`, no pending refs/files, path match; legacy `state:null` requires `index -f`) before query, then binds source snapshot + npm identity + `.codegraph/codegraph.db` + WAL/journal SHA-256 + `query_verified`. `--verify-only` checks saved evidence without running native status/query (drift/expiry → `unknown`/`stale`).
- **Publication & workspace budget:** failed second scenario-ledger write sets `complete=false`, exit non-zero, `overall_status=action-required`, reason `scenario-fingerprint-ledger-update-failed`. Workspace builds cap at 32 repos / 15-min shared budget (SIGINT/SIGTERM → `workspace-build-cancelled`; timeout → `workspace-build-timeout`; lease-protected partial correction).
