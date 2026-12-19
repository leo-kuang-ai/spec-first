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
  --check-projections --json
```

- `--check-projections` runs a read-only multi-host projection dry-run across supported adapters (`transformSkillContent`), flagging unresolved `<this-skill-dir>` tokens or frontmatter hints dropped by host adapters (e.g., Cursor stripping `argument-hint`) unless mirrored in the body.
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
  - `HARDEN_METRICS_FILE` (or `skill-up` `result.json` via `--output-dir "$HARDEN_OUTPUT_DIR"`) supports finite non-negative `input_tokens`, `turns`, `output_tokens`, `reasoning_tokens`, `cached_input_tokens`, `cost_usd`, and `tool_calls`. Negative, `NaN`, or mismatched case-ID metrics are rejected (`metrics_missing_on_candidate` / `receipt_inconsistent`).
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
- Seal the delivered tree with matching baseline and receipt (add `--ratchet` for `slimming` or `combined`; omit `--ratchet` for documented `quality_repair`), then run project checks:

```bash
node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
  --repo <dir> --baseline <worktree>/.harden/baseline.json \
  --bench-receipt <worktree>/.harden/receipt.json \
  --goal <goal> --ratchet --json
```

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
- Report every `degraded` entry (`receipt_baseline_unbound`, `overlay_excluded`, `external_ref_unbound`, `anchor_retirement_approved`) and every warning (`single_run_k1`, `efficiency_regressed_unblocked`, `no_machine_defect_probe`, and `activation_index_overlap` from `scan`). Unbound external content never counts as savings.
- Remember the `loud convention` boundary: unsigned JSON receipts verify internal consistency against the working tree, not cryptographic provenance or host-level execution hooks.

## 7. Evolution, Blind Judging, Trace Mining, and Catalog Audit

- **Fresh-Source Blind A/B (`blind-eval`):** Reads `--orig` and `--cand` fresh from disk, anonymizes and shuffles slots (`candidate_x` / `candidate_y`) with a sealed `blind-key.json`, supports `--swap-order` to detect judge position bias, and automatically bridges candidate metrics into `HARDEN_METRICS_FILE` when run inside `bench`:
  ```bash
  node skills/spec-harden/scripts/harden-ir.cjs blind-eval \
    --orig /tmp/orig.md --cand /tmp/cand.md --cases /tmp/cases.json \
    --runner-cmd '<judge-command>' --swap-order --out-dir /tmp/blind-out --json
  ```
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
- **Rule Decay Ablation (`audit-gen --target-model <model>`):** Parses optional `<!-- harden-rule: class=compensating|invariant added_for=<model> -->` annotations and emits a cross-generation `ablation_candidates` queue.
- **Bounded Pareto Evolution (`evolve`):** Evaluates up to `--max-rounds` atomic candidate patch subdirectories via `preflight` + `bench` (supporting `--defect-cmd`, `--aa-receipt`, `--strict-pareto`), promoting only Pareto-dominating incumbents and writing `winning-patch/` + `winning-receipt.json` into `--out-dir`:
  ```bash
  node skills/spec-harden/scripts/harden-ir.cjs evolve \
    --repo <dir> --baseline /tmp/spec-harden-baseline.json \
    --candidates-dir /tmp/candidates --cmd 'protect::<cmd>' \
    --max-rounds 5 --out-dir /tmp/evolve-winner --json
  ```
