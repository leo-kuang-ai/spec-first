# Provider, Host Config, And Advanced Mode Reference

Load for `--only codegraph|graphify`, `--refresh`, `--repair-host-config`, `--user-scope`, or `--installation-only` vs. artifact scope.

## Host Config Modes

- **`--repair-host-config`:** authorizes replacing ONLY registry-managed conflicting MCP entries (preserving unrelated fields, with rollback + post-write verify; never auto-appended on bare runs). Without it, `--plan` reports `host-config-conflict` and blocks. Higher-priority conflicts, unreadable configs, symlink/path escapes, and literal secrets always fail closed.
- **`--user-scope`:** opt-in user-level MCP config for Kiro (`~/.kiro/settings/mcp.json` vs workspace `.kiro/settings/mcp.json`), Qoder (`~/.qoder/settings.json` vs `.qoder/settings.local.json`), Cursor (`~/.cursor/mcp.json` vs `.cursor/mcp.json`), OpenCode (`${XDG_CONFIG_HOME}/opencode/opencode.json` vs `opencode.json`), Pi (`$HOME/.pi/agent/mcp.json` vs `.pi/mcp.json`). Any conflicting JSONC sibling blocks with `host-config-jsonc-precedence-blocked`.
- **Pi:** requires `pi-mcp-extension` (`pi install npm:pi-mcp-extension`) for `.pi/mcp.json` (`mcpServers`, stdio omits `transport`) to take effect; `host-config-current` does not prove session loading.
- **OpenCode transaction:** pairs MCP entry + `opencode-governed-assets-v1` permission policy (exact governed skill names only, no wildcards, keeps `bash`/`edit`/`task`/`webfetch`/`websearch` in `ask`; fail-closed/rollback on conflicts or bad last-match order; uninstall removes exact managed entries only).

## Graphify & CodeGraph Provider Routes

- **Graphify (`graphifyy@0.9.130`, Python `>=3.11.5,<3.15`):** installs release-reviewed direct wheels via existing `uv` (no managed Python download) or `pipx` only (never plain `pip`). Legacy global `@sentropic/graphify` cleanup runs only after full Python package/artifact/query/host/hook verification (never on external/unsafe hooks).
  - Native artifact dir is `graphify-out/` (never inject `GRAPHIFY_OUT`; migrate legacy `.graphify/` atomically; both present → `graphify-artifact-root-conflict`; symlink/unsafe → `graphify-artifact-root-unsafe`). First gen runs `graphify extract . --code-only` (fail closed on non-empty code producing 0 nodes).
  - Explicit `--only graphify --refresh` runs `graphify update <workspace>` + integrity/query probe + SHA-256 scope receipt (`graph.json` missing → `graphify-refresh-artifact-missing`). Inject `GRAPHIFY_NO_BACKUP=1` only on unprotected artifacts (preserve backup if `.graphify_semantic_marker` or non-default `.graphify_labels.json` present).
  - Bare `graphify query main` probe: exit `0`/`3`/`4` without spawn error/signal/timeout → `query_verified=true`.
  - Normalizes provider-owned assets on Claude/Codex/Cursor/Kiro (Qoder uses CLI/direct reads). Project hooks pin `core.hooksPath` and verify `post-commit`/`post-checkout` (optional install failure → `manual-only`).
- **CodeGraph:** installs pinned package, configures `codegraph serve --mcp`, runs `codegraph init` + `codegraph status`. On pending changes/reindex need, runs bounded `codegraph sync` then `codegraph index -f` if still needed, then real probe `codegraph query __spec_first_readiness_probe__ --limit 1 --json` (`query_verified=true` on success, else `codegraph-query-probe-failed`, retaining `.codegraph/`).

## Installation Scope vs. Artifact Scope

`--installation-only` (and ordinary `--plan`/`--verify-only` without `--only` or `--requirement-workspace`) uses `execution_summary.scope=installation` (install/wiring/facts only; no graph build/query/hook). Explicit `--only codegraph,graphify` or `--requirement-workspace <rel-path>` (narrows Graphify input only; `--installation-only` takes precedence) uses `artifact` scope.
