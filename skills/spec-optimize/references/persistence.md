# Persistence, Checkpoints (CP-0..CP-5), and Resume

Durable workflow state lives strictly under `.spec-first/workflows/spec-optimize/<spec-name>/` (`references/experiment-log-schema.yaml`), NOT in chat memory. Ignore generated host mirrors across all 9 supported platforms (`.claude/`, `.codex/`, `.cursor/`, `.kiro/`, `.qoder/`, `.opencode/`, `opencode.json`/`opencode.jsonc`, `.zcode/`, `.pi/`, `.agents/skills/`, `.agents/spec-first/agy/`).

## Run Files & Checkpoints (Write-Then-Read Verified)

| Checkpoint | Required Files Under `.spec-first/workflows/spec-optimize/<spec-name>/` | When |
|---|---|---|
| `CP-0` | `spec.yaml` (frozen once `hypothesis_backlog` or `experiments` is non-empty) | Phase 0 approval |
| `CP-1` | `experiment-log.yaml` (`spec`, `run_id`, `started_at`, `baseline`, `experiments: []`, `best`, optional `hypothesis_backlog`) | Phase 1 baseline |
| `CP-2` | `experiment-log.yaml` (`hypothesis_backlog`) | Phase 2 hypotheses |
| `CP-3` | `<worktree>/result.yaml` marker, then `experiment-log.yaml` (one entry per experiment updated on ladder samples) | Immediately after EACH measurement |
| `CP-4` | `experiment-log.yaml` (batch outcomes + `best` + updated backlog) and derived `strategy-digest.md` | After each batch |
| `CP-5` | `experiment-log.yaml` (finalized state) | Wrap-up exit (skip if continuing Phase 3) |

- Write-then-read verify every checkpoint before presenting tables or starting the next experiment (retry once; alert user on repeated failure).
- Record `comparisons` provenance entries per distinct `(reference, candidate, workload, rubric, protocol)` pairing using exact source revisions/digests (`HEAD` alone is ambiguous for uncommitted trees); keep standalone, integrated, runner-up, and holdout records separate, plus actual authorization provenance and caps.

## Resume Protocol

1. Read `experiment-log.yaml` from disk and scan `.worktrees/optimize-<spec-name>-exp-*/result.yaml` for unlogged measurements; merge extra samples by experiment + measured source identity without duplicating hypotheses or mixing source snapshots.
2. Skip only work proven complete on disk; re-enter any gate lacking visible user/upstream authorization covering the unchanged scope (never treat `CP-1` or iteration numbers as baseline approval).
3. Adjust `spec.yaml` ONLY while `hypothesis_backlog` and `experiments` are both empty (rerunning Phase 1); protocol changes afterward require a new run preserving prior evidence.
