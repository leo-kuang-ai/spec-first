# Per-Requirement Workspace Graph (Multi-Repo) Reference

Load only in a **non-Git multi-repo parent directory** or when using `--workspace-graph`, `--workspace-graph-status`, `--workspace-graph-clean`, or `.spec-first/workspace.yaml` (never pass `--workspace-graph --all-repos`; skipped inside a single Git repo).

## Double-Layer Architecture & Manifest

First bring child host projections current (`spec-first init --all-repos` or `--repo <child>`), then run `spec-runtime-setup --only codegraph,graphify --workspace-graph`:
1. **Per-child tactical graph:** `codegraph init` → `<child>/.codegraph/codegraph.db` (non-symlink, non-empty, contained); `.codegraph/` added to child `.git/info/exclude` via `git rev-parse --git-path`. Cross-repo queries pass `projectPath`.
2. **Workspace macro view:** Graphify `extract --code-only` per child + `merge-graphs` written out-of-tree under `<parent>/graphify-out/` (streaming syntax validation via no-follow fd before promotion) + atomic `graphify-out/workspace-graph-state.json` (`workspace-graph-state.v3` + `workspace-child-hook-contract.v2`; legacy v1/v2 states require explicit rebuild).

**Manifest (`<parent>/.spec-first/workspace.yaml`):** union with `--repos <a,b>` (manifest precedence; auto-discovery scans direct children only and requires confirmation; duplicate aliases/nested roots → `workspace-targets-ambiguous`). Strict zero-dependency YAML subset: top-level `schema_version: workspace-manifest.v1`, `repos` (`path`, optional `alias`), `exclusions`, 2/4-space indent, no tabs/flow collections/anchors/block scalars/undeclared fields (else `workspace-manifest-unparseable` / `workspace-manifest-schema-invalid`).

## Managed Child Hooks & Concurrency Locks

Because CodeGraph MCP watches only its default project and Graphify native hooks only rebuild in-tree, workspace mode installs managed `post-commit`/`post-checkout` blocks (placed after shebang, before user code; pins verified absolute Node/CodeGraph/Graphify launchers, host, and version; fails closed on malformed blocks; drift → `partial` + `explicit` refresh + `workspace-child-hook-*`).
- Detached Git events run refresh-only (`codegraph sync <repo>` + Graphify `extract`/`merge-graphs`, no global install/exclude/routing/hook edits), retaining prior completed state until atomic publish.
- `graphify-out/workspace-async-refresh.lock` coalesces events; `.spec-first/workspace-graph-lifecycle.lock` serializes all builds/cleans/status writes (contention → `workspace-graph-lifecycle-busy` with zero mutations).

## Flags & Machine Exit Contract

- `--workspace-graph`: build double-layer graph + state + child hooks + parent host routing block (blocked if any child host projection is missing/stale).
- `--workspace-graph-status`: read-only aggregation (no provider binary invocation; exits 0 with readiness in JSON envelope).
- `--workspace-graph-clean` (or `spec-first clean --workspace-graph [--repos a,b] [--dry-run]`): lease-protected idempotent removal of child `.codegraph/`, managed exclude/hook blocks, parent `graphify-out/` & `.graphify/`, and routing block (partial member selection → `workspace-repos-need-confirmation`; unconfirmed subgraph dir → `workspace-graph-directory-unconfirmed`; missing declared repo → `workspace-declared-targets-rejected`).
- **Exit codes (`--json` required for disambiguation):** `0` = `complete`; `1` = `partial`/`failed`; `2` = `needs-confirmation` (use `pending_confirm[]`) or `skipped`. Each requirement folder is strictly isolated (no global graph; deleting folder leaves zero residue).
