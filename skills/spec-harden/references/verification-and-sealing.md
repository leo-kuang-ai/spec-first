# Verification and Sealing

Use `skills/spec-harden/SKILL.md` for authority boundaries and the usage header in `skills/spec-harden/scripts/harden-ir.cjs` for the exact flag catalog and reason codes. Inline the script path (`skills/spec-harden/scripts/harden-ir.cjs`) on each command rather than relying on shell variables persisting across tool calls.

## 1. Workspace Isolation & Baseline (`workspace-init`, `scan`)

Create an isolated git worktree under `.worktrees/<slug>` (branch `harden/<slug>`) with a co-located `.harden/` artifacts directory before editing (non-git repos automatically fall back to `tmp_fallback` and record `worktree_unavailable_tmp_fallback` in `degraded`; existing linked worktrees are reused without nesting). Both `.worktrees/` and `.harden/` are excluded from scans and probe overlays:

```bash
node skills/spec-harden/scripts/harden-ir.cjs workspace-init \
  --repo <dir> --scope <paths> --json
```

Declare `--goal slimming|quality_repair|combined` when scanning and save the baseline to `<worktree>/.harden/baseline.json`. Baseline, bench/bisect receipt, and verify result must carry the same `optimization_goal`.

```bash
node skills/spec-harden/scripts/harden-ir.cjs scan \
  --repo <dir> --scope <paths> \
  --routes <contract.json> --goal <goal> --json > <worktree>/.harden/baseline.json
```

- Pass `--routes <contract.json>` only to `scan --json`; `preflight` and `verify` reuse and hash-check the recorded route contract. `must_read` files are hot; `on_demand` files are cold unless newly linked from an entry or grown positively under `--routes`.
- `scan` also emits `activation_index` (frontmatter `description` tokens/chars, trigger/exclusion signals, and sibling skill route-collision warnings).
- For a single direct agent prompt (`.md`, `.mdc`, `.txt`), use `--prompt <repo-relative-file> --json` and pass that file as `--target-rel` in `bench`/`bisect`.
- Directory links are not expanded; `outside_repo` records paths only. Resolve `unreadable_inputs` before proceeding. On `baseline_route_measurement_stale` or an outdated schema, preserve old artifacts and rescan the unmodified original with the same route contract.

## 2. Preflight and Patch Staging (`preflight`, `stage-patch`)

Edit inside the created worktree (`.worktrees/<slug>`), keeping routes, baseline, and targets fixed.

```bash
node skills/spec-harden/scripts/harden-ir.cjs preflight \
  --repo <worktree> --baseline <worktree>/.harden/baseline.json \
  --ratchet-on hot|total|both --check-projections --json
```

- `--check-projections` runs a read-only multi-host projection dry-run across supported adapters (`transformSkillContent` across all non-eval Skill Markdown files including `SKILL.md` and `references/`, plus `transformAgentContent` for `references/agents/*.md`), flagging unresolved `<this-skill-dir>` paths or frontmatter hints dropped by host adapters (e.g., Cursor stripping `argument-hint`) unless mirrored in the body.
- Both `preflight` and `verify` emit `total_package_bytes`, `total_package_byte_delta`, `total_package_compression_ratio_pct`, and `per_surface_deltas` (computed over `files + code_files`; `evals/` ruler byte totals are reported in `audit-gen.package_summary`) alongside hot-context metrics so prompt slimming and script/test sinking are reported separately. Pass `--ratchet-on both` to guard both hot context and total Markdown prose bytes during preflight and sealing (non-Markdown `scripts/`/`assets/` growth from L0–L2 sinking is surfaced in `total_package_byte_delta` and `per_surface_deltas` rather than blocked by the prose ratchet).
- For an explicit reduction target, pass `--target 30` (30% reduction) and `--enforce-target` when mandatory. `--enforce-target` requires an explicit `--target`. For a net-reduction goal, verify the relevant `hot_followed_*_delta` is strictly negative (zero delta passes the ratchet without saving context).
- Under `slimming` or `combined`, both newly entry-linked `on_demand` files and positive byte growth in already-entry-linked `on_demand` files trigger `ratchet_hot_bloat`.
- To retire a protected anchor intentionally (e.g., Bitter Lesson ablation after counterexample review and user approval), pass `--allow-anchor-retirement` to `preflight` and `verify`. Approved retirements are recorded in `retired_anchors` and surfaced in `degraded` (`anchor_retirement_approved`).
- `static_ok` covers structure only (exit `1` = failed checks, exit `2` = rejected input). Resolve all failures before running costly probes.

