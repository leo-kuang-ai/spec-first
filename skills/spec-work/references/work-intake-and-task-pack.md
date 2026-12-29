# Work Intake And Task Pack

Loaded only when Phase 0 identifies local Markdown `type: task-pack` (optional derived index for one authoritative `source_plan` — never a second plan, progress DB, approval, or lifecycle owner; never reimplement `src/cli/task-pack.js` or mutate task-pack `status`). Invalid, stale, wrong-chain, missing-source, ambiguous, semantically inadequate, or drifted packs halt with [Failure Handoff](#failure-handoff).

## 1. Lock Roots & CLI Validation

Resolve one existing `artifact_root` holding task pack + `source_plan` (parent workspaces require explicit `artifact_root` + mutation `target_repo` or per-task repo scope; `--repo` never selects mutation `target_repo`). Reconcile `execution_focus[].resolved_target_repo` with authorized `target_repo`/Git identity (changed target/link -> revalidate; missing target in parent workspace blocks).
```text
spec-first tasks validate <task-pack-path> --repo <artifact-root> --json
spec-first tasks hash <source-plan-path> --repo <artifact-root> --json
```
- **Non-active source (`task-pack-source-plan-non-active` / `tasks-source-plan-non-active`):** If user explicitly asks to complete it, keep receipt + old pack untouched and hand verified in-root `source_plan` to `spec-plan` Phase 0.1 (re-validate from § 1 on successor). Other errors halt via Failure Handoff without inferring paths.
- **Required receipt:** exit 0, `schema_version: task-pack-validation/v1`, `identity_basis: source-plan-path+body-hash`, `deterministic_handoff: true`, `task_pack_validity: valid`, matching `artifact_root` (`repo_root` alias), artifact-root-relative POSIX `source_plan.path`, `validation.source_plan_hash: matched`, `validation.task_pack_contract: valid`, matching `tasks hash`. Keep `validation.spec_id: missing` as `task-pack-spec-id-trace-missing`; reject `mismatch`.
- **Pin run-local facts (never edit pack):** `validation_receipt`, `task_pack_digest` (`sha256:` raw bytes), `source_plan_hash`, `source_plan`, `artifact_root`, `work_run_base` (`HEAD` SHA pre-mutation).

## 2. Source-Plan Replay, Semantic-Fit, And Tracker

- **Intake replay:** Re-read live `source_plan` metadata/shape under Phase 0 rules (`implementation-ready` + `execution: code` or eligible legacy code; fail closed on invalid unified metadata). Read via section map (`Goal Capsule`, Requirements, `Scope Boundaries`/non-goals, plan-wide permission/state-transition/exception invariants, governing Key Decisions `Governs R`, cited KTDs, `Verification Contract`, `Definition of Done`, active wave units; carry global constraints into packets even if omitted by Task Cards).
- **Semantic-fit:** Valid `source_unit`/`requirement_refs`, union covers required units (or explicit defer/non-goal), `files`/`expected_side_effects` fit scope/non-goals/KTD/ownership, `execution_waves` honor dependencies/contention, `stop_if`/`test_focus`/`done_signal`/`review_gate`/`review_focus` adequate, zero invented acceptance/contract/architecture/provider/truth/repo scope. Pack gaps -> `spec-plan mode:tasks`; plan gaps -> `spec-plan`.
- **Tracker:** Derive solely from `validation_receipt.task_pack.contract.tasks` + `execution_waves` wave-by-wave (carry full task fields — `context_refs`, `notes`, `risk_note`, plan-wide constraints + headings, reconciled proof-test/seam/settled/external refs; `execution_focus` is lossy). Close on `done_signal` + focused checks.

## 3. Drift, `stop_if`, File Facts, And Required Task Review

- **Drift (pre-task & pre-review):** Reverify `task_pack_digest`, `source_plan_hash`, live metadata/readiness, live lifecycle `status` (non-active invalidates; explicit user completion -> `spec-plan` Phase 0.1 without rebinding pins), and `artifact_root`/paths. Mismatch halts task + dependents (`task-pack-digest-drift`, `source-plan-hash-drift`, `source-plan-intake-drift`, root/path drift). Never patch receipts.
- **`stop_if`:** Check pre-mutation, on new evidence, and pre-close; halt task + dependents -> `spec-plan` (`mode:tasks`) (no replacement tasks). Start dependents only after checks + required review close.
- **File facts (`spec-code-review-task-context/v1`):** Record pre-task dirty/untracked paths + base (`work_run_base:<path>`/`absent`) and pre-task SHA-256 for declared files, expected side effects, and necessary discovered files. Post-checks, build `spec-code-review-task-context/v1` (`task_pack_digest`, `source_plan`, `work_run_base`, live `source_plan_section_titles` [path + headings only; reviewer re-reads live plan or falls back to `diff-only`], `pre_task_dirty_files`, `pre_task_untracked_files`, `pre_task_file_facts`, `task_delta_files` with hashes, `task_owned_untracked_files`). Scope-changing new files halt for regen.
- **Required review (`review_gate: required`):** Run focused checks then `spec-code-review mode:agent base:<work-run-base> plan:<source-plan> task-pack:<task-pack-path> task:<task_id> task-context:<path>`. Close only on `status: complete`, `required_gate_eligible: true`, all files `exact-file`/`cumulative-file`/`mixed`, zero P0/P1 or design-decision findings (`failed`/`degraded`/`task_diff_isolation: degraded`/drift/missing files block). Fix eligible items via `references/review-findings-followup.md`, rerun checks, refresh context, max **2 rounds** (round-2 blockers stop; P2/P3 -> final Residual Work Gate; final full-branch review still runs). Suggest `spec-plan mode:tasks` <=1x for complex direct plans. Pack stays `status: derived`; standalone updates only eligible `source_plan`; Return-to-Caller mutates neither.

## Failure Handoff

```yaml
input: <task-pack path>
reason_code: <CLI or intake reason>
validation_command: spec-first tasks validate <task-pack-path> --repo <artifact-root> --json
task_pack: <path>
source_plan: <resolved path or null>
artifact_root: <root or null>
target_repo: <mutation repo or null>
next_action: rerun-validation | spec-plan mode:tasks <source-plan> | spec-plan <source-plan> | stop
limitations: []
```
