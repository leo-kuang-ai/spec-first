# Reviewed Scope And Provenance

Read before Stage 1. This file owns local, remote, and task scope, snapshot validation, and the inline path when dispatch is unavailable. Remote review must not inspect unrelated local source.

**Mode routing.** Start here for local, remote and task scope. Load `references/scope-task.md` for a task, `references/scope-pr-remote.md` for a PR, or `references/scope-branch-remote.md` for a branch. A branch resolving to a PR uses that PR procedure.

### Stage 1: Determine scope

Resolve one scope. Bind the review, evidence, validators and report to its frozen identity. Distinguish the current checkout from a remote target.

**Local HEAD.** Check `git rev-parse --verify HEAD`. Without a commit or a resolvable explicit base, return `status: failed`, `reason: review-base-unresolved`, `required_gate_eligible: false` and list staged and excluded paths. Never invent an empty tree, fetch, stage files or create a commit to manufacture a base. An explicit accessible commit can anchor staged changes without HEAD. Keep the absent local head explicit.

**Index.** For `target:index` or explicit staged review set `REVIEW_TARGET=index` for the snapshot and patch in the same shell. Resolve `BASE` from `base:` or HEAD. Read blobs via `git show :<path>` and enumerate with `git ls-files --cached` for all roles. Never substitute working files or claim worktree tests cover different bytes.

**Explicit local base or staged target.** Set `BASE_ARG` to the requested base (default `HEAD` for staged review only) and skip branch discovery. Resolve the commit directly on the current checkout, preserving non-ancestor bases. Conflicting selectors fail before inspecting scope.

```bash
BASE=$(git rev-parse --verify --end-of-options "${BASE_ARG}^{commit}") || exit 1
```

Failure returns `review-base-unresolved`. Keep `BASE` immutable through final verification.

**Default base discovery (standalone / named branch):**
1. Prefer the current branch's open PR `baseRefOid` via `gh pr view --json state,baseRefName,baseRefOid,url`; an unresolved known PR base requires an explicit base.
2. Otherwise use the repository's verified default branch (e.g. `origin/HEAD`) and record ref/freshness limitations.
3. Resolve both endpoints to commit IDs and require a unique `git merge-base --all` as `BASE`; stop with `review-base-unresolved` if ambiguous. Never invent a branch name or fall back to `git diff HEAD` (which misses committed branch work).

For a PR number, GitHub URL, or named branch, route to `references/scope-pr-remote.md` or `references/scope-branch-remote.md`. Otherwise, after freezing Stage 1a, read the patch from repo root:

```
git diff --find-renames --no-ext-diff --no-textconv -U10 ${INDEX_ARGS[@]+"${INDEX_ARGS[@]}"} "$BASE" --
```

Set `FILES` from Stage 1a `changed_files` and `DIFF` from the patch; compare the observed paths with it. Failed/incomplete diff leaves coverage unknown.

**Untracked files.** Ordinary local review lists `git ls-files --others --exclude-standard -z` as excluded in Coverage and reviews tracked changes; task mode uses only verified pre-task/task-owned attribution.

### Stage 1a: Freeze the reviewed local scope

Guard local trees before analysis. For aligned PRs inspect immutable commits and guard the checkout against the same merge base. Use this Skill directory, private writable artifacts outside reviewed paths and `TASK_OWNED_UNTRACKED_FILES=()` except for validated task paths. Set `REVIEW_TARGET` to `index` or `worktree` from this invocation. Never inherit it from the environment.
```bash
SCOPE_SNAPSHOT="${REVIEW_ARTIFACT_DIR:?}/scope-snapshot.json"
INDEX_ARGS=(); if [[ ${REVIEW_TARGET:-worktree} == index ]]; then INDEX_ARGS=(--cached); fi
SCOPE_ARGS=(--base "$BASE" --snapshot-out "$SCOPE_SNAPSHOT" ${INDEX_ARGS[@]+"${INDEX_ARGS[@]}"})
for owned_path in ${TASK_OWNED_UNTRACKED_FILES[@]+"${TASK_OWNED_UNTRACKED_FILES[@]}"}; do
  SCOPE_ARGS+=(--include-untracked "$owned_path")
done
bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/review-scope.py" "${SCOPE_ARGS[@]}"
```

