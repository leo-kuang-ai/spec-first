---
name: autoresearch
description: "Autonomous iteration loop: modify, verify, keep/discard against any metric"
argument-hint: "[Goal: <text>] [Scope: <glob>] [Metric: <text>] [Verify: <cmd>] [Guard: <cmd>] [Iterations: N] [--evals]"
---

# Autoresearch Classic Loop Protocol

**Args (`$ARGUMENTS`):** `Goal:`, `Scope:`/`--scope`, `Metric:`, `Direction:` (`higher_is_better` default | `lower_is_better`), `Verify:` (cmd outputting a number), `Guard:` (optional must-pass cmd), `Iterations:`/`--iterations` (default `25`, or `unlimited`), `--evals`, `--evals-interval N`, `--chain <targets>`.

- **Missing required args (`Goal`/`Scope`/`Metric`/`Verify`):** Ask in one single batched `request_user_input` call. If all provided, skip directly to Preconditions.
- **Routing boundary:** For working-system tuning needing calibrated noise, multi-objective comparison, or held-out confirmation, prefer `spec-optimize`. This loop is an explicitly invoked lightweight runner.

## Preconditions, Safety & Candidate Ownership

1. Verify git repo (`git rev-parse --git-dir`), capture `HEAD`/index/untracked baseline, and check stale locks or detached `HEAD`. Preserve unrelated WIP (isolate only with authorization).
2. Screen `Verify` for `rm -rf`, fork bombs, `curl|sh`, embedded creds, or outbound writes; block unsafe commands. Run baseline `Guard` if configured.
3. **Immutable oracles & uncommitted candidates:** Verification commands, metric scripts, fixtures, and holdouts are immutable inputs. Keep candidates uncommitted by default; commit only through the owning workflow and `spec-git-landing` (`mode:commit-only`) with explicit authorization. Record exact candidate SHA or base identity + run-owned diff/hash before modifying; restore ONLY that exact delta on discard without overwriting later concurrent edits.

## Iteration 0 (Baseline)

1. Verify measurement rejects a cheap shortcut (empty/constant output or skipped work); if broken, stop and fix measurement in a separately identified run.
2. Run `Verify`, exclusively create a unique directory under `autoresearch/` (timestamp + random suffix), write header:
   `# metric_direction: {direction}\niteration\ttimestamp\tcommit\tmetric\tdelta\tguard\tguard-metric\tstatus\tdescription`
   and log iteration `0` (`baseline`, `delta: 0.0`).

## Loop & Checkpoints

Per iteration (`1..max_iterations`):
1. **Review:** Read tail of TSV + recent `git log --oneline -20` + last kept diff.
2. **Modify & capture:** Make ONE focused atomic edit; record recoverable run-owned delta (no premature stage/commit).
3. **Verify & Guard:** Compute `Verify` delta; if `Guard` is set and fails, restore ONLY the recorded candidate delta regardless of metric gain.
4. **Decide (`keep|discard|crash|no-op|hook-blocked|metric-error`):** Inspect actual behavior and diff before `keep` — reject gamed shortcuts (`discard`) even if `Guard` passes and log the blind spot without patching frozen metrics mid-run. Restore recorded delta cleanly on `discard`/`crash`/`metric-error`.
5. **Log:** Persist and read back raw output, exact predicate, baseline/candidate byte identity, and iteration ID alongside the TSV row before next change; resume reconciles existing identities before retrying.
6. **Eval checkpoint (`--evals`):** Interval = `floor(max_iterations / 3)` (min `1`; `10` if unbounded; override `--evals-interval N`). Print 5-line progress block; recommend early stop after 3 plateau checkpoints; write `evals-summary.md` at exit.

## Summary & Chain Handoff

Re-verify original baseline vs final candidate under the frozen protocol. Report iteration counts, kept/discarded totals, start/end metrics with units, and supported wins — omit invented percentages or zero-baseline ratios, disclose noise/holdout limits, scrub secrets/private paths, and never auto-publish.

Write `handoff.json` (`version: "2.1.0"`, `source: "loop"`, `status: COMPLETE|USER_INTERRUPT|BOUNDED|ERROR`, `results_tsv`, `findings`, `config`) and invoke downstream `--chain` targets (propagating `--evals`).
