---
name: spec-worktree
description: "Internal helper for caller-owned git worktree isolation (governed callers: spec-dogfood, spec-work) requiring forward/intake contracts. Not for standalone workflow use."
user-invocable: false
allowed-tools: Bash(bash *worktree-manager.sh*)
---

# Worktree Isolation

Detect existing checkout isolation, then create (`create`) or attach (`isolate`) `.worktrees/<slug>` via `<skill-dir>/scripts/worktree-manager.sh` ONLY when needed. Preserve `allowed-tools` wrapper pattern `exec bash ...worktree-manager.sh` on every call (`${CLAUDE_SKILL_DIR}` resolves to the skill runtime directory on Claude Code; elsewhere repo-root fallback lets generated assets rewrite to the installed skill directory). Do not copy `.env*` without explicit `--copy-env`; never auto-run `mise trust` or `direnv allow`.

## Step 0: Detect Existing Isolation

Requires `node` on `PATH` (missing `node` prints `state=unknown` / `reason_code=output-contract-failed` and exits nonzero). Invoke:
```bash
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ detect --json
```

Returns `spec-worktree-detect.v1` (`schema_version`, `state: ordinary-checkout | linked-worktree | submodule | unknown`, `reason_code: same-git-dir | linked-worktree | submodule-superproject | not-git-repo | git-query-failed | output-contract-failed`, `worktree_root`, `main_worktree_root`, `git_dir`, `common_dir`, `branch`):
- `ordinary-checkout` or `submodule`: proceed when isolation is needed (`submodule` puts `.worktrees/<branch>` inside the submodule tree).
- `linked-worktree`: already isolated — report `worktree_root` + `branch` and work in place without nesting.
- `unknown` or nonzero exit: stop and report `reason_code`; do not fall back to raw `git worktree add`.

## Modes (`create` New Branch vs `isolate` Existing Ref)

- **New work (`create`):** Default `from-branch` is remote default branch (or `main`; fall back only to same-named local `refs/heads/` if fetch fails — never use stale remote cache). Refuses `linked-worktree`, `unknown`, or unborn `base-ref-unresolvable` without falling back to raw `git worktree add` or mutating repo state to retry.
```bash
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ create [--copy-env] <branch-name> [from-branch]
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ create feat/login
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ create fix/email-validation develop
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ create --copy-env feat/local-env
```
- **Existing ref (`isolate`):** Never force a duplicate branch checkout — if target branch is checked out elsewhere, script exits `0` reporting `already_checked_out branch=<name> path=<path>` (caller must work there, ask user, or stop). Supports local branch, remote `origin/<branch>`, `pr:<num>` / `#<num>` (creates local `pr-<num>`), or detached tag/commit; switches in place inside a linked worktree; validates symlink/physical containment before writing and checks actual side effects on error.
```bash
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ isolate [--copy-env] <target-ref|pr:<number>|#<number>> [worktree-slug]
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ isolate feature/login
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ isolate pr:123
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ isolate '#123' pr-123
```

## Read-Only Cleanup Audit (`audit`)

Before removing any `.worktrees/*`, run `audit`: it classifies every linked worktree and never deletes or reads sessions. Buckets `hold-wip | hold-locked | hold-open-pr | review | safe` are advice, not permission; confirm live sessions and human intent per `references/audit.md`.
```bash
bash -c 'if [ -n "${CLAUDE_SKILL_DIR:-}" ]; then exec bash "$CLAUDE_SKILL_DIR/scripts/worktree-manager.sh" "$@"; fi; exec bash "$(git rev-parse --show-toplevel)"/"skills/spec-worktree/scripts/worktree-manager.sh" "$@"' _ audit [--base <ref>] [--fetch] [--pretty]
```

## Env Opt-In, Cleanup & Caller Boundaries

- **`--copy-env`:** Copies `.env*` except `.env.{example,template,sample}` with backup + basename-only `.env-copy.log`; downstream staging still denies `.env*` unless explicitly listed in unit `expected_side_effects`.
- **Direct git ops:** `git worktree list`, `git worktree remove .worktrees/<branch>` (`cd` out first or to quoted `main_worktree_root` from `detect --json`), `cd .worktrees/<branch>`. Run `audit` before cleanup; skip manual `.env*` copies unless explicitly opted in.
- **Boundary:** Helper only detects/creates worktrees under a caller contract (`spec-dogfood`, `spec-work`) and NEVER commits, pushes, picks engines, or auto-trusts `mise`/`direnv`. Workers inside linked worktrees are edit/test only (must not touch shared Git index; `spec-work` requires host Git-index deny receipt else `worker_git_index_enforcement_unavailable` -> serial/inline, and handles `run-source-drifted`). Only use native host isolation if its equivalent isolation + authority + cleanup facts are verified live.
