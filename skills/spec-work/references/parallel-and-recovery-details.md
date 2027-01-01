# Parallel Wave Contract And Append-Only Recovery Details (On-Demand)

Loaded from `references/execution-strategy.md` for bounded parallel worker waves, launch/capacity failures, or `state/<generation>.json` recovery once `run.json` exists.

## Bounded Parallel Dispatch & Contention

- Retry pre-launch argument rejections once without altering packet/isolation/capabilities. Queue capacity-limited work (repeated zero capacity -> inline fallback). On other launch failures, run inline only after confirming no worker launched; if launched, reconcile terminal state + actual tree first.
- **Contention:** Same-file edits, shared types/APIs, migrations, generated clients, lockfiles, snapshots, shared config/schema, env singletons (dev server/port, DB, browser, package install, rate-limited provider).
- **Policy:** Missing auth/capability -> inline. Shared-directory/unknown isolation -> serialize contending units; disjoint write sets may run a bounded shared-workspace wave meeting the contract below. Proven isolation -> parallelize independent units per layer (inspect actual files/contracts). Abort parallelism on broad unplanned edits, out-of-scope deltas, repeated conflicts, or shared-env interference. Batch tiny units or run inline to avoid cold-start waste.

### Shared-Workspace Wave Contract (ALL Must Hold)

- **Clean committed baseline** for attributable, revertible diffs.
- **Exclusive ownership including hidden write surfaces** (lockfiles, generated artifacts, snapshots, formatters, manifests).
- **Zero worker Git writes** (no `git add`, commit, or Git-index writes, including linked worktrees sharing Git common dir); orchestrator stages/commits post-batch.
- **Orchestrator-owned verification** (workers run no mutating checks; at most one focused stateless unit test if safe).
- **Abort on unowned writes:** Any write outside exclusive sets aborts the wave, disables shared waves for the run, reverts only worker-attributable changes, and preserves user edits. Dispatch cleared-layer units in one response within real capacity.

## Append-Only Recovery State (`state/<generation>.json`)

`run.json` stays immutable (identity, source/task refs, initial auth). Append complete snapshots under `state/<generation>.json` via `spec-work-run-artifact state-read|state-write` (single orchestrator writer lane; workers never append):
- Legacy runs without `state/` = generation 0 (digest = exact `run.json` bytes).
- Pass `expected_generation` + `expected_sha256`; on `run-state-conflict`, re-read and reconcile semantically instead of overwriting.
- Record requested/actual engine, auth, collision, recovery, verification transaction, worktree identity, and limitations per unit (no mutable latest pointer).
- Ignore temp files, gaps, malformed snapshots, or broken `previous_sha256` chains; resume from highest valid prefix.
- `verification.status: started`/interrupted checks stay unknown until confirmed with evidence refs.
- `run-source-drifted` = semantic stop: inspect new tree before deciding complete / re-verify / user input (never auto-rerun side-effecting units).
- Compute `worktree_identity` with `scripts/working-tree-fingerprint.cjs` (`SKILL_DIR`, cwd=`target_repo`): `repo_root` <- `repo_root`, `git_head` <- `head_sha`, `dirty_fingerprint` <- `fingerprint` without the `sha256:` prefix. Keep `.spec-first/workflows/` gitignored so state and ledger writes do not change the fingerprint.
- **Session pickup reconciliation (read-only):** after interruption or in a new session, run `spec-first internal spec-work-recovery reconcile --target-repo <repo-root> [--workspace-slug <slug> --run-id <run-id>]` (omit both selectors for the most recent artifact; check `selection`). Read `identity` (`match | drifted | no-baseline | unavailable`), per-unit `evidence_currency` / `recommended_action` (`complete | reverify | resume | reconcile-before-retry`), and `next_action` before retrying anything. `drifted`/`no-baseline`/`unavailable` = `run-source-drifted`: inspect the tree; `passed` units with `stale`/`unknown` evidence need re-verification, and `reconcile-before-retry` units need done/partial/in-flight classification before retrying side effects. The report is advisory and grants no retry, commit, or landing authority; the decision ledger stays supplementary and a broken ledger does not override state authority.
