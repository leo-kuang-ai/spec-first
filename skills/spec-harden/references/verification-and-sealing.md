# Verification and Sealing

Use the entry for authority and the script header for flags and reason codes.

## Baseline

For packages pass `--routes <contract.json>` only to `scan --json`. `must_read` is hot and `on_demand` is cold. Sealing checks the route-contract hash and counts a newly entry-linked on-demand file as hot. Directory links are not expanded. `outside_repo` records a path only. Fix `unreadable_inputs` first. For an old schema or `baseline_route_measurement_stale`, preserve old artifacts, rescan the original with the same contract, and measure again.

For one prompt (.md, .mdc, .txt), `scan --prompt <file> --json` binds the entry and direct references. Use `--repo` and that entry as `--target-rel`. Test the caller input, consumed output and side effects, including empty or unavailable input.

## Preflight before probes

Stage edits and deletions in a complete copy. Keep routes, baseline and targets fixed.

For an explicit percentage use `--target 30` for a 30% reduction. Add `--enforce-target` for a required minimum. Otherwise omit both flags. For a requested net reduction check that the requested `hot_followed_*_delta` is negative. A zero delta passes the ratchet but saves nothing.

```bash
node "$HARDEN_IR" preflight --repo <candidate-copy> --baseline <baseline.json> --json
```

`static_ok` covers structure only. Check file lists, deltas, tier changes, warnings and separate project limits. Exit 1 means failed checks, 2 rejected input. Resolve failures before running probes.

## Comparison

```bash
node "$HARDEN_IR" bench --repo <dir> --target-rel <rel> --cand-dir <patch> \
  --baseline <baseline.json> --cmd '<label>::<cmd>' > <receipt.json>
```

- Arm A must match the baseline manifest, including referenced out-of-scope files and in-repository versus outside-repository identity. The patch contains only changed files and optional `.harden-deleted.json` with repository-relative files. Use real paths and avoid symlinks. For one file, replace `--cand-dir` with `--orig <orig.md> --cand <candidate.md>`.
- Run trusted commands only. Probes inherit the environment and linked `node_modules`. Probes receive `HARDEN_TARGET_FILE`, platform-delimited `HARDEN_TARGET_FILES`, `HARDEN_WORKSPACE`, `HARDEN_OUTPUT_DIR`, and optional `HARDEN_METRICS_FILE` containing `{"input_tokens":100,"turns":1}`. Exit `0` passes. Arm A exit `126` or `127` is `probe_not_runnable`.
- When authorized use `--cmd 'skill-up run <config> --output-dir "$HARDEN_OUTPUT_DIR"'`. Failed cases must exit non-zero. Require finite nonnegative `result.json` metrics across all cases. Match IDs, counts and prompts.
- Labels are case-insensitively unique. Each arm runs `--k 3` by default. Use `--k 1` first for expensive evals. Both arms must meet `--pass-threshold`, and B must not pass fewer times than A. `aa_control` measures noise only. Never overlay-exclude a ruler.

Keep existing checks in `bench`. A failed baseline stays `baseline_invalid`. Freeze separate defect cases, criteria and positive controls before drafting. Check real outputs and side effects on both arms. Bind task, judge and output hashes to `verified_receipt.arm_a.baseline_digest`, `files`, `deleted` and external dependencies. Recheck after each change.

## Repair and exceptions

For model or multi-file failures, inspect `--keep-outputs-dir` or `skill-up compare` and repair once. For a deterministic single-file failure, bisect with the same command and k value. Report `candidate_passed_on_retry` as fluctuation.

```bash
node "$HARDEN_IR" bisect --repo <dir> --target-rel <rel> --orig <orig.md> --cand <candidate.md> \
  --baseline <baseline.json> --cmd '<label>::<cmd>' --out <repaired.md> > <bisect.json>
```

- After success use the `--out` file as the candidate and pass `--bench-receipt <bisect.json>` for sealing.
- Exceptions require a counterexample review and authorization. Editing or deleting evals, tests, judge scripts, or affected Skill `assets/*.json` requires `--allow-eval-edits` and is at most `passed_with_modified_ruler`. Mixed changes run non-ruler changes against original rulers and require C to pass at least as often as A. Sealing then requires `--allow-modified-ruler`, plus `--allow-baseline-ruler-failure` when applicable.
- A pass-count regression requires `--allow-pass-regression` at both bench and sealing and is forbidden in bisect. Exceptions never bypass `--strict-pareto`.

## Sealing

Seal the copy then the delivered tree with matching evidence. Before writing or resuming compare original, current and candidate hashes including absent paths. Skip already applied edits. Stop conflicting writes and preserve the diff.

- Cover all changes and deletions including rulers and linked external files. Sealing recomputes verdicts from recorded runs. For `receipt_inconsistent` check raw logs and rerun with the original settings. Old bisect receipts without `baseline_suite` must be rerun.
- Under strict mode, missing candidate token or turn samples or mismatched case coverage yields `metrics_missing_on_candidate`, a null delta, and `unmeasured` efficiency. An increase from a zero baseline is also a regression.
- Hot ratios use estimated tokens (bytes for zero baseline tokens) including linked repo files outside scope. A positive `hot_followed_est_tokens_delta` or `hot_followed_byte_delta` is `ratchet_hot_bloat`. `hot_byte_delta` covers scanned scope only. Inspect all `tier_changes`.
- Report every `degraded` item, including `receipt_baseline_unbound`, `overlay_excluded`, and `external_ref_unbound`. Unbound content cannot count as savings. Link ordinary in-repository files, deliver omitted files in the patch, and rerun.
