# Reviewed Scope And Provenance

Read before Stage 1. This file owns local, remote, and task scope, snapshot validation, and the inline path when dispatch is unavailable. Remote review must not inspect unrelated local source.

**Mode routing.** Start here for local, remote and task scope. Load `references/scope-task.md` for a task, `references/scope-pr-remote.md` for a PR, or `references/scope-branch-remote.md` for a branch. A branch resolving to a PR uses that PR procedure.

### Stage 1: Determine scope

Resolve one scope. Bind the review, evidence, validators and report to its frozen identity. Distinguish the current checkout from a remote target.

**Local HEAD.** Check `git rev-parse --verify HEAD`. Without a commit or a resolvable explicit base, return `status: failed`, `reason: review-base-unresolved`, `required_gate_eligible: false` and list staged and excluded paths. Never invent an empty tree, fetch, stage files or create a commit to manufacture a base. An explicit accessible commit can anchor staged changes without HEAD. Keep the absent local head explicit.

**Index.** For `target:index` or explicit staged review set `REVIEW_TARGET=index` for the snapshot and patch in the same shell. Resolve `BASE` from `base:` or HEAD. Read blobs via `git show :<path>` and enumerate with `git ls-files --cached` for all roles. Never substitute working files or claim worktree tests cover different bytes.

**Explicit local base or staged target.** Set `BASE_ARG` to the requested base, defaulting to `HEAD` for staged review only. Skip branch discovery.

Resolve the supplied commit directly for the current checkout. Preserve the caller’s exact base, including a non-ancestor. For a PR or named branch target use the matching remote reference instead. Conflicting selectors fail before inspecting scope.

```bash
BASE=$(git rev-parse --verify --end-of-options "${BASE_ARG}^{commit}") || exit 1
```

A resolution failure is `review-base-unresolved`. Keep `BASE` immutable for snapshot, inspection and final verification.

**Default base discovery for standalone and named branches**

1. For the current branch prefer its open PR’s `baseRefOid` from `gh pr view --json state,baseRefName,baseRefOid,url`. An unresolved known PR base requires an explicit base.
2. If there is no known PR base, use the repository’s verified default branch, such as the `origin/HEAD` symbolic ref. Record the actual ref and its freshness limitations.
3. Resolve both endpoints to commit IDs and require exactly one `git merge-base --all` result. Use it as `BASE`. If identity or ancestry is ambiguous, stop with `review-base-unresolved`.
4. Never invent a branch name or silently reduce a branch review to uncommitted changes.

A PR number, GitHub URL or branch name selects remote scope: follow `references/scope-pr-remote.md` or `references/scope-branch-remote.md` instead of the standalone path below.

**If no argument (standalone on current branch):**

Resolve the current branch through default base discovery above. The ordinary local path covers committed, staged and unstaged changes from that merge base.

If no base can be resolved, **stop**. Do not fall back to `git diff HEAD` — a standalone review without the base would only show uncommitted changes and silently miss all committed work on the branch.

After freezing Stage 1a, read the standalone or explicit-base patch from the repository root.

```
git diff --find-renames --no-ext-diff --no-textconv -U10 ${INDEX_ARGS[@]+"${INDEX_ARGS[@]}"} "$BASE" --
```

Set `FILES` from the Stage 1a `changed_files` list and `DIFF` from the patch. Compare the observed paths with it. A failed or incomplete diff is unknown coverage.

**Untracked files.** For ordinary local review take `UNTRACKED` from `git ls-files --others --exclude-standard -z`, list exclusions in Coverage and continue on tracked changes. Task mode uses only the verified pre-task/task-owned classification.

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

Use the JSON endpoint, path, count, `signals`, `test_files_changed`, `agent_surface`, `has_learnings_corpus` and `lite_eligible` facts. A failed command, malformed data or file-list mismatch makes counts unknown. Remote reviewers verify knowledge at the reviewed head independently of local corpus presence.

Preserve NUL-derived names. Check surviving consumers for `deleted_files` and both `renamed_files` endpoints via `references/diff-scope.md`.

`exec_lines` counts additions plus deletions. Binary, missing and non-code counts raise `uncounted_files`. Only the owner can judge content risk, scope and reviewer selection. A favorable count cannot override a risky change.

### Stage 1c: Dispatch gate and inline fallback

After scope/diff/task-context resolution, enforce the Phase 0 dispatch policy before profile derivation, persona loading, team announcements, validators, or cross-model work.

- If `worker_dispatch_authorization: missing`, select the bounded inline report-only path, set `status: degraded` and `coverage.dispatch_reason_code: dispatch_authorization_missing`.
- If authorization is present but confirmed current-session capability is missing, use the same path with `subagent_capability_missing`; if the probe is unavailable or cannot establish a unique eligible candidate, use `worker_capability_unproven`.
- On this path, continue through Stage 2 intent discovery, Stage 2b plan/task completeness context, and Stage 2b.1 applicable product-rule context when behavior is touched; then perform the inline pass, run the mandatory Stage 5e mutation check, and go to Stage 6. Skip Stage 2c, Stages 3/3b/3c, persona/validator/cross-model dispatch, and Stage 5/5b/5c. No persona prompt may be represented as independently executed.
- Reuse the original run and artifact path. Preserve the full result in band when unavailable. In default mode a requested but unadmitted repair remains separate from this report-only pass.

**Inline output.** Stage 6 includes the shared `--finalize` procedure in `references/finish-review.md`. Supply no independent receipts. The routing fields below are the finalized fields only. Keep unverified P0/P1 as `unresolved`, `human`, `advisory` with evidence and missing checks. Only directly verified mechanical P2/P3 at 100 with no protected subject can qualify without independent confirmation.

1. Inspect the whole resolved diff or task bundle for correctness, tests, standards, scope and completeness. For behavior changes apply Stage 2b.1, check current `docs/solutions/` leads (use `CONCEPTS.md` when present), and disclose inaccessible evidence. Use relevant specialist criteria from `references/personas/` as inline guidance only, selected via `references/persona-catalog.md`. Skip worker instructions, external calls and separate role outputs.
2. Normalize every surviving issue directly into the final finding fields, assign stable `#` values in Stage 5 ordering, set `reviewers: ["inline-fallback"]`, and derive `actionable_findings` from the normal routing fields. Do not emit a preliminary fast-pass block or claim validation/cross-reviewer agreement.
3. Set `reviewers: ["inline-fallback"]`, `coverage.dispatch_reason_code` to the concrete fallback reason, and record independent/validator/cross-model coverage as not run. When no targeted command ran, use the Stage 5d `no-targeted-command-executed` evidence shape.
4. Return `status: degraded` and `verdict: Not ready` even when no issue is found; single-model bounded coverage cannot close merge readiness. In task mode also set `required_gate_eligible: false`.

**Authorized serial repair handoff.** After a successful Stage 5e recheck, freeze the degraded read-only report. Only an explicit default-mode local repair request may return a directly verified mechanical P2/P3 to the existing caller or `spec-debug` for bounded repair. Include the approved scope, reviewed identity, evidence and limitations. Recheck current source and dirty overlap before edits. Keep independent-check requirements, permissions, public contracts and insufficient evidence blocked. Never alter the original report, claim independent coverage or infer commit authority. This path excludes agent, remote and report-only requests.

The explicitly requested host quick path follows `references/modes-and-output.md` and its scope and output equivalence conditions.
