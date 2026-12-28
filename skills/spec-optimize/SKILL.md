---
name: spec-optimize
description: "Run an isolated experiment loop to optimize a working system against a repeatable metric or LLM judge. Use when tuning configs, rankings, or prompts without an obvious fix. Not for bug fixes (spec-debug) or implementing known changes (spec-work)."
argument-hint: "[path to optimization spec YAML, or describe the optimization goal] [mode:measurement-only]"
---

# Iterative Optimization Loop

**Arguments:** `[path to optimization spec YAML, or describe the optimization goal] [mode:measurement-only]`

Run bounded iterative optimization against a repeatable metric or LLM judge; route out non-optimization bug reports (`spec-debug`) or settled implementation (`spec-work`) instead of absorbing them. Set `SKILL_DIR` inline to this loaded skill's directory on every shell command — a bare `scripts/<name>` path will not resolve from the workspace root.

## Contracts, Schemas & Gates

- **Specs & logs (single source of truth):** Validate the spec against **every** rule in the `validation_rules` section of `references/optimize-spec-schema.yaml` (do not rely on a remembered subset), including exclusive-resource serial execution, singleton-rubric requirements, and stopping criteria. Persist run state strictly under `.spec-first/workflows/spec-optimize/<spec-name>/` (`spec.yaml`, `experiment-log.yaml`, `strategy-digest.md`) per `references/experiment-log-schema.yaml`; workers write crash markers to `<worktree>/result.yaml` and never touch the authoritative log or branch history.
- **Admission gate:** Confirm `metric.primary.{type,name,direction}`, >=1 degenerate gate, harness command/plan, explicit `scope.mutable` / `scope.immutable`, `stopping.{max_iterations,max_hours,plateau_iterations}`, `execution.{mode,max_concurrent}`, and finite `metric.judge.max_total_cost_usd` (or explicit approval of uncapped judge spend). Start from `references/usage-guide.md` (`max_concurrent: 1`, `max_iterations: 4`, `max_hours: 1`, judge `sample_size: 10`, `batch_size: 5`, `max_total_cost_usd: 5`). Surface `execution.max_concurrent > 4`, `stopping.max_iterations > 30`, `stopping.max_hours > 4`, or uncapped judge spend before baseline.
- **`mode:measurement-only` (`references/measurement-only-calibration.md`):** When selected via token or `measurement.calibration.mode: measurement-only`, freeze `measurement-admission-input.json`, validate via `"<loaded-skill-dir>/scripts/measurement-admission.cjs" admit`, persist `admission_sha256`, run A/A before A/B, require `allow-ab` (`ab_allowed: true`), classify broken runs without synthetic scores, and emit only `measurement-calibration.yaml`. Never mutate arms/Skills, invoke `spec-write-skill`, or authorize commit/landing.
- **Dispatch & isolation boundary:** Record `worker_dispatch_authorization`, `capability_probe`, `worker_dispatch_capability`, `worker_context_isolation`, `worker_model_override`, `worker_bounded_parallelism`, and `worker_dispatch_outcome` before dispatching researchers, analysts, experimenters, Codex workers, or judges. Invocation, spec approval, or `execution.mode: parallel` never grants dispatch authority; missing authorization records `capability_probe: not_applicable` and `dispatch_authorization_missing` (confirmed absence: `subagent_capability_missing`; unclear schema: `worker_capability_unproven`) and runs serially. Isolated judges are mandatory for `judge` metrics — never score inline.

## Phase References And Workflow Sequence

1. **Persistence & checkpoints (`references/persistence.md`):** Write-then-read verify **CP-0..CP-5**. On resume, trust verified disk state over memory and re-enter any gate lacking visible authorization.
2. **Spec validation (`references/spec.md`):** Load or draft `.spec-first/workflows/spec-optimize/<spec-name>/spec.yaml`; use Quick Start defaults unless customized, and keep selection and holdout inputs disjoint (`decide.cjs` requires `next_measurement: holdout` when configured).
3. **Baseline & measurement (`references/measurement.md`):** Check dirty state, create `optimize/<spec-name>`, clear explicit `measurement_execution_authorization`. Apply the Quick Start defaults plus `stopping.plateau_iterations: 3` and `max_runner_up_merges_per_batch: 0` when confirming, establish baseline (`CP-1`), run parallelism/worktree checks, and get explicit gate approval before Phase 2.
4. **Experiment loop (`references/loop.md`):** Generate hypotheses (`CP-2`), run bounded worktree/Codex experiments, persist immediately (`CP-3`), decide eligibility via `decide.cjs`, cherry-pick disjoint winners only with commit authority, update digest (`CP-4`), and halt on stopping criteria.
5. **Wrap-up (`references/wrap-up.md`):** Confirm baseline-vs-final under the full protocol (plus holdout if set), finalize `CP-5`, write report, and enforce the Mechanical-apply bar (only confirmed, in-scope, reversible `suggested_fix` diffs covered by existing mutation authority; never commit/push from wrap-up).

## Runtime Context Exclusion

Ignore `.spec-first/audits/**`, `.spec-first/governance/**`, and generated host mirrors across all supported platforms: `.claude/`, `.codex/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/` (`opencode.json`/`opencode.jsonc`), `.zcode/`, `.pi/`, `.agents/skills/`, and `.agents/spec-first/agy/`. Treat `.spec-first/workflows/spec-optimize/**` as local scratch only.
