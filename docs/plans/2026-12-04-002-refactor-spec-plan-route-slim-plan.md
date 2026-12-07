---
title: "spec-plan 默认必读路线分层减负 - Plan"
type: refactor
date: 2026-12-04
status: completed
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# `spec-plan` 默认必读路线分层减负计划

## 1. 背景与目标

- **问题事实**：`workflow-entry-budget.json` 中 `spec-plan` 的 `default-plan` 必读路线高达 `1,887` 行 / `206,530 B`（全仓最重），其中 `plan-handoff.md`（`29.7 KB`）、`plan-sections.md`（`29.8 KB`）与 `research.md`（`23.7 KB`）内嵌了大量低频条件分支（Issue Tracker 创建、可选章节/写作示例、外部研究信号与三类派发细则），导致 80% 常规单仓 Markdown 计划在主路径上被迫预读大量无关上下文。
- **目标**：
  1. 在不改动 `tests/helpers/plan-contract.js` 且不破坏任何一条既有 `spec-plan` / `plugin-modules` 合同测试的前提下，将 3 块真实低频条件分支一跳抽离为 `on_demand` 参考文件：`references/issue-creation.md`、`references/plan-sections-optional.md`、`references/external-research.md`。
  2. 将 `spec-plan.default-plan` 必读路线体量实打实压缩 **~20 KB / ~240+ 行**，并收紧 `workflow-entry-budget.json` 中的 `max_lines` 与 `max_bytes` 及登记全部新增 `on_demand` 引用。
  3. 刷新 8 个已初始化宿主运行时投影，并在独立只读 Codex 新会话中完成正负例自然入口实测闭环。
- **非目标**：不触碰跨 skill 共享的 `markdown-rendering.md`（保护多 skill parity）；不通过把仍属必读的文件挪出 `must_read` 来做数字游戏。

## 2. 实施单元（U1–U4）

| 单元 | 范围 | 交付产物 | 验收标准 |
| --- | --- | --- | --- |
| **U1** | 3 处条件分支一跳抽离 | `references/issue-creation.md`、`references/plan-sections-optional.md`、`references/external-research.md` + 瘦身后的 3 份必读文件 | 全部既有 `spec-plan` / `plugin-modules` / `dispatch` 合同测试 100% 通过 |
| **U2** | 路由测试与预算收紧 | `tests/unit/spec-plan-route-slim.test.js`、`src/cli/contracts/workflow-entry-budget.json` | `lint:workflow-entry-budget`（`default-plan` 下降并归类全部 3 个新 `on_demand` 文件）与 `lint:skill-entrypoints` 0 报错 |
| **U3** | 8 宿主运行时投影刷新 | `node bin/spec-first.js init --<host> -y`（8 宿主） | `.agents/skills/spec-plan/references/` 零漂移；`doctor --codex --claude` 正常 |
| **U4** | 独立 Codex 实测与收口 | `docs/validation/2026-12-04-spec-plan-route-slim/README.md`、`CHANGELOG.md` | 独立只读 Codex 新会话常规单仓 Markdown 规划 0 加载 `issue-creation.md` 与 `external-research.md`；`honest-closeout` 返回 `verified`；计划状态转 `completed` |
