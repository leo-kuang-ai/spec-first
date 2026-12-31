---
title: "Phase 2 Brainstorm: Skill Consolidation, Optional Packs, and v2.0 9-Host Migration"
date: 2026-12-28
status: draft
charter_ref: docs/methodology/结构化项目角色契约.md
phase1_plan_ref: docs/plans/2026-12-24-001-refactor-frontier-model-generational-slimming-plan.md
validation_ref: docs/validation/2026-12-28-phase1-task-eval-frontier-comparison.md
---

# Phase 2 Brainstorm: Converging to Core Harness + Optional Packs (v2.0)

> Phase 1 cut `skills/` non-`evals` Markdown by **−62.4%** (`3,615.0 KB → 1,360.0 KB`) with zero breaking changes across all 36 skills, and live `gpt-6.3-astra` `task-eval.cjs` confirmed `3/3` parity with `−49.4%` / `−24.3%` input tokens. Phase 2 evaluates whether and how to break the 1.x surface cleanly in SemVer **v2.0**.

## 1. Empirical Evidence From Current 36-Skill Topology

Repository audit (`skills/`, `skills-governance.json`, `workflow-entry-budget.json`, `catalog-audit`) shows:

- **Default Install Surface Today:** 36 bundled skills (`13 workflow_command`, `19 standalone_skill`, `4 internal_only`), emitting **2,215 est_tokens** (`8,791 B`) into the always-on Discovery Layer even in repos that never use iOS, web browsers, Slack/Riffrec sweeps, or product-marketing copy.
- **High-Fan-In Core vs Low-Caller Niche:**
  - Highest-fan-in delivery/maintenance core (`callers >= 4`): `spec-debug` (`19`), `spec-work` (`18`), `spec-plan` (`16`), `spec-brainstorm` (`13`), `spec-code-review` (`11`), `spec-commit` (`9`), `spec-doc-review` (`8`), `spec-test-browser` (`8`), `spec-compound` (`7`), `spec-ideate` (`7`), `spec-lfg` (`7`), `spec-write-skill` (`7`), `spec-explain` (`6`), `spec-simplify-code` (`6`), `spec-optimize` (`5`), `spec-polish` (`5`), `spec-write-tasks` (`5`), `spec-commit-push-pr` (`4`), `spec-dogfood` (`4`), `spec-pov` (`4`), `spec-resolve-pr-feedback` (`4`).
  - Low-caller / domain-specific skills (`callers <= 3` across sibling skills): `spec-test-xcode` (`1`, iOS only), `spec-sweep` (`1`, scheduled feedback intake), `spec-riffrec-feedback-analysis` (`1`, Riffrec bundles), `spec-product-pulse` (`1`, analytics/billing reports), `spec-promote` (`2`, launch copy), `spec-strategy` (`3`, `STRATEGY.md`), `spec-compound-refresh` (`3`), `spec-handoff` (`2`, cross-session), `spec-prototype` (`3`), `spec-runtime-setup` (`2`, required infra), `autoresearch` (`2`), `spec-prd` (`2`), `spec-worktree` (`2`), `spec-harden` (`1`), `using-spec-first` (`1`).
- **Remaining Structural Friction (`catalog-audit`):**
  - Sole active high-confusion sibling pair: `spec-commit` vs `spec-commit-push-pr` (`overlap_ratio: 0.71`, both internal helpers).
  - Discovery tokens remain `2,215` est_tokens (above the original `<= 1,800` est_tokens / `< 1,000` v2.0 target).

## 2. Two Structural Axes for v2.0

### Axis A: Four High-Confidence Skill Consolidations (Removing Redundant Top-Level Surfaces)

| Legacy Surface (`1.x`) | Target Owner (`2.0`) | Evidence & Mechanism Preserved | Expected Gain |
| --- | --- | --- | --- |
| `spec-compound-refresh` (`workflow_command`, `39.8 KB`, 3 callers) | `spec-compound` (`mode:refresh` + `references/refresh.md`) | Shares `_shared/concepts-vocabulary.md`, `_shared/yaml-schema.md`, and `docs/solutions/` scripts. One knowledge-lifecycle owner instead of two commands. | −1 CLI command, −1 catalog entry, single owner |
| `spec-write-tasks` (`workflow_command`, `23.8 KB`, 0 skill scripts) | `spec-plan` (`mode:tasks` / `--tasks`) | Already documented as an optional derived layer between `spec-plan` and `spec-work`; `spec-first tasks validate/hash` CLI oracle in `src/cli/` remains unchanged. | −1 CLI command, −1 catalog entry, −23.8 KB wrapper overlap |
| `spec-simplify-code` (`standalone_skill`, `10.2 KB`, 0 scripts) | `spec-code-review` (`mode:simplify`) | Reuses `code-quality-reviewer`, `code-reuse-reviewer`, and `efficiency-reviewer` personas already congruent with `spec-code-review`. | −1 catalog entry, removes sibling trigger overlap |
| `spec-commit` + `spec-commit-push-pr` (`internal_only`, `overlap 0.71`) | `spec-git-landing` (`internal_only`, `mode:commit-only \| full-pr`) | Eliminates the sole remaining `high_confusion_pairs` entry while preserving independent `commit_authorization` and `landing_authorization` exit gates (`G1`). | Clears `high_confusion_pairs = 0`, single Git exit helper |

