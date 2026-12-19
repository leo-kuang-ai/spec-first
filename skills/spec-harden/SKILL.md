---
name: spec-harden
description: "Audit, repair, or slim an existing Skill or agent prompt against real tasks using isolated probes, red-to-green defect checks, and deterministic sealing. Use for a read-only optimization plan, verified edits to existing prompt source, or model-upgrade rule ablation. Route new Skill authoring to spec-write-skill and product bug fixes to spec-debug."
argument-hint: "[mode:plan | mode:apply | audit-gen] [goal:slimming|quality_repair|combined] [target:<pct>] [scope:<paths> | prompt:<file>]"
---

<!-- Adapted from backnotprop/pstack@f9979ee under MIT License. See co-located THIRD_PARTY_NOTICES.md. -->

# Harden an Existing Skill or Agent Prompt

Anchor every optimization to at least one real task, its downstream consumer, and authorized source files. Prioritize correct completion first, then lower discovery and runtime cost, fewer retries, and fewer maintenance sites. Never hand-edit generated host runtime mirrors (`.claude/`, `.codex/`, `.agents/skills/`, etc.).

**Invocation syntax** (mirrored here for hosts that omit frontmatter hints):
`[mode:plan | mode:apply | audit-gen] [goal:slimming|quality_repair|combined] [target:<pct>] [scope:<paths> | prompt:<file>]`

**Enforcement boundary (`loud convention`):** `skills/spec-harden/scripts/harden-ir.cjs` enforces deterministic local checks, three-way write safety, and internal receipt consistency, but it is not a host-level blocking hook and unsigned JSON receipts do not prove cryptographic provenance. External side effects, runtime projections, and cross-session authority remain human-reviewed conventions.

## Modes and Entry Commands

Inline `skills/spec-harden/scripts/harden-ir.cjs` on every shell command rather than assuming shell variables survive across tool calls.

- **`mode:plan` (default, read-only):** Run `node skills/spec-harden/scripts/harden-ir.cjs scan --repo <dir> --scope <paths> --goal <goal>` (omit `--json`; add `--routes <contract.json>` when present; use `--prompt <file>` for one direct agent). Run `catalog-audit` for global routing/boilerplate checks or `mine-traces` to draft regression cases from git history and `docs/solutions/`. Read [Quality diagnosis](references/quality-diagnosis.md) for package audits. Deliver a Tiered Decision Packet without editing files.
- **`mode:apply` (authorized local edits):** Read [Quality diagnosis](references/quality-diagnosis.md) and [Verification and sealing](references/verification-and-sealing.md) before running probes or modifying files; stay read-only if required references or authority are missing. Pause only affected actions for missing critical inputs, spend, subagent dispatch, external writes, commits, releases, or rule exceptions.
  1. Run `workspace-init --repo <dir> --scope <paths>` to create an isolated git worktree under `.worktrees/<slug>` (branch `harden/<slug>`) and `.harden/` artifacts dir (auto-falls back to `tmp_fallback` on non-git repos). Save `scan --json` to `<worktree>/.harden/baseline.json`.
  2. Edit inside the worktree, run `preflight --check-projections`, and build a deterministic patch into `<worktree>/.harden/patch` with `stage-patch`.
  3. Run `bench` with protection (`--cmd`) and red-to-green defect probes (`--defect-cmd`), plus optional `--aa-receipt` noise floor, `blind-eval` for anonymized cross-model A/B, or `evolve` for bounded Pareto selection across atomic candidates.
  4. Seal on the worktree copy first (`verify --tier 0`); then either keep the verified candidate on the worktree branch for review/PR, or apply back to the primary checkout with `apply --journal`, seal (`--ratchet` for `slimming`/`combined`, omitted for `quality_repair`), and run project tests (on failure run `rollback --journal`; clean finished worktrees with `workspace-clean`).
- **`audit-gen` (model-upgrade ablation queue):** Run `node skills/spec-harden/scripts/harden-ir.cjs audit-gen --repo <dir> --scope <paths> [--routes <contract.json>] [--target-model <model>]` to emit `coverage_ledger`, `activation_index`, cross-generation `ablation_candidates`, and `retest_queue`. Review small decision files too; bare-model passes still require positive and adversarial probes before deleting a rule.

## Optimization Goals

Declare one `optimization_goal` at `scan` and carry it unchanged through `preflight`, `bench`/`bisect`, and `verify`:

- **`slimming`:** Preserve verified behavior while reducing hot context. Enforces the hot-context ratchet (`--ratchet`).
- **`quality_repair`:** Fix a reproduced correctness, routing, authorization, evidence, or maintainability defect. Minimal documented growth is allowed; omit `--ratchet` when sealing and explain the growth.
- **`combined`:** Fix a defect without bloating hot context. Enforces the hot-context ratchet and reports quality and cost separately — neither compensates for the other.

Report percentage gaps only against an explicit user `target:<pct>`; the CLI default `70%` is informational.

## Decision Rules

- **Sink before rewriting (`L0`–`L4`):** Move recurring deterministic errors into schemas, linters, or scripts with red-to-green tests before adding prose. Keep semantic judgment and first-pass facts; delete decision-neutral repetition and merge rules at their single owner.
- **Two-axis cost:** Inspect both the Discovery Layer (`activation_index`: `description` length/tokens, trigger clarity, sibling collisions) and the Body Layer (`hot_followed` vs `on_demand`, plus runtime tokens, turns, and cost). Move low-frequency material behind one-hop triggers and count extra retrieval cost.
- **Evidence vs disposition:** Keep evidence classification (`[CODE]`, `[EVAL]`, `[BLIND]`) separate from file disposition (`retain`, `modify`, `merge`, `move_on_demand`, `delete_candidate`, `protect`, `evidence_missing`). Protect untested `[BLIND]` critical behavior from deletion until a discriminating probe exists.
- **Bitter Lesson ablation:** Distinguish permanent `invariant` rules from `model_compensating` scaffolding. Retiring a protected anchor requires counterexample review, explicit authorization, and `--allow-anchor-retirement` (recorded in `degraded`).

## Closeout (Tiered Decision Packet)

Report four non-compensatory evidence layers separately, marking unrun layers `not_run` or `unmeasured`:

1. **Structure:** `optimization_goal`, `activation_index` metrics and collision warnings, `hot_followed` deltas, `tier_changes`, and multi-host projection check status.
2. **Behavior & Oracle:** Protection probe pass counts, `defect_fixes_verified` (red-to-green probes), `verdict`, `brittle_test_coupling` triage (`true_regression` vs `brittle_assertion`), and any modified rulers or retired anchors.
3. **Cost & Reviewability:** Measured `context_efficiency` (input/output/reasoning tokens, turns, `cost_usd`, and `--aa-receipt` noise status when present) and human review diff footprint.
4. **Field Outcome & Residuals:** Real-task or live-model evidence (if run), every `degraded` item, residual `[BLIND]` gaps, and an explicit adoption recommendation (`adopt`, `no-change`, or `keep_open`).

A justified `no-change` completes an audit. Claim delivery only when candidate evidence, sealing, and project checks all match on the delivered tree.
