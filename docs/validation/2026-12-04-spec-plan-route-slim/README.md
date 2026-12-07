# `spec-plan` 默认必读路线分层减负验证记录（2026-12-04）

关联实施计划：[2026-12-04-002-refactor-spec-plan-route-slim-plan.md](../../plans/2026-12-04-002-refactor-spec-plan-route-slim-plan.md)

## 1. 结论摘要

- **默认必读路线实降（已确认 / `confirmed`）**：`spec-plan.default-plan`（11 份必读文件）从 `1,887` 行 / `206,530 B` 压降至 **`1,643` 行 / `188,306 B`**（净降 `-244` 行 / `-18,224 B`），且不触碰跨 skill 共享的 `markdown-rendering.md`、不改动 `tests/helpers/plan-contract.js`。
- **三处条件分支一跳抽离（已确认 / `confirmed`）**：
  - `references/plan-handoff.md` -> 抽离 `references/issue-creation.md`（`4,504 B`）
  - `references/plan-sections.md` -> 抽离 `references/plan-sections-optional.md`（`5,331 B`）
  - `references/research.md` -> 抽离 `references/external-research.md`（`4,437 B`）
- **自动化验证（已确认 / `confirmed`）**：16 组关联测试（`200/200` 用例全绿，覆盖全部既有 `spec-plan` 合同、`requirements-rendering-parity`、`workflow-entry-budget`、`plugin-modules` 及新增 `spec-plan-route-slim.test.js`）、`lint:workflow-entry-budget`（`35 skills, 6 routes, 0 failures`）、`lint:skill-entrypoints`（`494 files scanned`）、`test:release:governance`、8 宿主 `spec-first init` 与 `doctor --codex --claude` 全部通过。
- **独立只读 Codex 新会话实测（已确认 / `confirmed`）**：常规单仓规划（为 `scripts/lint-workflow-entry-budget.js` 增加 `--skill <name>`）全程 `0` 截断，**0 加载** `issue-creation.md`、`plan-sections-optional.md` 与 `external-research.md`，产出了准确的 Goal Capsule、关键技术决策、实现单元与验证命令，并诚实报告只读限制。

## 2. 体量与基线对比

| 指标 | 减负前基线 | 2026-12-04 减负后 | 变化 |
| --- | ---: | ---: | --- |
| `spec-plan.default-plan` 总行数 | 1,887 行 | 1,643 行 | -244 行（-12.9%） |
| `spec-plan.default-plan` 总字节数 | 206,530 B | 188,306 B | -18,224 B（-8.8%） |
| `workflow-entry-budget.json` `on_demand` | 19 个文件 | 22 个文件（新增 3 个条件分支全归类） | 强制防回涨 |

## 3. 独立 Codex 新会话实测（U4）

测试环境：本机 `codex-cli 0.172.0`，独立只读临时会话（`codex exec --sandbox read-only --ephemeral --json`），原始轨迹归档于 `.spec-first/workflows/spec-work/spec-first/2026-12-04-spec-plan-route-slim/u4-eval/`。

- **场景**：常规单仓功能只读规划（为 `scripts/lint-workflow-entry-budget.js` 增加 `--skill <name>`）。
- **截断情况**：`0` 截断。
- **按需加载核验**：`issue-creation.md`（0 次）、`plan-sections-optional.md`（0 次）、`external-research.md`（0 次）。
- **质量核验**：准确识别 `lint()` 正向与反向核对范围、`--json` 单键输出及参数错误退出码 `2`，未修改任何文件或越权运行实现测试。