Keep `checkout.head_sha` and `checkout.ref`, including nulls. Report `target` and `index_worktree_delta` even for an empty diff. A divergent index needs its own review before committing.

For a task, resolve `BASE` from the verified work-run commit and keep the attributed bundle and digest distinct from this whole-tree guard. Before handoff recheck the pack digest, task paths and attribution against `references/scope-task.md`.

Require `status: complete` and `snapshot_written: true`. Preserve base, checkout, files, count and digest. v3 binds HEAD/ref, index, patches and verified task-owned bytes, existence and modes. Only task mode admits extra paths (absent allowed, symlinks/directories/unreadable excluded with failure). `index-v1` guards staged and working patches. Restart unsupported snapshots before analysis. Never rebaseline drift. Remote-only uses captured endpoints.

If the helper, snapshot write, or artifact root is unavailable, keep `source_mutation_gate: closed`, record `mutation_guard_unavailable`, and do not emit a successful/complete machine handoff. Do not replace the deterministic snapshot with remembered prose or a later `git diff`.

**Empty local diff.** Only a verified zero count without task, explicit plan or completeness request may skip. Recheck snapshot, return `status: skipped`, `reason: no-changes-to-review`, empty findings/reviewers, target, exclusions, index differences and `required_gate_eligible: false`. Never skip unknown scope or attest readiness.

### Stage 1b: Compute scope signals (cheap, deterministic)

Derive signals once. Unknown counts and uncounted files disqualify the lite path. Never estimate counts from displayed hunks.

**Use the scope-specific input.**
- **Local** — reuse the successful Stage 1a output unchanged. Do not run a second facts command for the same scope.
- **Remote** — use the verified base and head OIDs only. If either is missing, retain diff-only coverage and unknown counts.
- **Task** — count the attributed bundle including owned additions. Degraded, unattributed or inconsistent inputs require `EXEC_LINES:UNKNOWN` + `UNCOUNTED_FILES:1`, full roster when admitted and explicit gaps.

Only for a remote pair, set `DIFF_A` and `DIFF_B` to the captured base and head OIDs and use the helper through its portable wrapper.

```bash
bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/review-scope.py" \
  --base "${DIFF_A:?}" \
  --head "${DIFF_B:?}"
```

Use the JSON endpoint, path, count, `signals`, `one_way_door_flags`, `high_fanin_files`, `fanin_probe_degraded`, `touched_layers`, `cross_layer_seam`, `supply_chain_or_release`, `reviewability_warning`, `test_files_changed`, `agent_surface`, `has_learnings_corpus` and `lite_eligible` facts. Failed commands, malformed data or file-list mismatches make counts unknown. Remote reviewers verify knowledge at the reviewed head independently of local corpus presence.

Preserve NUL-derived names. Check surviving consumers for `deleted_files` and both `renamed_files` endpoints via `references/diff-scope.md`.

`exec_lines` counts additions plus deletions. Binary, missing and non-code entries raise `uncounted_files`. Only the owner judges content risk, scope and reviewer selection; favorable counts never override risky changes.

### Stage 1c: Dispatch gate and inline fallback

After scope/diff/task-context resolution, enforce the Phase 0 dispatch policy before profile derivation, persona loading, team announcements, validators, or cross-model work:

- `worker_dispatch_authorization: missing` → bounded inline report-only path (`status: degraded`, `coverage.dispatch_reason_code: dispatch_authorization_missing`).
- Authorization present but confirmed current-session capability missing → same path with `subagent_capability_missing`; if the probe is unavailable or ambiguous → `worker_capability_unproven`.
- When this path is selected, read `references/inline-fallback.md` for the inline pass, `reviewers: ["inline-fallback"]` output rules, and degraded readiness requirements (skip Stage 2c, Stages 3–4, and Stage 5/5b/5c; run mandatory Stage 5e and Stage 6).

**Authorized serial repair handoff.** After a clean Stage 5e recheck, freeze the degraded read-only report. Only an explicit default-mode local repair request may hand off a directly verified mechanical P2/P3 (with scope, identity, evidence, and limitations) to the existing caller or `spec-debug`; recheck current source and dirty overlap before edits. Keep independent checks, permissions, public contracts, and under-evidenced items blocked; never alter the original report or infer commit authority. Excludes agent, remote, and report-only requests. Host quick path follows `references/modes-and-output.md`.
