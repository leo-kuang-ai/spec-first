---
name: spec-harden
description: "Audit, repair, or slim an existing Skill or agent prompt against real tasks using isolated probes, red-to-green defect checks, and deterministic sealing. Use for a read-only optimization plan, verified edits to existing prompt source, or model-upgrade rule ablation. Route new Skill authoring to spec-write-skill and product bug fixes to spec-debug."
argument-hint: "[mode:plan | mode:apply | audit-gen | audit-seal] [goal:slimming|quality_repair|combined] [target:<pct>] [scope:<paths> | prompt:<file>]"
---

<!-- Adapted from backnotprop/pstack@f9979ee under MIT License. See co-located THIRD_PARTY_NOTICES.md. -->

# Harden an Existing Skill or Agent Prompt

Anchor each optimization to a real task, consumer, and authorized source. Preserve correctness before cutting discovery/runtime cost, retries, or maintenance. Never edit generated host mirrors.

**Stored Skills are full-package.** Ledger every file (references, agents, scripts, assets, contracts, evals, tests, notices, docs); `retain`/`protect` are valid, closeout forbids `evidence_missing`. See [Full-package optimization](references/full-package-optimization.md).

**Invocation:** `[mode:plan | mode:apply | audit-gen | audit-seal] [goal:slimming|quality_repair|combined] [profile:<json>] [target:<pct>] [scope:<paths> | prompt:<file>]`

**Boundary (`loud convention`):** `harden-ir.cjs` enforces local checks, 3-way write safety, and receipt consistency; it is not a host blocking hook, and external effects/projections stay reviewed.

## Modes and Entry Commands

Inline `skills/spec-harden/scripts/harden-ir.cjs` per command; shell variables do not persist across calls.

- **`mode:plan` (default, read-only):** Run `node skills/spec-harden/scripts/harden-ir.cjs scan --repo <dir> --scope <paths> --goal <goal> [--routes <json> | --prompt <file>] [--profile <json>]` (omit `--json` for counts) plus `audit-gen` for stored Skills (`catalog-audit`/`mine-traces` as needed). Read [Quality diagnosis](references/quality-diagnosis.md); deliver a Tiered Decision Packet read-only (`preflight` is `not_run` unless run).
- **`mode:apply` (authorized local edits):** Read [Quality diagnosis](references/quality-diagnosis.md) and [Verification and sealing](references/verification-and-sealing.md) before probing/editing; stay read-only without references or authority. Pause only affected actions for missing inputs, spend, unauthorized dispatch, external writes, commits, releases, or exceptions.
  1. Run `workspace-init --repo <dir> --scope <paths>` for `.worktrees/<slug>` (`harden/<slug>`) + `.harden/` (`tmp_fallback` off-git). Save `scan --json` to `<worktree>/.harden/baseline.json`.
  2. Edit in the worktree, run `preflight --check-projections [--ratchet-on hot|total|both]`, and stage `<worktree>/.harden/patch` via `stage-patch`.
  3. Run `bench` (`--cmd` protection, `--defect-cmd` red-to-green), bind one `--profile` to model runs, emit runtime-context metrics; add `--aa-receipt`, `blind-eval`, or `evolve` as needed.
  4. Seal worktree (`verify --tier 0 [--audit-ledger <audit.json>]`), `apply --journal`, run tests, seal with goal ratchet (`rollback --journal` on failure).
  5. Auto-run independent review via a **fresh read-only subagent** first (diff + disk source, `spec-code-review` `mode:report-only` + fresh-source eval for prose), fix P0–P2, re-verify, bind via `review-record` + `verify --review-receipt` (never self-certify; record `not_run` if dispatch unavailable), then `workspace-clean`.
- **`audit-gen`:** Run `node skills/spec-harden/scripts/harden-ir.cjs audit-gen --repo <dir> --scope <paths> [--goal <goal>] [--routes <json>] [--target-model <model>] [--carry-over <prior.json>]` for wave/signal ledger, `package_summary`, `optimization_backlog`, activation index, ablation, and retest queue. Bare-model passes still need positive and adversarial probes before deletion.

For stored Skills, `audit-gen` is inventory only (`--carry-over` keeps unchanged rows, invalidates edits); seal via `node skills/spec-harden/scripts/harden-ir.cjs audit-seal --repo <dir> --audit <audit-gen.json> --json` (or `verify --audit-ledger`) for hashes, sourced `[CODE]`/`[EVAL]`, and probed blind deletes.

## Optimization Goals

Declare one `optimization_goal` at `scan` and carry it unchanged through `preflight`, `bench`/`bisect`, and `verify`:

- **`slimming`:** Preserve verified behavior while cutting hot context; enforces `--ratchet`.
- **`quality_repair`:** Fix a reproduced correctness, routing, authorization, evidence, or maintainability defect. Minimal documented growth is allowed; omit `--ratchet` and explain growth.
- **`combined`:** Fix a defect without bloating hot context. Enforces `--ratchet`; quality and cost stay separate and non-compensatory.

Report percentage gaps only against an explicit user `target:<pct>`; the CLI default `70%` is informational.

## Decision Rules

- **Sink before rewriting (`L0`–`L4`):** Move recurring deterministic errors into schemas, linters, or scripts with red-to-green tests before adding prose. Keep semantic judgment and first-pass facts; delete decision-neutral repetition and merge rules at their single owner.
- **Two-axis cost:** Inspect both the Discovery Layer (`activation_index`: `description` length/tokens, trigger clarity, sibling collisions) and the Body Layer (`hot_followed` vs `on_demand`, plus runtime tokens, turns, and cost). Move low-frequency material behind one-hop triggers and count extra retrieval cost.
- **Evidence vs disposition:** Keep evidence classification (`[CODE]`, `[EVAL]`, `[BLIND]`) separate from file disposition (`retain`, `modify`, `merge`, `move_on_demand`, `delete_candidate`, `protect`, `evidence_missing`). Protect untested `[BLIND]` critical behavior from deletion until a discriminating probe exists.
- **Bitter Lesson ablation:** Distinguish permanent `invariant` rules from `model_compensating` scaffolding. Retiring a protected anchor requires counterexample review, explicit authorization, and `--allow-anchor-retirement` (recorded in `degraded`).

## Closeout (Tiered Decision Packet)

Report four non-compensatory layers separately, marking unrun ones `not_run` or `unmeasured`:

1. **Structure:** `optimization_goal`, `coverage_ledger` completion, `activation_index` metrics/collisions, `hot_followed` & package deltas, `tier_changes`, and multi-host projection status.
2. **Behavior & Oracle:** Protection probes, `defect_fixes_verified` (red-to-green), `verdict`, `post_optimization_review` (`status`, reviewer, fresh-source eval, P0–P3), `brittle_test_coupling` triage, and modified rulers/retired anchors.
3. **Cost & Reviewability:** Measured `context_efficiency` (input/output/reasoning tokens, turns, `cost_usd`, `--aa-receipt` noise status) and review diff footprint.
4. **Field Outcome & Residuals:** Real-task/live-model evidence (if run), every `degraded` item, residual `[BLIND]` gaps, and adoption verdict (`adopt`, `no-change`, `keep_open`).

A justified `no-change` completes an audit. Claim delivery only when candidate evidence, sealing, and project checks all match on the delivered tree.
