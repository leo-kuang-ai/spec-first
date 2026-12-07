---
title: "spec-runtime-setup 入口瘦身与一跳引用重构 - Plan"
type: refactor
date: 2026-12-04
status: completed
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# `spec-runtime-setup` 入口瘦身与一跳引用重构计划

## 1. 背景与目标

- **问题事实**：`skills/spec-runtime-setup/SKILL.md` 当前为 `390` 行 / `64,860 B`，是全仓唯一逼近 `65,536 B` 工具读取上限的单入口 Skill（且远高于 Codex 带行号实测截断线 `40,108 B`）。其中多仓工作区图谱（`13.9 KB`）、Provider/宿主模式细则（`14.4 KB`）与输出结构/边界清单（`10.2 KB`）导致普通单仓诊断或安装首读承受大量无关上下文。
- **目标**：
  1. 将 `skills/spec-runtime-setup/SKILL.md` 压降至 **`<= 36,000 B`**（目标 `28–32 KB`，带行号单读 `< 35 KB`），实现单次 0 截断完整可读。
  2. 抽离 3 个一跳参考文档：`references/workspace-graph-multi-repo.md`、`references/provider-and-host-modes.md`、`references/output-and-boundaries.md`，不膨胀既有 `references/` 文件。
  3. 保持既有全部 `spec-runtime-setup`、`mcp-setup`、`plugin-modules` 与 9 宿主投影断言 100% 通过。
  4. 收紧 `src/cli/contracts/workflow-entry-budget.json` 并登记 `routes["spec-runtime-setup"]`，刷新 8 个已初始化宿主运行时投影，并在独立只读 Codex 新会话中完成正负例自然入口实测闭环。
- **非目标**：不修改 `scripts/setup.cjs` 或任何 Node 逻辑；不改变 `setup-registry.v11` schema；不手改 `.agents/` 等生成物。

## 2. 实施单元（U1–U4）

| 单元 | 范围 | 交付产物 | 验收标准 |
| --- | --- | --- | --- |
| **U1** | 入口瘦身与一跳参考拆分 | `skills/spec-runtime-setup/SKILL.md` + 3 个新 `references/*.md` | `SKILL.md <= 36,000 B`；保留全部 7 组测试与多宿主投影锚点；既有 3 个 `references/*.md` 零改动 |
| **U2** | 路由单测与预算锁死 | `tests/unit/spec-runtime-setup-entry-routing.test.js`、`src/cli/contracts/workflow-entry-budget.json`、`tests/unit/workflow-entry-budget.test.js` | 全量 `spec-runtime-setup` / `mcp-setup` / `plugin-modules` / `workflow-entry-budget` 测试全绿；`lint:workflow-entry-budget` 与 `lint:skill-entrypoints` 0 报错 |
| **U3** | 8 宿主运行时投影刷新 | `node bin/spec-first.js init --<host> -y`（8 宿主） | `.agents/skills/spec-runtime-setup/SKILL.md` 零漂移；`cat -n` 单读 `< 36,000 B`；`doctor --codex --claude` 正常 |
| **U4** | 独立 Codex 正负例实测与收口 | `docs/validation/2026-12-04-spec-runtime-setup-entry-slim/README.md`、`CHANGELOG.md` | 正例（单仓诊断/安装规划）0 截断且按需加载；负例（纯语义问题 route-out）0 截断且 0 读取重型 `references/`；`honest-closeout` 返回 `verified`；计划状态转 `completed` |
