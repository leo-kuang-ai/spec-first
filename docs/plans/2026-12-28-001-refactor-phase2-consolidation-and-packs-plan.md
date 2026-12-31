---
title: "Phase 2 Plan: SemVer v2.0 Skill Consolidation, Optional Packs, and 9-Host Migration"
type: refactor
status: completed
date: 2026-12-28
semver: 2.0.0-major
charter_ref: docs/methodology/结构化项目角色契约.md
brainstorm_ref: docs/brainstorms/2026-12-28-phase2-consolidation-and-optional-packs-brainstorm.md
validation_ref: docs/validation/2026-12-28-phase1-task-eval-frontier-comparison.md
---

# Phase 2 Plan: v2.0 Consolidation, Optional Packs & 9-Host Migration

> **Status: `completed` — Wave P2-0..P2-3 Executed & Verified (2026-12-29):**
> - **Boundary (A1):** `spec-explain` stays in `core`; `spec-harden`, `spec-optimize`, and `autoresearch` move to optional pack `experimentation`.
> - **Upgrade Compatibility (A2):** Fresh `spec-first init` installs `core` only; 1.x repo upgrades auto-detect installed domain packs in preview and retain them while digest-pruning the 4 consolidated 1.x skill groups via `src/cli/retired-skills.js`.
> - **Execution (A3):** Execute Wave `P2-0 → P2-1 → P2-2 → P2-3` sequentially on local branch `leo-2026-12-07-pstack` without auto-push.

## 1. Goals, Non-Goals & Decisions Required

- **Goals:**
  1. Consolidate 4 overlapping skill pairs (`spec-compound-refresh → spec-compound`, `spec-write-tasks → spec-plan`, `spec-simplify-code → spec-code-review`, `spec-commit` + `spec-commit-push-pr → spec-git-landing`), reducing total bundled skills from `36` to `32` (`high_confusion_pairs = 0`).
  2. Partition runtime delivery via `src/cli/plugin-governance.js` into **Core (~14 skills)** + **5 Optional Packs** (`web-ui`, `mobile-ios`, `feedback-ops`, `product-ops`, `experimentation`), bringing default installed discovery tokens from **2,215 est_tokens** down to **< 1,000 est_tokens**.
  3. Ship automatic digest-verified 9-host retirement & pack-pruning via `src/cli/retired-skills.js`, `src/cli/contracts/retired-skill-projections.json`, and `src/cli/state.js` without clobbering team-owned files.
- **Non-Goals:**
  - Zero deletion of underlying deterministic `.cjs` / `.py` / `.sh` verification scripts or CLI subcommands (`spec-first tasks validate/hash` remains canonical).
  - No silent removal of previously installed 1.x packs/skills without dry-run preview & SHA-256/ownership check (`G1`, `G3`).
- **Owner Decisions Needed Before Wave P2-0:**
  1. Confirm pack taxonomy (`spec-explain`, `spec-harden`, `spec-optimize`, `autoresearch`: Core vs Optional Pack).
  2. Choose upgrade default for existing 1.x repos during `spec-first init`: preserve detected 1.x skills automatically vs Core-only default with explicit `--packs`.

## 2. Target Architecture & Source-of-Truth Surfaces

| Surface | Path | Planned Change |
| --- | --- | --- |
| Governance Contract | `src/cli/contracts/dual-host-governance/skills-governance.json` & `schema` | Add optional `pack` (`core` vs `web-ui \| mobile-ios \| feedback-ops \| product-ops \| experimentation`) and `consolidated_into` deprecation metadata. |
| Pack Filter Engine | `src/cli/plugin-governance.js`, `src/cli/commands/init.js` | Extend `buildFilteredAssetSet(adapter, { packs })`, add `--packs <csv>` / `--core-only`, and persist enabled packs in managed state + `.spec-first/config.local.yaml`. |
| 9-Host Retirement | `src/cli/retired-skills.js`, `src/cli/contracts/retired-skill-projections.json`, `src/cli/state.js` | Record Phase 1 finalized SHA-256 projection digests for retired 1.x skills (`spec-compound-refresh`, `spec-write-tasks`, `spec-simplify-code`, `spec-commit`, `spec-commit-push-pr`) + retired Claude/Qoder/OpenCode command files (`compound-refresh.md`, `write-tasks.md`) for digest-verified pruning. |
| Skill Consolidations | `skills/spec-compound/`, `skills/spec-plan/`, `skills/spec-code-review/`, `skills/spec-git-landing/` | Absorb on-demand references & authorization contracts with zero `G1–G5` regression; update `using-spec-first/references/public-route-map.md`. |
| Budget & Catalog | `src/cli/contracts/workflow-entry-budget.json`, `docs/catalog/runtime-capabilities.md` | Enforce `<= 1,000` default core discovery tokens and pack-aware `lint:workflow-entry-budget`. |

## 3. Sequenced Execution Waves

