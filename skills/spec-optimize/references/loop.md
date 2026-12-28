# Phase 2 & 3: Hypothesis Backlog & Experiment Loop

Keep selection diagnostics and holdout completely separated: holdout verifies selected candidates ONLY after selection (`next_measurement: holdout`) and must never enter hypotheses, worker prompts, strategy digests, or candidate ranking. Inline `SKILL_DIR` on every script command.

## Prompt / Skill Corpus Retuning Rule

When `scope.mutable` targets prompts or Skills, require a repeatable harness, immutable baseline checkout, pre-registered bar, and A/A noise floor before editing; separate "followed workflow" from "task passed", classify broken runs without synthetic scores, require separate authorized proposal vs defense contexts (block if either cannot run — never argue both sides inline), keep existing tests/contracts/enums intact, and record unreachable-phase limits.

## Phase 2: Hypothesis Generation (CP-2)

- Inspect `scope.mutable` (optionally with `references/agents/repo-research-analyst.md`, dispatching a generic subagent ONLY under the Dispatch boundary using run-local orientation + source digest check on resume).
- Record each opportunity upfront (failure theme or cost target, baseline/workload identity, expected range or `unknown`, assumptions, cheapest check, risk) without using holdout failures.
- Bulk-approve any new dependencies (`dep_status: approved | needs_approval`), then write and read back `hypothesis_backlog` in `experiment-log.yaml` (`CP-2`).

## Phase 3: Batch Loop, Execution, Decide & CP-3/CP-4

1. **Batch selection (`3.1`):** Filter `dep_status != needs_approval`; check remaining iterations, wall-time, and monetary caps before launch (if a required monetary cap is unbounded, stop paid work). Set `batch_size = 1` if `execution.mode: serial`, else `min(runnable, execution.max_concurrent)` only when the Dispatch boundary clears parallel dispatch.
2. **Isolate & mutate (`3.2`):**
   - Create isolated worktree with integer index `0..999` using `<loaded-skill-dir>/scripts/experiment-worktree.sh create "<spec_name>" <exp_index> "optimize/<spec_name>" <shared_files...>` (creates `.worktrees/optimize-<spec_name>-exp-<NNN>/`).
   - Fill `references/experiment-prompt-template.md` (`{recent_experiment_summaries}` = last 10 compact entries). Dispatch authorized worker subagent (queuing capacity backpressure errors) or run inline serially; for Codex backend, block inside `CODEX_SANDBOX` / `CODEX_SESSION_ID` / non-writable `.git`, fall back after 3 consecutive failures, and run `cat /tmp/optimize-exp-XXXXX.txt | codex exec --skip-git-repo-check - 2>&1`.
3. **Measure, Decide & Persist Immediately (`3.3`, `CP-3`):**
   - In `ladder` mode with smoke configured, run authorized smoke first (fail -> `degenerate`); run `<loaded-skill-dir>/scripts/measure.sh "<measurement.command>" <timeout_seconds> "<worktree_path>/<measurement.working_directory or .>"` (setting pre-authorized `SPEC_OPTIMIZE_CENSOR_AFTER` ONLY when all required objectives are already hopeless; exit `125` + `SPEC_OPTIMIZE_CENSORED:` = `censored`, `124` = `timeout`, other malformed/nonzero = `error`).
   - Immediately write `<worktree>/result.yaml` raw metrics marker; evaluate `metric.degenerate_gates` (failure -> `degenerate`, skip judge).
   - If `type: judge` and gates pass: use `references/judge-prompt-template.md` across isolated authorized judges ONLY (`error` if unavailable — never score inline); aggregate `metric.judge.scoring.primary` + `scoring.secondary` + `singleton_sample`.
   - Run `"$NODE" "<loaded-skill-dir>/scripts/decide.cjs" "<payload.json>"` with full nested spec and ordered `{aggregate, samples}` snapshots. Keep repeating requested ladder/repeat samples while `next_measurement` != `none` (`promising` or `measured` on the same entry). On `next_measurement: holdout`, run authorized disjoint `holdout: {baseline, candidate}` verification before final integration.
   - Write and read back `experiment-log.yaml` (`CP-3` + `comparisons` entry) immediately before the next experiment. Do NOT assign `kept` / `runner_up_kept` until actually integrated on `optimize/<spec-name>`.
4. **Evaluate Batch & Cleanup (`3.4`):** Verify combined diff avoids shortcuts/data leaks, rank eligible candidates by `decide.cjs` `rank_score` (selection-only), integrate winner ONLY with explicit commit/integration authority (`optimize(<spec-name>): <hypothesis description>`), then cherry-pick file-disjoint runners-up up to `max_runner_up_merges_per_batch` re-running fresh full decide comparisons (`runner_up_kept` / `runner_up_reverted`). Mark remaining eligible unintegrated as `not_selected`, deferred as `deferred_needs_approval`, and clean non-kept worktrees via `<loaded-skill-dir>/scripts/experiment-worktree.sh cleanup "<spec_name>" <exp_index>` (never use `remove`; append `--discard` only with explicit deletion authorization after preserving evidence).
5. **CP-4 & Stopping (`3.5–3.6`):** Re-read `experiment-log.yaml`, finalize outcomes (`kept`, `reverted`, `not_selected`, `inconclusive`, `censored`, `degenerate`, `error`, `deferred_needs_approval`, `runner_up_kept`, `runner_up_reverted`), update `best`, write & read back `strategy-digest.md` + updated backlog (`CP-4`), and stop when any stopping criterion holds (`stopping.target_reached` for ALL required targets via `decide.cjs`, `max_iterations`, `max_hours`, `max_total_cost_usd`, `plateau_iterations`, manual stop, or empty/blocked runnable backlog).