*Borderline non-merge:* Keep `spec-prd` separate from `spec-brainstorm` (heavy brownfield PRD readiness / `36 BLOCKING_REASON_CODES` / securities overlay), and keep `spec-optimize` vs `autoresearch` distinct unless real trace telemetry shows overlap (calibrated multi-arm `measurement-admission.cjs` vs single-track loop/subcommands).

### Axis B: Core Default Runtime (~12–15 Skills) + Opt-In Optional Packs

Instead of deleting niche capabilities that already have deterministic scripts and contract tests, move domain-specific skills out of default `spec-first init` into opt-in packs (`spec-first init --packs <list>` / `.spec-first/packs.json` or `config.local.yaml`):

1. **Core Pack (installed by default — `14` skills: `12` user-facing + `2` internal):**
   - Routing/Setup: `using-spec-first`, `spec-runtime-setup`
   - Definition & Planning: `spec-ideate` or `spec-brainstorm`, `spec-prd`, `spec-plan` (with `mode:tasks`), `spec-pov` (architecture/adoption decisions)
   - Delivery & Verification: `spec-work`, `spec-debug`, `spec-code-review` (with `mode:simplify`), `spec-doc-review`, `spec-resolve-pr-feedback`, `spec-lfg`
   - Knowledge & Continuity: `spec-compound` (with `mode:refresh`), `spec-handoff`, `spec-explain` *(candidate core or optional)*
   - Internal helpers (`user-invocable: false`): `spec-git-landing` (`spec-commit` + `spec-commit-push-pr`), `spec-worktree`
2. **Optional Domain Packs (excluded from default project discovery until enabled):**
   - `web-ui`: `spec-dogfood`, `spec-polish`, `spec-prototype`, `spec-test-browser`
   - `mobile-ios`: `spec-test-xcode`
   - `feedback-ops`: `spec-sweep`, `spec-riffrec-feedback-analysis`
   - `product-ops`: `spec-strategy`, `spec-product-pulse`, `spec-promote`
   - `experimentation`: `spec-optimize`, `autoresearch`, `spec-harden` *(maintainer/benchmarking)*

**Estimated Core Discovery Footprint:** With ~12–14 default visible skills (excluding optional packs unless opted in), default discovery overhead drops from **2,215 est_tokens** to **~800–1,050 est_tokens** (`< 1,000` est_tokens target in Phase 2).

## 3. Leveraging Existing 9-Host Retirement Infrastructure (`v2.0` Safe Cleanup)

Repository inspection confirms `src/cli/retired-skills.js` and `src/cli/state.js` already implement safe cross-host pruning:
- `retiredSkills` + `src/cli/contracts/retired-skill-projections.json`: SHA-256 directory/file digest verification (`matchesRetiredProjection`) ensures **managed historical mirrors are auto-pruned across all 9 hosts**, whereas **user/team-modified directories of the same name are preserved with a diagnostic warning (`findPreservedRetiredAssets`)**.
- `sharedSkillRetirementV1` in `src/cli/commands/init-project-plan.js` handles `.agents/skills/` multi-host ownership (`hasSharedSkillsRootConsumer`) so Codex/ZCode/Pi/AGY never orphan or prematurely wipe shared directories.
- Extending `buildFilteredAssetSet(adapter, options)` in `src/cli/plugin-governance.js` with pack filtering allows cleanly shipping opt-in packs + pruning unrequested packs on explicit `--prune-unselected-packs` or v2.0 upgrade confirmation (respecting `B3` / `G1` — never silently deleting user-modified mirrors).

## 4. Open Product Decisions Before Execution

1. **Pack Opt-In Default vs Migration Compatibility:** On upgrading an existing 1.x project to 2.0, should `spec-first init` keep existing enabled niche skills if detected in `.claude/`/`.codex/` state, or install Core + prompt for optional packs?
2. **Borderline Core Membership:** Should `spec-explain`, `spec-harden`, `spec-optimize`, and `autoresearch` sit in Core or Optional Packs?
3. **`spec-ideate` vs `spec-brainstorm`:** Keep both distinct (`from-scratch divergence` vs `refine user idea`), or keep `spec-ideate` in an optional discovery pack while `spec-brainstorm` absorbs lightweight divergence?
