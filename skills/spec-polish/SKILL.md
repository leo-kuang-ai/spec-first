---
name: spec-polish
description: "Start the dev server, inspect the feature in a browser, and iterate on interactive UI/UX polish. Not for static code review (spec-code-review), planning (spec-plan), or broad QA (spec-dogfood) — name the destination and route out."
disable-model-invocation: true
argument-hint: "[PR number, branch name, or blank for current branch]"
---

# Polish

**Arguments:** `[PR number, branch name, or blank for current branch]`

Start the dev server, preview the live feature, and iterate rapidly on direct user feedback. Strict scope: browser-interactive UI polish only — route static code review (`spec-code-review`, even if asked for a quick pass without starting a server), planning (`spec-plan`), deeper implementation (`spec-work`), and autonomous QA (`spec-dogfood`) explicitly by name without running them here.

Set `SKILL_DIR` inline on every script invocation per `references/run.md`: a bare `scripts/<name>` path will not resolve from the workspace root.

## Mutation Authority Boundary

Resolve all four facts independently before checkout or edits (`done` or target names never waive them):
```yaml
branch_mutation_authorization: authorized | missing
local_fix_authorization: authorized | missing
commit_authorization: authorized | missing
landing_authorization: authorized | missing
```

## Preparation & Live Iteration Loop

1. **Prepare (`references/run.md`):** Inspect worktrees/dirty-file overlaps first (stop if dirty state touches edit surface; reject detached HEAD, `main`/`master`, and default branch). Resolve startup tuple via `read-launch-json.sh` (`references/launch-json-schema.md`) -> `detect-project-type.sh` + matching recipe (`references/dev-server-rails.md`, `references/dev-server-next.md`, `references/dev-server-vite.md`, `references/dev-server-nuxt.md`, `references/dev-server-astro.md`, `references/dev-server-remix.md`, `references/dev-server-sveltekit.md`, `references/dev-server-procfile.md`) + `resolve-package-manager.sh` + `resolve-port.sh` (`references/dev-server-detection.md`). Verify server attribution + reachability before entering the loop.
2. **Iterate (Phase 2):** Track feedback per item (anchor, intended fix, verified paths, status). Apply bounded polish fixes ONLY when `local_fix_authorization: authorized` (`local_fix_authorization_missing` otherwise -> propose without editing); escalate product/design changes back to `spec-plan`/`spec-work`. For automated browser verification, invoke internal `spec-test-browser` with `current target-origin:<verified-loopback-origin>` and minimal safe steps (surface `not_supported`/`not_run` with `spec-runtime-setup` nudge without bypassing wrapper).
3. **Closeout:** On `done`, commit ONLY verified run-owned files via `spec-git-landing` (`mode:commit-only`) when `commit_authorization: authorized`; else return `commit_status: not-created` (`commit_authorization_missing`). Report `landing_status`, changed paths, resolved/residual items, server URL/reuse status, and private logs without stopping reused servers or pushing/opening PRs.
