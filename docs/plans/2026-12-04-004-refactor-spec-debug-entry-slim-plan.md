---
title: "spec-debug 入口瘦身与一跳引用重构 - Plan"
type: refactor
date: 2026-12-04
status: completed
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# `spec-debug` 入口瘦身与一跳引用重构计划

## 1. 背景与目标

- **问题事实**：`skills/spec-debug/SKILL.md` 当前为 `372` 行 / `38,554 B`，带行号首读（`cat -n`）实测 **`41,158 B`**，超过 Codex 实测首读截断线 `40,108 B`，是全仓 35 个 Skill 中最后一个存在单入口带行号截断风险的文件；同时占 `spec-debug.local-diagnose-and-repair` 必读路线（`58,192 B`）的 66%。
- **目标**：
  1. 将 `skills/spec-debug/SKILL.md` 压降至 **`<= 28,000 B`**（带行号 `< 30,000 B`），使全仓 35/35 个 Skill 单入口 100% 脱离 `40,108 B` 截断线。
  2. 一跳抽离两份条件参考文档：`references/triage-and-escalation-details.md`（Issue 拉取、环境核查清单、Brainstorm 触发信号、Smart Escalation 矩阵）与 `references/post-fix-closeout.md`（Phase 4 Simplify/Review/Residual 详述、结构化验证命令模板、Learning Capture 细则）。
  3. 保持全部既有 `spec-debug` / `dispatch-authorization` / `anti-rationalization` / `plugin-modules` 测试 100% 通过，收紧 `workflow-entry-budget.json` 中 `skills.spec-debug` 与 `routes.spec-debug.local-diagnose-and-repair` 预算并归类新 `on_demand` 引用。
  4. 刷新 8 宿主运行时投影，并在独立只读 Codex 新会话中完成自然入口诊断实测与诚实收口。
- **非目标**：不改变 `references/investigate.md`、`references/fix.md`、`references/anti-patterns.md` 的契约语义；不改动任何脚本。

## 2. 实施单元（U1–U4）

| 单元 | 范围 | 交付产物 | 验收标准 |
| --- | --- | --- | --- |
| **U1** | 入口瘦身与一跳抽离 | `skills/spec-debug/SKILL.md` + 2 份新 `references/*.md` | `SKILL.md <= 28,000 B`；`cat -n < 30,000 B`；全部既有 `spec-debug` 合同测试通过 |
| **U2** | 路由单测与预算收紧 | `tests/unit/spec-debug-entry-routing.test.js`、`src/cli/contracts/workflow-entry-budget.json` | `lint:workflow-entry-budget`、`lint:skill-entrypoints`、`plugin-modules.test.js` 全绿 |
| **U3** | 8 宿主运行时投影刷新 | `node bin/spec-first.js init --<host> -y`（8 宿主） | `.agents/skills/spec-debug/SKILL.md` 零漂移；`cat -n < 30,000 B`；`doctor --codex --claude` 正常 |
| **U4** | 独立实测与收口 | `docs/validation/2026-12-04-spec-debug-entry-slim/README.md`、`CHANGELOG.md` | 独立只读 Codex 新会话诊断实测 0 截断、0 加载 `post-fix-closeout.md`；`honest-closeout` 返回 `verified`；计划状态转 `completed` |
