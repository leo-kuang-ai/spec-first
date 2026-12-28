# Measurement-Only Calibration

Measure a frozen baseline/candidate pair without authoring, mutating, integrating, or promoting changes (`mode:measurement-only` or `measurement.calibration.mode: measurement-only`). Set `SKILL_DIR` inline to the loaded `spec-optimize` skill directory on every command.

## Admission (v2 Required)

Require before run 1: immutable `baseline_identity` / `candidate_identity` (full commit SHA or `sha256:` digest), `task_or_corpus_identity` + harness + environment digests (SHA-256 content identities), deterministic seed, `>= 2` A/A repeats, and pre-registered primary metric, direction, aggregation, `noise_rule: range-v1` (observed `max - min` spread in metric units), noise ceiling, acceptance threshold, broken-run policy, and stop budget. Missing items fail as `measurement-admission-incomplete`.

1. Write `measurement-admission-input.json` (`schema_version: spec-optimize-measurement-admission/v2`) and run:
   ```bash
   node "$SKILL_DIR/scripts/measurement-admission.cjs" admit --input <measurement-admission-input.json>
   ```
   Persist `normalized_admission` and `admission_sha256`; reject/stop immediately if admission fails (never fabricate scores; legacy v1 cannot authorize A/B).
2. Each separate launch saves raw bytes/logs and a regular non-symlink (<= 1 MiB) `spec-optimize-measurement-result/v1` JSON (`run_id`, `result_ref`, `result_sha256`, `admission_sha256`, `source_identity`, `status`, `exit_code`, `score`). Validator enforces integrity and arithmetic (`evidence_scope: file-integrity-and-arithmetic-only`), while owner verifies separate process provenance.

## Sequence & Broken-Run Taxonomy

1. **A/A baseline-vs-baseline:** Record all attempts and classify broken runs before aggregation (`completed`, `harness-error`, `timeout`, `environment-drift`, `gate-failed`, `not-run` — broken runs never take synthetic scores).
2. **Noise gate:** Compute A/A spread via:
   ```bash
   node "$SKILL_DIR/scripts/measurement-admission.cjs" allow-ab --input <aa-gate-input.json>
   ```
   A/B is forbidden unless `ab_allowed: true`; excess noise stops with `noise-floor-too-high` (authority is sequencing-only, never mutation/promotion/commit).
3. **A/B & artifact:** Run identical corpus/seed/harness/env on baseline and candidate, compare delta against noise floor and pre-registered threshold, and write-then-read `.spec-first/workflows/spec-optimize/<spec-name>/measurement-calibration.yaml` with recommendation `stop | defer | collect-more-evidence | eligible-for-owner-evaluation`. Never edit arms/Skills or invoke `spec-write-skill`.
