# Reviewed Scope And Provenance

Read before Stage 1. This file owns local, remote, and task scope, snapshot validation, and the inline path when dispatch is unavailable. Remote review must not inspect unrelated local source.

**Mode routing.** This file owns the local path (`base:` or standalone) and the shared Stage 1a-1c. Read it first, then read exactly one mode reference when that scope applies: `references/scope-task.md` for task-pack intake, `references/scope-pr-remote.md` for a PR number or URL, `references/scope-branch-remote.md` for a branch name.

### Stage 1: Determine scope

Compute the diff range, file list, and diff. Minimize permission prompts by combining into as few commands as possible.

**No source repository:** For regular local review, first verify the presence of commits using `git rev-parse --verify HEAD`. If neither a submission is made nor a resolvable `base:` is provided, return `status: failed`, `reason: review-base-unresolved`, `required_gate_eligible: false`, listing the staged and untracked paths along with the unreviewed scope; do not treat the failure as an empty diff or as approved review. When recovering, explicitly specify a local, accessible commit consistent with the current review intent as `base:<ref>`; only staged files can establish a baseline. Do not fabricate HEAD, default branch, or empty tree commit. Untracked files in regular mode are still excluded: prompt owner to temporarily store the exact path during a separately authorized preparation step, or provide a verified task-owned bundle from the caller; this report-only review does not perform caching, create an initial commit, or fetch. The range remains frozen and revalidated according to the rules below, even when a `base:` is specified.

A task-scoped `mode:agent` intake (`task-pack:`, `task:`, `task-context:`) follows `references/scope-task.md` instead of the local paths below.

**If `base:` argument is provided (fast path):**

The caller already knows the diff base. Skip all base-branch detection, remote resolution, and merge-base computation. Use the provided value directly:

```
BASE_ARG="{base_arg}"
BASE=$(git merge-base HEAD "$BASE_ARG" 2>/dev/null) || BASE="$BASE_ARG"
```

Then produce the same output as the other paths:

```
echo "BASE:$BASE" && echo "FILES:" && git diff --name-only $BASE && echo "DIFF:" && git diff -U10 $BASE && echo "UNTRACKED:" && git ls-files --others --exclude-standard
```

This path works with any ref — a SHA, `origin/main`, a branch name. Callers reviewing the current checkout should pass explicit `base:` when auto-detection is unnecessary. **Do not combine `base:` with a PR number or branch target.** If both are present, stop with an error: "Cannot use `base:` with a PR number or branch target — `base:` implies the current checkout is already the correct branch. Pass `base:` alone, or pass the target alone and let scope detection resolve the base."

A PR number, GitHub URL or branch name selects remote scope: follow `references/scope-pr-remote.md` or `references/scope-branch-remote.md` instead of the standalone path below.

**If no argument (standalone on current branch):**

Apply the same base-detection logic as branch mode in `references/scope-branch-remote.md`, using the current branch (i.e., `gh pr view --json baseRefName,url` with no argument defaults to the current branch).

If no base can be resolved, **stop**. Do not fall back to `git diff HEAD` — a standalone review without the base would only show uncommitted changes and silently miss all committed work on the branch.

On success, produce the diff:

```
echo "BASE:$BASE" && echo "FILES:" && git diff --name-only $BASE && echo "DIFF:" && git diff -U10 $BASE && echo "UNTRACKED:" && git ls-files --others --exclude-standard
```

Using `git diff $BASE` (without `..HEAD`) diffs the merge-base against the working tree, which includes committed, staged, and unstaged changes together.

**Untracked file handling:** Outside task mode, always inspect `UNTRACKED:`. Untracked paths are out of scope unless staged. When non-empty, list excluded files in Coverage and continue on tracked changes only — never stop or prompt. Task mode uses the caller-captured pre-task/task-owned classification above instead of this blanket exclusion.

### Stage 1a: Freeze the reviewed local scope

For `mode:agent` and every report-only review whose reviewed tree is local (`base:`, standalone, `local-aligned`, or task-scoped current checkout), freeze the diff before semantic review. Set `SKILL_DIR` and run:

```bash
SCOPE_SNAPSHOT="$REVIEW_ARTIFACT_DIR/scope-snapshot.json"
DIFF_A="$BASE"
DIFF_B=""
SCOPE_ARGS=(--base "$DIFF_A" --snapshot-out "$SCOPE_SNAPSHOT")
[ -n "${DIFF_B:-}" ] && SCOPE_ARGS+=(--head "$DIFF_B")
# Only fill in the path belonging to verified tasks; regular review keeps this array empty.
for owned_path in "${TASK_OWNED_UNTRACKED_FILES[@]}"; do
  SCOPE_ARGS+=(--include-untracked "$owned_path")
done
bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/review-scope.py" "${SCOPE_ARGS[@]}"
```

