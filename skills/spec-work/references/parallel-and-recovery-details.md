# Parallel Wave Contract And Append-Only Recovery Details (On-Demand)

Load this reference from `references/execution-strategy.md` when dispatching bounded parallel worker waves in a shared workspace, resolving launch/capacity failures, or resuming/appending `state/<generation>.json` snapshots after `run.json` exists.

## Bounded Parallel Dispatch And Contention Mapping

For an authorized native dispatch, correct a pre-launch argument rejection once without changing the unit packet, isolation, or required capabilities. Capacity-limited work stays queued until a slot frees; repeated zero capacity uses the bounded inline fallback. Other launch failures execute the unit inline under the same packet and verification contract only after confirming no worker launched. Once a worker launches, reconcile its terminal outcome and actual tree before retrying or falling back.

Map real dependencies and contention before a batch:
- Same-file edits, shared types/APIs, migrations, generated clients, lockfiles, snapshots, shared config/schema, and environment singletons (dev server/port, DB, browser session, package install, rate-limited provider) are contention.
- Without dispatch authorization or capability, run inline.
- With authorization and capability but shared-directory/unknown isolation, contending tasks run serially; disjoint write sets may use bounded parallel only as a shared-workspace wave meeting the contract below.
- With proven isolation, parallel dispatch of each dependency layer's independent units is the default; resolve contention uncertainty by inspecting actual files/contracts rather than defaulting to serial. Decline parallelism only for genuinely contending units.
- Abort parallelism after broad unplanned edits, out-of-scope deltas, repeated conflicts, or shared-environment interference.
- Price the cold-start tax before decomposing: batch tiny units with related work or run inline rather than paying ramp-up alone.

### Shared-Workspace Wave Contract

Permitted only while ALL hold (otherwise serialize or isolate):
- **Clean committed baseline** so each worker's output is attributable and revertible.
- **Exclusive ownership, including hidden write surfaces** (lockfiles, generated artifacts, snapshots, formatter sweeps, package manifests).
- **No worker Git operations**: workers must never `git add`, commit, or write the shared Git index (including in a linked worktree sharing the Git common dir); the orchestrator stages and commits after the batch.
- **Orchestrator-owned verification**: workers run no mutating verification (only a single focused stateless unit test if safe); authoritative verification runs on the integrated tree.
- **Abort on unowned writes**: a write outside every worker's exclusive set aborts the wave and disables further shared-workspace waves for the run; restore only worker-attributable changes and preserve unaccounted user changes.

Dispatch all independent units of a cleared layer in a single response (same for independent read-only calls). Bound concurrency to the host's real accepted capacity.

## Append-Only Recovery State (`state/<generation>.json`)

Keep `run.json` immutable (run identity, source/task refs, initial authorization only). For resumable runs, read and append complete snapshots under `state/<generation>.json` via `spec-work-run-artifact state-read|state-write`:
- Legacy runs without `state/` are generation 0 (digest = exact `run.json` bytes).
- Every snapshot passes `expected_generation` and `expected_sha256`; on `run-state-conflict`, re-read and reconcile semantically instead of overwriting.
- Carry requested/actual engine, authorization, collision, recovery, verification transaction, current worktree identity, and limitations per unit (no mutable latest pointer).
- Ignore temp files, non-contiguous generations, malformed snapshots, or broken `previous_sha256` chains; resume from the highest complete valid prefix.
- `verification.status: started` or interrupted outcomes stay unknown until confirmed with evidence refs.
- `run-source-drifted` is a semantic stop: inspect the new tree before deciding whether a unit is complete, needs re-verification, or needs user direction; never auto-rerun a unit that may have already produced side effects.
- One orchestrator owns the writer lane; workers return facts and never append state directly.