Materialize a deterministic patch directory (changed files plus `.harden-deleted.json`) directly from the baseline and candidate copy instead of assembling it manually:

```bash
node skills/spec-harden/scripts/harden-ir.cjs stage-patch \
  --repo <dir> --staged <worktree> \
  --baseline <worktree>/.harden/baseline.json \
  --out-dir <worktree>/.harden/patch --json
```

## 3. Isolated A/B Comparison (`bench`)

```bash
node skills/spec-harden/scripts/harden-ir.cjs bench \
  --repo <dir> --cand-dir <worktree>/.harden/patch \
  --baseline <worktree>/.harden/baseline.json \
  --cmd 'protect::<protection-command>' \
  --defect-cmd 'fix::<red-to-green-defect-command>' \
  --json > <worktree>/.harden/receipt.json
```

- **Protection vs Defect Probes:**
  - `--cmd '<label>::<cmd>'` runs protection checks (`expect: 'preserve'`). Both Arm A and Arm B must meet `--pass-threshold`, and Arm B must not pass fewer times than Arm A. A failing Arm A stays `baseline_invalid`.
  - `--defect-cmd '<label>::<cmd>'` runs predeclared red-to-green defect probes (`expect: 'fix'`). Arm A must fail (reproducing the defect) and Arm B must pass (`defect_fixed`). If Arm A already passes, the probe yields `defect_not_reproduced` (exit `1`); if Arm B still fails, it yields `defect_unfixed` (exit `1`). Verified defect fixes are recorded in `defect_fixes_verified` and re-validated during `verify`.
- **Identity & Trust Boundaries:**
  - Arm A must match the baseline manifest (including in-repo external entry refs and auto-discovered rulers). Working-tree injection of a new auto-discovered ruler (e.g., an untracked `tests/conftest.cjs`) is rejected before any probe runs.
  - Run trusted commands only. Probes inherit the host environment and linked `node_modules`. Probes receive `HARDEN_TARGET_FILE`, platform-delimited `HARDEN_TARGET_FILES`, `HARDEN_WORKSPACE`, `HARDEN_OUTPUT_DIR`, and `HARDEN_METRICS_FILE`. Quote paths and avoid POSIX-only shell syntax when targeting Windows.
  - Exit `0` passes; Arm A exit `126` or `127` reports `probe_not_runnable`. For single-file comparison without `--cand-dir`, pass `--repo <dir> --target-rel <rel> --orig <orig> --cand <cand>` (passing `--target-rel` without `--repo` is rejected).
- **Cost Ledger & Noise Floor:**
   - `HARDEN_METRICS_FILE` (or `skill-up` `result.json` via `--output-dir "$HARDEN_OUTPUT_DIR"`) supports finite non-negative `input_tokens`, `turns`, `output_tokens`, `reasoning_tokens`, `cached_input_tokens`, `cost_usd`, and `tool_calls`. It also accepts runtime-context metrics such as `retrieval_reads`, `retrieval_required_hits`, `retrieval_wasted_reads`, `tool_result_tokens`, `compaction_count`, `compaction_preserved_items`, `progress_checkpoint_writes`, `progress_checkpoint_recalls`, `recovery_attempts`, and `recovery_successes`. Negative, `NaN`, or mismatched case-ID metrics are rejected (`metrics_missing_on_candidate` / `receipt_inconsistent`).
   - For live model runs, pass the same `--profile <model-profile.json>` to `scan`, `bench`, `bisect`, and `verify`. The profile is hashed into the baseline and receipt. A mismatch blocks sealing, while a missing profile limits the result to current-run evidence.
  - Each arm defaults to `--k 3` and emits `pareto.input_tokens_stats` (`min`, `median`, `max`, `std`). Using `--k 1` records a `single_run_k1` warning when cost metrics are present.
  - When comparing stochastic model runs, run a byte-identical A/A `bench` with `--baseline` first (producing `verdict: "aa_control"`) and pass `--aa-receipt <aa.json>` to `bench`: deltas within the measured A/A noise band are labeled `within_noise` instead of false wins or regressions.
  - When `--strict-pareto` is omitted and runtime cost regresses, `verify` emits an explicit `efficiency_regressed_unblocked` warning.

## 4. Repair (`bisect`) and Authorized Exceptions

For multi-file or stochastic failures, inspect `--keep-outputs-dir` or `skill-up compare` and repair once. For a deterministic single-file failure, bisect with the same probe command and `--k`:

