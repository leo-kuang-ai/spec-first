# Verification, Repair, and Sealing Contract

**Trigger:** Read this reference whenever planning concrete `bench`/`skill-up` probe commands, using `--routes`, running `bench`, `bisect`, or `verify`, or handling `--cand-dir`, ruler edits, non-zero exit codes, or any `--allow-*` escape hatch.
**Purpose:** Supplies the CLI mechanics, probe contract, reason codes, third-arm ruler checks, sealing invariants, and ratchet accounting for `scripts/harden-ir.cjs` (`harden-ir.v6.7`). Top-level mode boundaries, pause gates, and hard exits remain owned by `SKILL.md`.
**Fallback if unread:** Stay in read-only analysis; do not execute `bench`, `bisect`, or `verify`, and do not invoke any `--allow-*` escape hatch.

## 1. Scan Reference Resolution, Scope, and `--routes`

- **Default scope (`scan`, `verify`, `audit-gen`):** `AGENTS.md`, `CLAUDE.md`, and `skills`; `--preset generic` adds `.cursor/rules`.
- **Reference parsing:** Entry references are resolved from Markdown links, backtick paths, and plain-text path directives. Directory links are not expanded.
- **External & non-file references:** Out-of-scope repository files appear in `external_entry_refs`; existing non-regular targets (such as directories) appear in `entry_non_file_links`. References resolving outside the repository are recorded as path-only (`outside_repo`) with no contents, size, or hash read or bound.
- **Declared routes (`--routes <contract.json>`):** Supported on `scan` only (keyed by `routes.<skill>.<route>`). Declared `must_read` files count as hot and declared `on_demand` files count as cold regardless of Markdown links. At sealing, a declared `on_demand` file that becomes newly linked from the entry counts as hot (`declared_on_demand_newly_entry_linked`), and sealing verifies the recorded contract hash (`routes_contract_changed`).
- **Stale or unsupported artifacts:** If `verify`, `bench`, or `bisect` reports `baseline_schema_unsupported`, `receipt_schema_unsupported`, or `baseline_route_measurement_stale`, rescan the original working tree with `scan --json` (and the original `--routes` contract) and rerun measurement. Keep old artifacts intact.

## 2. Probe Workspace and Generated-Path Boundaries

- Every probe runs with `cwd` set to a sanitized temporary workspace copy (no runtime mirrors, `.git`, or generated outputs; overlay writes stay inside that copy).
- Environment variables provided to every probe:
  - `HARDEN_TARGET_FILE`: the file under compression (`probe_target_rel`).
  - `HARDEN_TARGET_FILES`: all touched files present in that arm, joined by the platform path delimiter.
  - `HARDEN_WORKSPACE`: path to the temporary workspace copy.
  - `HARDEN_OUTPUT_DIR`: per-run output directory.
  - `HARDEN_METRICS_FILE`: optional JSON file where the probe writes `{ "input_tokens": number, "turns": number }`.
- Exit code `0` passes. Arm A exiting `126` or `127` reports `probe_not_runnable`, not a candidate failure.
- Use trusted repositories and commands only: probes inherit the process environment and `--repo` symlinks `node_modules`.
- The `regular-files-minus-generated/v3` inventory excludes repo-root build outputs and caches (such as `dist/`, `build/`, `.next/`, `coverage/`, `.cache/`, `out/`, `.pyc`, `__pycache__/`, `.DS_Store`; see script header), while keeping nested source directories with the same names.
- Explicit generated entry references, rulers, or probe targets are rejected as `generated_input_excluded`. Generated paths in candidate files or `.harden-deleted.json` are rejected as `generated_path_in_patch`.

## 3. Benchmarking (`bench`)

```bash
node "$HARDEN_IR" bench --repo <dir> --target-rel <rel> --cand-dir <patch> \
  --baseline <baseline.json> --cmd '<label>::<cmd>' > <receipt.json>
```

