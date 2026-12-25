# Reviewed Scope And Provenance

Read before Stage 1. Owns local, remote, and task scope, snapshot validation, and inline handoff (remote review never reads unrelated local source). Route to `references/scope-task.md` (task), `references/scope-pr-remote.md` (PR or branch resolving to PR), or `references/scope-branch-remote.md` (branch).

### Stage 1: Determine Scope

- **Local HEAD:** Verify `git rev-parse --verify HEAD`. Without commit or resolvable explicit base -> `status: failed`, `reason: review-base-unresolved`, `required_gate_eligible: false`, listing staged/excluded paths (never invent empty tree, fetch, stage, or commit; explicit commit can anchor staged changes with absent HEAD noted).
- **Index (`target:index`):** Set `REVIEW_TARGET=index` in the same shell; resolve `BASE` from `base:` or `HEAD`; read `git show :<path>` and `git ls-files --cached` (never substitute worktree files or claim worktree tests cover index bytes).
- **Explicit base / staged:** Set `BASE_ARG` (default `HEAD` for staged), skip branch discovery, resolve directly on checkout:

```bash
BASE=$(git rev-parse --verify --end-of-options "${BASE_ARG}^{commit}") || exit 1
```

Failure -> `review-base-unresolved`; keep `BASE` immutable.

- **Default base discovery:** (1) Current branch's open PR `baseRefOid` via `gh pr view --json state,baseRefName,baseRefOid,url` (unresolved known PR base requires explicit `base:`); (2) else verified default branch (`origin/HEAD`) with freshness limits; (3) require unique `git merge-base --all` as `BASE` (ambiguous -> `review-base-unresolved`; never fall back to `git diff HEAD`).
- **Patch & untracked:** After Stage 1a read from repo root:

```
git diff --find-renames --no-ext-diff --no-textconv -U10 ${INDEX_ARGS[@]+"${INDEX_ARGS[@]}"} "$BASE" --
```

Set `FILES` from Stage 1a `changed_files` and `DIFF` from the patch; compare the observed paths with it. Failed/incomplete diff leaves coverage unknown. Local review excludes/lists `git ls-files --others --exclude-standard -z`; task mode uses verified attribution.

### Stage 1a & 1b: Freeze Local Scope & Signals

Guard local trees before analysis (`local-aligned` PRs inspect immutable commits and guard checkout vs merge base). Use this Skill dir, private artifacts outside reviewed paths, and `TASK_OWNED_UNTRACKED_FILES=()` outside validated task paths. Set `REVIEW_TARGET` to `index` or `worktree` from this invocation. Never inherit it from the environment.

```bash
SCOPE_SNAPSHOT="${REVIEW_ARTIFACT_DIR:?}/scope-snapshot.json"
INDEX_ARGS=(); if [[ ${REVIEW_TARGET:-worktree} == index ]]; then INDEX_ARGS=(--cached); fi
SCOPE_ARGS=(--base "$BASE" --snapshot-out "$SCOPE_SNAPSHOT" ${INDEX_ARGS[@]+"${INDEX_ARGS[@]}"})
for owned_path in ${TASK_OWNED_UNTRACKED_FILES[@]+"${TASK_OWNED_UNTRACKED_FILES[@]}"}; do
  SCOPE_ARGS+=(--include-untracked "$owned_path")
done
bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/review-scope.py" "${SCOPE_ARGS[@]}"
```

Preserve `checkout.head_sha`, `checkout.ref`, `target`, and `index_worktree_delta` even on empty diff (divergent index needs separate review). Task mode keeps its attributed bundle and digest distinct from this whole-tree guard and rechecks pack digest, task paths, and attribution against `references/scope-task.md` before handoff. Require `status: complete` + `snapshot_written: true` (v3 binds HEAD/ref/index/patches/task-owned bytes; `index-v1` guards staged/working patches; never rebaseline drift). Unavailable helper/snapshot/dir -> `source_mutation_gate: closed`, `mutation_guard_unavailable`, no complete handoff. Verified empty local diff (no task/plan/completeness request) -> recheck snapshot, return `status: skipped`, `reason: no-changes-to-review`, exclusions, index delta, `required_gate_eligible: false`.

**Stage 1b signals:** Derive once (unknown counts/uncounted files disqualify lite; never estimate from hunks). Local reuses Stage 1a; task counts attributed bundle (degraded -> `EXEC_LINES:UNKNOWN`, `UNCOUNTED_FILES:1`, full roster); remote runs once on verified base/head OIDs (`DIFF_A`/`DIFF_B`, missing OID -> diff-only):

```bash
bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/review-scope.py" --base "${DIFF_A:?}" --head "${DIFF_B:?}"
```

Consume `signals`, `one_way_door_flags`, `high_fanin_files`, `fanin_probe_degraded`, `touched_layers`, `cross_layer_seam`, `supply_chain_or_release`, `reviewability_warning`, `test_files_changed`, `agent_surface`, `has_learnings_corpus`, `lite_eligible`. Check surviving consumers for `deleted_files` and both `renamed_files` endpoints (`references/diff-scope.md`).

### Stage 1c: Dispatch Gate & Serial Repair Handoff

Enforce Phase 0 before profile/persona/team/validator/peer steps: `dispatch_authorization_missing`, `subagent_capability_missing`, or `worker_capability_unproven` -> `references/inline-fallback.md` (`status: degraded`, `reviewers: ["inline-fallback"]`; skip 2c/3–4/5/5b/5c; run 5e & 6).

After clean Stage 5e recheck, freeze the degraded report. Only an explicit default-mode local repair request may hand off a directly verified mechanical P2/P3 (with scope, identity, evidence, limits) to caller or `spec-debug`; recheck current source and dirty overlap before edits. Keep independent checks, permissions, public contracts, and under-evidenced items blocked; never alter original report or infer commit authority (excludes agent/remote/report-only).