- **Wave P2-0 · Digest Snapshot & Pack Schema:** Record exact 1.x (`08ab75fc5` / release tag) SHA-256 digests of the 5 soon-to-be-retired/merged skills across all 9 hosts into `retired-skill-projections.json`; extend `skills-governance.schema.json` + unit tests for `pack` filtering (`L0–L2` first per `A2`).
- **Wave P2-1 · 4 Consolidations (1-by-1 via `spec-harden` + `task-eval.cjs`):**
  1. `spec-commit` + `spec-commit-push-pr` → `spec-git-landing` (`mode:commit-only | full-pr`) — update all callers (`spec-lfg`, `spec-work`, `spec-debug`, etc.).
  2. `spec-compound-refresh` → `spec-compound` (`mode:refresh`).
  3. `spec-write-tasks` → `spec-plan` (`mode:tasks`, preserving `spec-first tasks` CLI & schema contracts).
  4. `spec-simplify-code` → `spec-code-review` (`mode:simplify`).
  - **Exit Gate per Consolidation:** `spec-harden` A/B `bench`, `task-eval.cjs` regression check on `ai-qianxing2/gpt-6.3-astra`, fresh read-only `research` subagent review, and full 9-host retirement integration test (`retired-skill-migration.integration.test.js`).
- **Wave P2-2 · CLI Pack Selection & v2.0 Migration Preview:** Implement `--packs` / `core` default in `spec-first init` + `spec-first doctor`, dry-run migration diff preview across 9 hosts, and SemVer v2.0 release notes + `CHANGELOG.md`.
- **Wave P2-3 · Global Closeout:** Verify `catalog-audit --max-catalog-tokens 1000` (for Core default), full `npm test` (`unit`, `smoke`, `integration`), `npm run build`, and package-tarball upgrade lifecycle test from `1.16.x → 2.0.0`.

## 4. Closeout Verification & Measured Gaps (`2026-12-29`)

- **Executed Waves:** `P2-0` (`c95c982cb`), `P2-1a` (`417a5ee4c`), `P2-1b` (`125c500be`), `P2-1c` (`385cf31ab`), `P2-1d` (`caefca843`), `P2-2` (`6f3d4bd21`), `P2-3` (`ad96b8cdf` + post-closeout P1–P2 budget/eval polish).
- **Skill & Discovery Footprint:**
  - Bundled skills consolidated from `36` → `32` (`high_confusion_pairs_count = 0`, `missing_exclusion_cues_count = 0`, `cross_skill_boilerplate_clusters = 0`, full-bundle `total_description_est_tokens = 1,675` / `6,646` description bytes).
  - Default `core` pack comprises `20` skills (`3,812` description bytes, `961` `est_tokens`, meeting `<= 1,000` via `catalog-audit --max-catalog-tokens 1000` enforced in `tests/unit/phase2-pack-governance.test.js`) vs Phase 1 `2,777` `est_tokens`; `5` optional packs cover the remaining `12` domain skills.
  - Stale pre-consolidation references in `scripts/evals/build-outcome-judges.cjs`, `scripts/spec-write-tasks/run-output-evals.js`, and `scripts/spec-write-tasks/analyze-task-pack-quality.js` updated to consolidated Phase 2 targets (`spec-code-review`, `spec-git-landing`, `spec-compound`, `spec-plan`).
- **Remaining Operational Boundaries (Not Bugs):**
  1. **SemVer `2.0.0` release & push:** `package.json` stays at `1.16.3` pending explicit release authorization (`release-skills`) and `git push`.
  2. **Host mirror refresh & live optional evals:** Generated host mirrors inside this repository await user-triggered `spec-first init`; `realDogfood` Graphify integration tests (`2` conditional cases) and live-model evals remain opt-in.

## 5. Post-Closeout CR Remediation (`2026-12-29`)

独立审查后继续执行的修复已完成，未改变 SemVer、宿主 runtime 刷新或发布授权边界：

- `src/cli/state.js` 现在对 `workflowSkills` 与普通 `skills` 使用相同的共享 `.agents/skills` 消费者保护。Codex 收缩可选包时，仍被 ZCode、Pi 或 agy state 消费的 workflow 会保留，最后一个消费者退出后才清理。
- `src/cli/plugin-governance.js` 与 `src/cli/local-config.js` 将项目级 `spec_first_packs` 作为 local config fallback，并由 init 原子更新该键，同时保持其他配置行与注释。解析优先级为显式 `--packs`、local config、宿主 managed state、1.x 已安装包探测、`core` 默认。`--all-repos` 的父工作区保持 advisory-only，不写 repo-local pack 配置，显式选择只在 child repo 计划中持久化。
- `tests/unit/managed-removal-ownership.test.js` 覆盖 Codex/ZCode、Codex/Pi、Codex/agy 三组共享 workflow shrink。`tests/integration/v2-packs-and-upgrade.integration.test.js` 的 1.x → 2.0 升级路径改为覆盖 `getSupportedPlatforms()` 返回的九个宿主，并验证 local config 保留与更新。
- `docs/catalog/runtime-capabilities.md` 已由 `npm run docs:runtime-catalog` 重新生成，消除 checked-in catalog drift。