- 单文件对照用 `--orig <orig.md> --cand <candidate.md>` 替换 `--cand-dir <patch>`。
- **Baseline identity binding:** Always pass `--baseline`. Before any probe runs, arm A must match the scanned baseline (`baseline_identity_mismatch`), including still-referenced out-of-scope inputs and transitions between in-repo and `outside_repo` at the same path. `arm_a.baseline_digest` binds the scanned manifest, not dependencies outside it; sealing against a different manifest fails (`baseline_manifest_mismatch`).
- **Multi-file patch mode (`--cand-dir`):** Place only changed files and an optional `.harden-deleted.json` (JSON array of repo-relative file paths) inside `--cand-dir`. Pre-probe rejections:
  - `deletion_target_not_file`: directory path in `.harden-deleted.json`.
  - `path_traversal_blocked`: escaping or invalid relative path.
  - `protected_path_in_patch`: runtime mirror or dependency path.
  - `cand_entry_not_file`: symlink or unreadable entry in `--cand-dir`.
  - `symlink_target_in_patch`: candidate target or ancestor path inside the repository is a symlink (edit the canonical path directly; symlinks resolving to rulers without `--allow-eval-edits` fail with `ruler_tampering_blocked`).
- **Probe target selection in patch mode:** `probe_target_rel` uses `--target-rel` if present in arm A, else the touched entry, else the first touched file present.
- **Repetitions and thresholds:** `--k 3` (default) runs each command three times per arm; start expensive LLM evals at `--k 1` (single-run mode skips cross-run input digest checks). Each arm must meet `--pass-threshold` (default `--k`); a candidate passing fewer times than baseline is still `regressed` unless `--allow-pass-regression` is passed (while still meeting `--pass-threshold`, yielding `passed_with_pass_regression`) and repeated at sealing.
- **Labels and exclusions:** Probe labels (`[label::]` or default `probe-<n>`) must be unique ignoring case (`invalid_arguments`, zero probes). `--overlay-exclude <p1,p2>` normalizes `dir/` to `dir`; an exclusion covering a ruler fails with `overlay_exclude_hits_ruler`, while non-ruler exclusions are recorded and surface as `overlay_excluded` at sealing.
- **Same-version control:** Identical files with no deletions require `--baseline` and emit `aa_control` (measures noise only, not equivalence). An unchanged entry paired with deletions is a normal A/B run.

## 4. Rulers, Third-Arm Check, and Unreadable Inputs

