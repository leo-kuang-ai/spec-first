# Phase 4: Wrap-Up, Verification Report, and Worktree Cleanup

Close the optimization run after confirming baseline-vs-final under the full protocol. Inline `SKILL_DIR` on script commands.

## Summary & Final Confirmation

1. Surface `deferred_needs_approval` hypotheses for approve/skip/save.
2. Run a fresh comparison of original baseline vs final integrated source under the full protocol (plus holdout if configured; label `unconfirmed` if unavailable/unrun), reporting every required objective with units, absolute deltas (percentages only on nonzero ratio scales; ordinal points for judge), and exact counts (`Kept` incl. `runner_up_kept`, `Reverted`, `Not selected`, `Inconclusive`, `Censored`, `Degenerate`, `Errors`, `Deferred`) plus `judge_cost`.
3. Preserve branch `optimize/<spec-name>` and `.spec-first/workflows/spec-optimize/<spec-name>/experiment-log.yaml`; write & read back local summary report at `docs/optimize/<spec-name>-report.md` (repo-relative refs, opaque run IDs, no secrets/private paths).

## Post-Completion Options & Mechanical-Apply Bar

Present once via the host's blocking question tool: (1) `spec-code-review` on cumulative branch diff (**Mechanical-apply bar:** apply ONLY confirmed in-scope findings with clear reversible `suggested_fix` under existing mutation authority, re-testing and re-running final baseline comparison after any source edit; never commit/push here), (2) `spec-compound`, (3) PR, (4) Continue Phase 3 (re-read state, do NOT finalize `CP-5`), or (5) Done.

## CP-5 Finalization & Worktree Cleanup

When exiting Phase 3 permanently, write and read back final `experiment-log.yaml` (`CP-5`), optionally remove derived `.spec-first/workflows/spec-optimize/<spec-name>/strategy-digest.md` while keeping `experiment-log.yaml`, and clean owned worktrees cleanly:
```bash
bash "$SKILL_DIR/scripts/experiment-worktree.sh" cleanup-all "<spec-name>"
```
Use `cleanup [--discard] <spec-name> <exp_index>` or `cleanup-all [--discard] <spec-name>` ONLY after `CP-5` preservation and explicit deletion authorization (never bypass ownership checks with `rm -rf` on unknown directories).