The returned `changed_files`, `files_changed`, and `diff_sha256` are immutable scope facts for the rest of the run. `mode:agent` JSON must use the frozen `files_changed`; never recompute it after tests or inspection. For task mode, populate `TASK_OWNED_UNTRACKED_FILES` from the already validated caller context before this command; ordinary local reviews explicitly set it to an empty array. Never glob all untracked paths or add the snapshot artifact itself. The task-attributed bundle remains the semantic review scope; the whole local tracked diff plus these explicit paths is the mutation detector. Snapshot v2 binds each included path's bytes, existence and file mode. Missing files can be frozen as absent; unreadable paths, symlinks and directories fail closed. Verification reuses the frozen path set, so additions/deletions cannot disappear from the guard. Old v1 snapshots are invalid: restart scope capture before review, never regenerate a baseline after a suspected mutation. Remote-only PR/branch review has no reviewed local tree and records the guard as not applicable.

If the helper, snapshot write, or artifact root is unavailable, keep `source_mutation_gate: closed`, record `mutation_guard_unavailable`, and do not emit a successful/complete machine handoff. Do not replace the deterministic snapshot with remembered prose or a later `git diff`.

**Empty diff early return (only for regular local change reviews).** standalone / `base:` successfully parsed and frozen scope; deterministic result is `status=complete`, `files_changed=0`; no reviewer selection or dispatch is required if the caller does not request a plan/task completion review. First verify that the frozen snapshot has not drifted, then return `status=skipped`, `reason=no-changes-to-review`, empty findings/reviewers, and list the excluded untracked files in the Coverage column; `required_gate_eligible=false`, and no independent review approval or "Ready to merge" status can be declared. Task context, explicit plan, or completion degree review shall still undergo the corresponding semantic checks; parse failures, unknown counts, lost diffs, and invalid snapshots must never be treated as empty changes.

### Stage 1b: Compute scope signals (cheap, deterministic)

Derive deterministic signals from the resolved diff once, so reviewer selection (Stage 3) and the small-diff fast path (Stage 3c) do not each re-reason over the whole diff. **These signals only ever shrink the roster via Stage 3c, and that gate fails closed (Stage 3c) — so any failure here (unresolved base, count failure, an uncounted file type) must surface as `UNKNOWN`/non-zero `UNCOUNTED_FILES`, never as a silent `0` that reads as "trivial."**

**Set `DIFF_A`/`DIFF_B` to the two endpoints to diff, by Stage 1 scope mode:**
- **`local-aligned` / standalone / `base:`** — `DIFF_A="$BASE"` (a real SHA/ref), `DIFF_B` empty (diffs base vs working tree).
- **`pr-remote` / `branch-remote`** — `DIFF_A=<PR_BASE_REF>`, `DIFF_B=<PR_HEAD_REF>` (or `<branch-head-ref>`) — the **fetched** refs from Stage 1. Do **not** model-count from hunks (it drifts per host/model). If either ref was not fetched, skip the block and emit `EXEC_LINES:UNKNOWN` + `UNCOUNTED_FILES:1` so Stage 3c forces the full roster.
- **Task-scoped `mode:agent`** — compute signals from the attributed task `FILES`/`DIFF` bundle only, including task-owned full-addition files. Never count the entire base-to-working-tree diff. If any task file is degraded/unattributed or cannot be counted consistently, emit `EXEC_LINES:UNKNOWN` + `UNCOUNTED_FILES:1` so the full roster runs and the coverage limitation remains visible.

For every non-task scope, set `SKILL_DIR` to this Skill's runtime directory and run the facts helper through its portable Python wrapper:

```bash
SCOPE_ARGS=(--base "$DIFF_A")
[ -n "${DIFF_B:-}" ] && SCOPE_ARGS+=(--head "$DIFF_B")
bash "$SKILL_DIR/scripts/run-python.sh" "$SKILL_DIR/scripts/review-scope.py" "${SCOPE_ARGS[@]}"
```

Consume only its JSON facts (`status`, endpoints, `exec_lines`, `uncounted_files`, `changed_files`, path `signals`, test/agent-surface flags, fixed `docs/solutions` corpus presence, and `lite_eligible`). The helper does not select personas or decide semantic risk. A non-`complete` status, malformed output, invocation failure, or changed-file mismatch becomes `EXEC_LINES:UNKNOWN` plus `UNCOUNTED_FILES:1`; never reconstruct a favorable zero. Task-scoped mode continues to compute from its attributed bundle and uses the same fail-closed fields because the helper intentionally has no authority to reinterpret caller-owned task attribution.

