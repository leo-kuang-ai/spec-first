# `spec-work` 默认必读路线分层减负验证记录（2026-12-04）

关联实施计划：[2026-12-04-003-refactor-spec-work-route-slim-plan.md](../../plans/2026-12-04-003-refactor-spec-work-route-slim-plan.md)

## 1. 结论摘要

- **默认必读路线实降（已确认 / `confirmed`）**：`spec-work.default-implement`（9 份必读文件）从 `1,097` 行 / `141,508 B` 压降至 **`1,000` 行 / `128,299 B`**（净降 `-97` 行 / `-13,209 B`），保持全部既有 `spec-work` 门禁与唯一 owner 断言 100% 通过。
- **三处按需分支一跳抽离（已确认 / `confirmed`）**：
  - `references/execution-strategy.md` -> 新增 `references/parallel-and-recovery-details.md`（`4,361 B`）
  - `references/feedback-and-tests.md` -> 新增 `references/test-design-and-proof-catalog.md`（`4,837 B`）
  - `references/shipping-workflow.md` -> 新增 `references/pr-checklist-and-ops-validation.md`（`2,853 B`）
- **自动化验证（已确认 / `confirmed`）**：17 组关联测试（`196/196` 用例全绿，含全部既有 `spec-work` / `ce-*` / `core-skill-handoff` / `dispatch-authorization` / `workflow-entry-budget` / `plugin-modules` 及新增 `spec-work-route-slim.test.js`）、`lint:workflow-entry-budget`（`35 skills, 6 routes, 0 failures`）、`lint:skill-entrypoints`（`497 files scanned`）、`test:release:governance`、8 宿主 `spec-first init` 与 `doctor --codex --claude` 全部通过。
- **独立只读 Codex 新会话实测（已确认 / `confirmed`）**：单文件注释小任务分流实测全程 `0` 截断，**0 加载** 3 个新抽离的按需参考文件，准确给出 `bare prompt -> Trivial` + `inline` 策略、`dispatch_authorization_missing`、最小验证闭环及诚实只读边界。

## 2. 体量与基线对比

| 指标 | 减负前基线 | 2026-12-04 减负后 | 变化 |
| --- | ---: | ---: | --- |
| `spec-work.default-implement` 总行数 | 1,097 行 | 1,000 行 | -97 行（-8.8%） |
| `spec-work.default-implement` 总字节数 | 141,508 B | 128,299 B | -13,209 B（-9.3%） |
| `workflow-entry-budget.json` `on_demand` | 7 个文件 | 10 个文件（新增 3 个按需分支全归类） | 强制防回涨 |

## 3. 独立 Codex 新会话实测（U4）

测试环境：本机 `codex-cli 0.172.0`，独立只读临时会话（`codex exec --sandbox read-only --ephemeral --json`），原始轨迹归档于 `.spec-first/workflows/spec-work/spec-first/2026-12-04-spec-work-route-slim/u4-eval/`。

- **场景**：单文件小任务只读执行前分流与策略评估（为 `scripts/lint-workflow-entry-budget.js` 补一行 CLI 用法注释）。
- **截断情况**：`0` 截断。
- **按需加载核验**：`parallel-and-recovery-details.md`（0 次）、`test-design-and-proof-catalog.md`（0 次）、`pr-checklist-and-ops-validation.md`（0 次）。
- **质量核验**：准确归类 `bare prompt -> Trivial` + `inline`，正确记录 `dispatch_authorization_missing` / `capability_probe: not_applicable`，给出最小验证命令并严守只读边界。