```bash
node skills/spec-harden/scripts/harden-ir.cjs bisect \
  --repo <dir> --target-rel <rel> --orig <orig.md> --cand <cand.md> \
  --baseline /tmp/spec-harden-baseline.json --cmd '<label>::<cmd>' \
  --out /tmp/repaired.md --json > /tmp/bisect-receipt.json
```

- Paragraph slicing preserves YAML frontmatter intact and guards heading boundaries. Use `--out` as the candidate and pass `--bench-receipt /tmp/bisect-receipt.json` to `verify`. Report `candidate_passed_on_retry` as fluctuation.
- Exceptions require counterexample review and explicit authorization:
  - **Two-stage refactoring for brittle tests:** Check `brittle_test_coupling` in `scan` first. For small slimming passes, leave tests untouched (zero exceptions). For structural refactors where many tests literally assert old phrasing, prefer upgrading those brittle assertions into contract/behavior tests in a dedicated first pass, then running `spec-harden` cleanly without mixing test edits and prompt edits.
  - When a single pass must edit or delete evals, tests, judge scripts, or touched Skill `assets/*.json`, require `--allow-eval-edits` at `bench`/`bisect` (capped at `passed_with_modified_ruler`, running non-ruler changes against original rulers as Arm C) and `--allow-modified-ruler` (plus `--allow-baseline-ruler-failure` when applicable) at `verify`. Never silently modify a failing test without reporting its `file:line` and triage (`true_regression` vs `brittle_assertion`).
  - Pass-count regression requires `--allow-pass-regression` at both `bench` and `verify` (forbidden in `bisect`).
  - Anchor retirement requires `--allow-anchor-retirement` at `preflight` and `verify`.
  - Exceptions never bypass `--strict-pareto`.

## 5. Mechanical Apply, Sealing, and Rollback (`apply`, `verify`, `rollback`)

Rehearse sealing in the candidate copy first, then apply mechanically with three-way SHA-256 conflict detection and an atomic recovery journal:

```bash
node skills/spec-harden/scripts/harden-ir.cjs apply \
  --repo <dir> --cand-dir <worktree>/.harden/patch \
  --baseline <worktree>/.harden/baseline.json \
  --journal <worktree>/.harden/journal.json --json
```

- `apply` compares baseline, current working tree, and staged hashes (including absent paths). Already-applied identical changes are skipped; any concurrent external edit stops writes before mutation and reports conflicting paths.
- Seal the delivered tree with matching baseline and receipt (add `--ratchet` for `slimming` or `combined`, `--ratchet-on both` for full-package compression, optional `--audit-ledger <audit-gen.json>` to enforce full-package ledger completeness, and `--review-receipt <review.json>` [plus `--require-review` when mandatory] to bind the post-optimization code review in the same seal step; omit `--ratchet` for documented `quality_repair`), then run project checks:

```bash
node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
  --repo <dir> --baseline <worktree>/.harden/baseline.json \
  --bench-receipt <worktree>/.harden/receipt.json \
  [--audit-ledger <worktree>/.harden/audit.json] \
  [--review-receipt <worktree>/.harden/review.json] \
  --goal <goal> --ratchet --json
```

### 5.1 Automatic Post-Optimization Code & Fresh-Source Review (`review-record`, `--review-receipt`)

In `mode:apply`, optimization is **not** complete until an independent read-only review has audited the delivered diff and current disk source (automatic whenever subagent dispatch is authorized—no separate review-request prompt required):

