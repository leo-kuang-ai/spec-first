---
name: autoresearch:fix
description: "Crush errors one-by-one until zero remain: tests, types, lint, build"
argument-hint: "[Target: <cmd>] [Scope: <glob>] [Guard: <cmd>] [Iterations: N] [--evals] [--from-debug]"
---

# Autoresearch Fix Protocol

**Args (`$ARGUMENTS`):** `Target:`/`--target`, `Scope:`/`--scope`, `Guard:`/`--guard`, `Iterations:`/`--iterations` (default `20` or `unlimited`), `--from-debug`, `--category` (`test|type|lint|build`), `--evals`, `--evals-interval N`, `--chain`.

If `Target` and `Scope` are missing, scan tests/types/lint/build and batch-confirm via `request_user_input` (with `--from-debug`, read prior `handoff.json`).

## Preconditions, Ownership & Baseline

Check git repo, clean working tree, no locks/detached `HEAD` (preserve existing WIP), and follow `autoresearch.md` Candidate and Git Ownership rules. Run `Target` to establish iteration `0` error count (`lower_is_better`) in `autoresearch/fix-{YYMMDD}-{HHMM}/` with TSV header:
`# metric_direction: lower_is_better`
`iteration\ttimestamp\terror_type\terror_fixed\tcommit\tmetric\tdelta\tguard\tstatus\tdescription`.

## Fix Loop & Handoff

1. Re-run `Target`; stop (`SUCCESS`) when error count hits `0`.
2. Prioritize `crash/fatal -> test -> type -> lint -> warning` (single-file easiest first), fix ONE atomic error, and record recoverable delta without premature commit (commit only via owning workflow + `spec-git-landing` `mode:commit-only` when authorized).
3. Verify `Target` reduction (`>= 1`) and `Guard` pass; classify `keep`, `keep (reworked)`, `discard`, `crash`, `hook-blocked`, or `metric-error`, restoring only the recorded candidate delta on failure.
4. Support `--evals` checkpoints and print final fixed/remaining breakdown.
5. Write `handoff.json` (`version: "2.1.0"`, `source: "fix"`, `status`, `results_tsv`, `findings`, `config`) with strict `unresolved_count` (integer) and `untested_gaps` (string array) before invoking `--chain`.