Path facts use Git's NUL-separated output, preserving Chinese characters, tabs, newlines, and the real path of rename targets, and forbidding inference of paths from displayed escaped or curly-brace-wrapped rename text. `deleted_files` is a list of entire file deletions within the same diff scope, provided for use by consumers of `diff-scope.md` to verify survival; the existence of this list does not guarantee deletion safety. Binary or missing line counts are included in `uncounted_files` even if a code extension is present, and zero lines cannot be used to bypass complete review. Snapshots continue to use the existing v2 contracts, with task ownership and untracked file authorization boundaries remaining unchanged.

`EXEC_LINES` counts changed executable lines (added + removed, counted code extensions only — so a modified line counts as 2; the Stage 3c `<40` threshold is in add+delete units). `EXEC_LINES:UNKNOWN` means the base was unresolved — treat as non-trivial. `UNCOUNTED_FILES` is the count of changed files outside the code set (skill `.md`, JSON schemas, `.sh`, config, CI, lockfiles, unknown extensions) — **spec-first's own product surface is mostly uncounted, which is exactly why Stage 3c must fail closed on it.** The `SIGNALS` list is **path heuristics, not selection decisions**: Stage 3 still applies judgment and adds the matching conditional persona only when the runtime concern is real. Content-based risk (auth, payments, data mutation) is **not** path-derivable — read it from the diff in Stage 3 as before; it also disqualifies the Stage 3c fast path regardless of line count.

### Stage 1c: Dispatch gate and inline fallback

After scope/diff/task-context resolution, enforce the Phase 0 dispatch policy before profile derivation, persona loading, team announcements, validators, or cross-model work.

- If `worker_dispatch_authorization: missing`, select the bounded inline report-only path, set `status: degraded` and `coverage.dispatch_reason_code: dispatch_authorization_missing`.
- If authorization is present but confirmed current-session capability is missing, use the same path with `subagent_capability_missing`; if the probe is unavailable or cannot establish a unique eligible candidate, use `worker_capability_unproven`.
- On this path, continue through Stage 2 intent discovery, Stage 2b plan/task completeness context, and Stage 2b.1 applicable product-rule context when behavior is touched; then perform the inline pass, run the mandatory Stage 5e mutation check, and go to Stage 6. Skip Stage 2c, Stages 3/3b/3c, persona/validator/cross-model dispatch, and Stage 5/5b/5c. No persona prompt may be represented as independently executed.
- Reuse the Phase 0a Run ID/artifact-directory setup before synthesis even though no reviewer is dispatched. If the directory is unavailable, keep the complete result in band with `artifact_path: null` and `artifact_write_status: unavailable`.

Inline fallback output contract:

1. Inspect the entire resolved diff or attributed task bundle once with direct correctness, testing, project-standards, scope, and plan/task-completeness checks. For behavior-bearing changes, use Stage 2b.1's applicable rule slice and perform a bounded lookup of relevant `docs/solutions/` learnings, using root `CONCEPTS.md` for search terms if it exists at the reviewed source identity. Verify candidate learnings against current source before treating them as a rule or finding; if the reviewed revision or corpus is inaccessible, record the precise knowledge-coverage gap. This is inline research, not an executed learnings persona. Skip it for mechanical behavior-preserving changes.
2. Normalize every surviving issue directly into the final finding fields, assign stable `#` values in Stage 5 ordering, set `reviewers: ["inline-fallback"]`, and derive `actionable_findings` from the normal routing fields. Do not emit a preliminary fast-pass block or claim validation/cross-reviewer agreement.
3. Set `reviewers: ["inline-fallback"]`, `coverage.dispatch_reason_code` to the concrete fallback reason, and record independent/validator/cross-model coverage as not run. When no targeted command ran, use the Stage 5d `no-targeted-command-executed` evidence shape.
4. Return `status: degraded` and `verdict: Not ready` even when no issue is found; single-model bounded coverage cannot close merge readiness. In task mode also set `required_gate_eligible: false`.

Authorized serial repair handover. First, freeze and review the read-only report according to Stage 5e, retaining the facts of `degraded` status and the fact that independent validation was not performed. Only when in normal mode, the user explicitly requests local repair, the current scope is a verifiable local tree, and no scope drift is detected, shall the caller be returned with existing execution, or when entering `spec-debug` within the same session to continue authorized localization, local repair, and validation. Handover must include the approved version, scope, finding, direct evidence, and limitations; the executor shall first verify the current document and dirty overlap. Only transfer directly verifiable mechanical P2/P3 evidence independently validated; items requiring independent verification, involving permissions or public contracts, or with insufficient evidence remain blocked. `mode:agent`, read-only requests, and remote scope do not trigger repair. Fixes are addressed after review, without reversing reports, without claiming independent verification, and without automatic submission or release. Unable to proceed with execution when owner is retained and report explanation has not yet started.

The explicit Quick Review Short-Circuit is separate: when the user asked for a quick/light review and the harness has a built-in report-only reviewer, use that path as requested rather than labelling it a failed multi-agent run.