- **Rulers:** Evals, tests, judge scripts, and any touched skill's `assets/*.json` are rulers.
- Editing or deleting a ruler requires `--allow-eval-edits` (subject to the body's `--allow-*` pause and counterexample gate); otherwise `bench` and `bisect` reject with `ruler_tampering_blocked`. With `--allow-eval-edits`, the run can pass at most as `passed_with_modified_ruler`.
- When a candidate changes both rulers and non-rulers, arm C automatically runs the non-ruler changes against the baseline rulers and must match or exceed arm A's pass count regardless of efficiency gains. A failure (`baseline_ruler_failed`) requires both `--allow-modified-ruler` and `--allow-baseline-ruler-failure` at sealing.
- **Unreadable inputs:** `scan` records unreadable inputs in `unreadable_inputs`. `bench` and `bisect` reject them before running probes; `verify` also checks explicit `--ruler-paths` roots. A baseline recording unreadable inputs (`baseline_unreadable_inputs`) requires fixing the input and running a fresh `scan --json`.

## 5. `skill-up` 评测

- 已安装并配置时用 `--cmd 'skill-up run <config> --output-dir "$HARDEN_OUTPUT_DIR"'`。失败用例须返回非零。缺工具或配置时按入口确认安装或回退，报告缺测。
- `result.json` 只取成本指标。`input_tokens`、`turns` 各须全题有限非负。逐次比对 `case_id` 及重复次数，覆盖不符记 `unmeasured`，`--strict-pareto` 报 `metrics_missing_on_candidate`。缺编号时另核对题面。

## 6. 诊断与二分修复

- 模型评测或多文件失败查 `--keep-outputs-dir <dir>` 或 `skill-up compare`，至多定向修复一次。
- 确定性单文件失败时保留原版在位，沿用原探针、阈值和 `--k`。分段筛查各跑一次，首尾完整检查各跑 k 次。

```bash
node "$HARDEN_IR" bisect --repo <dir> --target-rel <rel> --orig <orig.md> --cand <candidate.md> \
  --baseline <baseline.json> --cmd '<label>::<cmd>' --out <repaired.md> > <bisect.json>
```

- 二分成功后应用 `--out` 修复稿，封存传 `--bench-receipt <bisect.json>`。`candidate_passed_on_retry` 仍须报告波动。
- 标签、`--overlay-exclude` 和不可读输入同 `bench`。基线含标尺时须带 `--repo`。`bisect` 拒绝 `--allow-pass-regression`，获批后改用 `bench`，封存须重复例外参数。例外均不能绕过 `--strict-pareto`。

## 7. Sealing (`verify --tier 0 --ratchet`) and Escape Hatches

```bash
node "$HARDEN_IR" verify --tier 0 --baseline <baseline.json> \
  --bench-receipt <receipt.json> --ratchet [--target <pct>] [--enforce-target] --json
```

- **Explicit targets:** Pass `--target <pct>` to compare against an explicit user target; add `--enforce-target` only when failing that target should exit `1` (`target_not_met`).
- **Coverage checks:** Every change and deletion since the baseline across `files`, `deleted`, and `ruler_hashes`—including changed out-of-scope files still referenced by the entry—must be covered by the receipt (`receipt_uncovered_changes`). A required baseline file that no longer resolves to a regular file fails with `dangling_must_read`. Working-tree differences without a receipt fail with `bench_receipt_missing`.
- **Per-run recomputation:** Sealing recomputes arm summaries, top verdict, and `bisect` final checks from per-run records:
  - Receipts must include a boolean `strict_pareto` and a finite, non-negative `pareto_tolerance_pct`; missing or invalid settings fail with `receipt_inconsistent`.
  - Under `--strict-pareto`, fewer valid candidate `input_tokens` or `turns` samples than baseline fails with `metrics_missing_on_candidate` (null delta, `context_efficiency: "unmeasured"`). A positive increase from a zero baseline is also a regression with a null percentage delta because the ratio is undefined.
  - Each run's `passed` flag must agree with `exit_code` and `spawn_error` (`receipt_inconsistent`).
  - Third-arm summaries must match recomputed labels, verdicts, and A/C pass counts (`receipt_inconsistent`); missing required third-arm records fail with `baseline_ruler_check_missing`.
  - Old `bisect` receipts lacking original `baseline_suite` probe results cannot seal; rerun `bisect`.
- **Unsigned receipt boundary:** Sealing verifies internal consistency, not provenance, and does not rerun probes. Pass only the untouched receipt generated by the current run.
- **Self-exclusion:** The baseline and receipt files may live inside the scanned scope without counting as uncovered changes.
- **Escape hatches and `degraded`:**
  - All `--allow-*` flags (`--allow-eval-edits` at `bench`/`bisect`, plus `--allow-modified-ruler`, `--allow-baseline-ruler-failure`, and `--allow-pass-regression` at sealing) are reserved for audited Code-Before-Cut or noisy-LLM exceptions under the body's pause and counterexample gate. Accepted sealing exceptions are recorded in `degraded`.
  - `degraded` also records `receipt_baseline_unbound` (no `--baseline` passed at measurement), `overlay_excluded`, and `external_ref_unbound` (a new out-of-scope reference not bound by the baseline or receipt, or a new non-file entry target). To clear `external_ref_unbound`, link directly to an in-repo regular file, deliver omitted files via `--cand-dir`, and rerun `bench`.
  - Never treat degraded or unbound scope as verified.

## 8. Hot-Path Ratio and `--ratchet` Accounting

- Warning lines show only the first 10 `tier_changes` rows and emit `tier_changes_truncated` when rows are omitted; read the full JSON `tier_changes` array for closeout.
- The hot compression ratio uses estimated tokens (binary files contribute `0` tokens), falling back to bytes only when baseline tokens are zero.
- `--ratchet` rejects any net followed token or byte growth (`ratchet_hot_bloat`), counting newly linked and already linked out-of-scope repository files on whichever side references them.
- Key fields: `hot_followed_est_tokens_delta`, `hot_followed_byte_delta`, `hot_external_pre_referenced_delta` / `external_ref_size_changed` (when a previously linked external file grew), and `hot_byte_delta` (scanned scope only).
- Non-file links and `outside_repo` references contribute zero bytes and zero tokens; never count unbound content as savings.