1. **Dispatch independent review (subagent-first):**
   - **Preferred (Subagent Mode):** Always prefer spawning a **fresh read-only subagent** (isolated context, reading the delivered git diff and current source files directly from disk—never sharing the optimizer's session memory or cached typed-skill definitions). Have it audit code, scripts, schemas, tests, and multi-file diffs against `spec-code-review` (`mode:report-only`) standards, and perform a **fresh-source eval** (per `docs/contracts/workflows/fresh-source-eval-checklist.md`) whenever `SKILL.md`, `references/**`, or `agents/**` changed.
   - **Secondary (`spec-code-review`):** When `spec-code-review` itself orchestrates isolated subagent reviewers in `mode:report-only`, invoke it directly and attach fresh-source eval checks for prose changes.
2. **Minimum audit targets:** Verify (a) discovery exclusions name real colliding sibling skills rather than copy-pasted boilerplate; (b) trimmed templates retain required section headers, table column schemas, and non-interactive formatting rules with zero dangling self-references; (c) every `--defect-cmd` assertion genuinely failed on unmodified Arm A; (d) modified/added scripts keep POSIX executable bits (`0755`), tool preflight checks, and fail-closed schema validation; and (e) validation reports / `CHANGELOG.md` match exact diff metrics and disclose any modified or retired test rulers.
3. **Bounded fix-and-reverify loop:** Any confirmed **`P0` / `P1` / `P2`** finding blocks delivery (`adopt`). Fix in source, re-run affected tests and `preflight --check-projections`, re-stage (`stage-patch`) and re-run `bench` to refresh `--bench-receipt`, then re-seal via `verify --tier 0` (plus `audit-seal` if package files changed) and re-verify the fixed findings via a fresh read-only subagent check (at most 2 repair rounds; if blockers remain, stop and close as `keep_open`). Record `P3` items as fixed or explicit residuals.
4. **Bind the review outcome deterministically (`review-record` -> `verify --review-receipt`):**
   ```bash
   node skills/spec-harden/scripts/harden-ir.cjs review-record \
     --repo <dir> --baseline <worktree>/.harden/baseline.json \
     --status passed --reviewer fresh_readonly_subagent \
     --fresh-source-eval passed --findings 0,0,0,0 \
     --summary "Independent fresh read-only subagent code & fresh-source review passed" \
     --out <worktree>/.harden/review.json --json
   ```
   - `review-record` snapshots exact 64-hex SHA-256 hashes of every changed/deleted file relative to `--baseline` (and refuses to overwrite baseline-tracked files or follow in-repo symlinks). If any file is edited afterward without re-reviewing, `verify --review-receipt` fails with `review_receipt_stale`. `--review-receipt` / `--require-review` require `--baseline`.
   - `status: passed` rejects non-independent reviewers (`self`, `none`, `auto`, `author`) and any unresolved `P0`/`P1`/`P2` findings or `fresh_source_eval: concerns`.
   - **Honest fallback when dispatch is unavailable, unauthorized, or explicitly disabled:** Never self-certify `passed`. Perform a direct source self-check, record `--status not_run --reviewer none --not-run-reason "<concrete reason>"`, and pass `--review-receipt` to `verify` (which surfaces `post_optimization_review_not_run` in `degraded` and `warnings`; strict callers passing `--require-review` block until an independent review passes). Run `workspace-clean` only after final `verify --review-receipt` succeeds.

- If sealing or project tests fail after `apply`, run mechanical rollback — it restores only files that still match what this run applied, preserving any concurrent edits:

```bash
node skills/spec-harden/scripts/harden-ir.cjs rollback \
  --repo <dir> --journal <worktree>/.harden/journal.json --json
```

- When finished (after merging/applying or discarding), remove the managed worktree safely (`workspace-clean` refuses dirty worktrees unless `--force` is passed):

```bash
node skills/spec-harden/scripts/harden-ir.cjs workspace-clean \
  --repo <dir> --staged <worktree> [--force] --json
```

## 6. Sealing Integrity and `loud convention` Boundaries

- `verify` recomputes verdicts from raw recorded runs across all changed/deleted files, rulers (symmetric union of Arm A and Arm B keys), and in-repo `external_entry_refs`. On `receipt_inconsistent`, preserve raw logs and rerun `bench`/`bisect` with original settings.
- Report every `degraded` entry (`receipt_baseline_unbound`, `overlay_excluded`, `external_ref_unbound`, `anchor_retirement_approved`, `post_optimization_review_not_run`, `fresh_source_eval_not_run`) and every warning (`single_run_k1`, `efficiency_regressed_unblocked`, `no_machine_defect_probe`, `post_optimization_review_not_run`, `fresh_source_eval_not_run`, `fresh_source_eval_not_recorded`, and `activation_index_overlap` from `scan`). Unbound external content never counts as savings.
- Remember the `loud convention` boundary: unsigned JSON receipts verify internal consistency against the working tree, not cryptographic provenance or host-level execution hooks.

## 7. Evolution, Blind Judging, Trace Mining, and Catalog Audit

- **Fresh-Source Blind A/B (`blind-eval`):** Reads `--orig` and `--cand` fresh from disk, anonymizes and shuffles slots (`candidate_x` / `candidate_y`) with a sealed `blind-key.json`, supports `--swap-order` to detect judge position bias, and automatically bridges candidate metrics into `HARDEN_METRICS_FILE` when run inside `bench`:
  ```bash
  node skills/spec-harden/scripts/harden-ir.cjs blind-eval \
    --orig /tmp/orig.md --cand /tmp/cand.md --cases /tmp/cases.json \
    --runner-cmd '<judge-command>' --swap-order --out-dir /tmp/blind-out --json
  ```
  Pass the same `--profile <model-profile.json>` used by `scan` and `bench`. The profile is recorded in the blind receipt and exposed to the judge as `HARDEN_MODEL_PROFILE_JSON` and `HARDEN_MODEL_PROFILE_SHA256`. Runtime-context metrics are retained alongside token and cost metrics.
- **Trace-to-Regression Miner (`mine-traces`):** Extracts `advisory_draft` regression cases from git `fix` history and `docs/solutions/` (always confirm before treating as a confirmed oracle):
  ```bash
  node skills/spec-harden/scripts/harden-ir.cjs mine-traces \
    --repo <dir> --scope skills/<name> --max-cases 10 --out-dir /tmp/mined --json
  ```
- **Catalog-Level Routing & Deduplication (`catalog-audit`):** Measures global Discovery Layer `description` token budget across all skills, builds the `N x N` pairwise routing confusion matrix with disambiguation probes, and surfaces repeated cross-skill boilerplate (`--max-catalog-tokens <n>` exits `1` if exceeded):
  ```bash
  node skills/spec-harden/scripts/harden-ir.cjs catalog-audit \
    --repo <dir> --max-catalog-tokens 3500 --json
  ```
- **Rule Decay & Incremental Full-Package Ledger (`audit-gen --target-model <model> --carry-over <prior.json>`):** Parses optional `<!-- harden-rule: class=compensating|invariant added_for=<model> -->` annotations, tags every package file with `wave` (1–6) and `signals`, emits `package_summary` and `ablation_candidates` (`evidence_status: ablation_not_run`), and via `--carry-over` preserves verified rows for unchanged hashes while invalidating edited rows (`stale_due_to_edit: true`) until re-verified.
- **Bounded Pareto Evolution (`evolve`):** Evaluates up to `--max-rounds` atomic candidate patch subdirectories via `preflight` + `bench` (supporting `--defect-cmd`, `--aa-receipt`, `--strict-pareto`), promoting only Pareto-dominating incumbents and writing `winning-patch/` + `winning-receipt.json` into `--out-dir`:
  ```bash
  node skills/spec-harden/scripts/harden-ir.cjs evolve \
    --repo <dir> --baseline /tmp/spec-harden-baseline.json \
    --candidates-dir /tmp/candidates --cmd 'protect::<cmd>' \
    --max-rounds 5 --out-dir /tmp/evolve-winner --json
  ```

### Fresh behavior execution

Run `node skills/spec-harden/scripts/task-eval.cjs --orig <original-entry> --cand <candidate-entry> --cases <cases.json> --execution-cmd '<trusted-runner>' --profile <profile.json> --evaluation-split development --out-dir <fresh-dir>` with two source entries, a cases file, an execution command, a model profile, and an explicit development or holdout split. The runner receives HARDEN_TASK_ARM_FILE and HARDEN_TASK_CASE_FILE, and writes a pass/fail result to HARDEN_TASK_RESULT. The receipt binds arm hashes, the case-set hash, split, outputs, and metrics. Use development cases for candidate search and a frozen holdout once after selection.

The runner owns fresh-session isolation, reference loading, and independent artifact grading. Receipts explicitly record `execution_isolation: runner_owned` and `oracle_source: runner_reported`. A split label records the declared protocol. Holdout custody, single-use evaluation, and candidate freezing require experiment-level review. Task receipts supplement the existing bench/verify protocol and are retained separately.

### Receipt and Automatic Candidate Selection Consistency

Model profile digests are recomputed from normalized content and cross-checked across the baseline, receipt top level, and `verified_receipt`. Legacy records missing derived digests remain compatible; records whose content and digest disagree or that carry only a digest without profile content are rejected.

A/A calibration must match the active run's model profile, optimization goal, baseline, probe command list, Arm A files, and rulers. Unbound baselines or cross-model / cross-task reuse are rejected before any probe runs.

Automatic candidate comparison evaluates defect fixes verified, hot bytes, and per-probe measured `input_tokens`, `output_tokens`, `reasoning_tokens`, `turns`, `cost_usd`, and `tool_calls`. Sample-count or case-identity mismatches are flagged as `incomparable_metric_coverage`. Runtime metrics apply the Pareto tolerance, with `input_tokens` and `turns` also respecting matched A/A noise floors; static dimensions compare strictly.

`task-eval` `metrics` may be omitted, but when explicitly provided must contain valid recognized numeric metrics; `null`, `false`, `0`, empty string, arrays, empty objects, and non-finite or negative numbers return `metrics_invalid`.
