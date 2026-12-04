---
title: "spec-work 默认必读路线分层减负 - Plan"
type: refactor
date: 2026-12-04
status: completed
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# `spec-work` 默认必读路线分层减负计划

## 1. 背景与目标

- **问题事实**：`workflow-entry-budget.json` 中 `spec-work` 的 `default-implement` 必读路线为 `1,097` 行 / `141,508 B`，其中 `shipping-workflow.md`（`38.6 KB`）、`execution-strategy.md`（`28.4 KB`）与 `feedback-and-tests.md`（`16.5 KB`）三份占近 60%，内嵌了并行波次合同、断点恢复、高风险证明强度清单、PR 运维验证模板与 PR Checklist 等按需分支。
- **目标**：
  1. 在不破坏任何既有 `spec-work` / `plugin-modules` / `spec-lfg` 合同测试的前提下，将 3 处低频/按需分支一跳抽离为 `on_demand` 参考文件：`references/parallel-and-recovery-details.md`、`references/test-design-and-proof-catalog.md`、`references/pr-checklist-and-ops-validation.md`。
  2. 将 `spec-work.default-implement` 必读路线体量实打实压缩 **~15–17 KB**，收紧 `workflow-entry-budget.json` 并登记新增 3 个 `on_demand` 引用。
  3. 刷新 8 宿主运行时投影，并在独立只读 Codex 新会话中完成自然入口核验与诚实收口。
- **非目标**：不改变 `verification-run-summary` / `honest-closeout` / `plan-status` / `working-tree-fingerprint` 脚本逻辑与门禁语义。

## 2. 实施单元（U1–U4）

| 单元 | 范围 | 交付产物 | 验收标准 |
| --- | --- | --- | --- |
| **U1** | 3 处按需分支一跳抽离 | 3 个新 `references/*.md` + 瘦身后的 3 份必读文件 | 全部既有 `spec-work` / `ce-*` / `plugin-modules` 合同测试 100% 通过 |
| **U2** | 路由测试与预算收紧 | `tests/unit/spec-work-route-slim.test.js`、`src/cli/contracts/workflow-entry-budget.json` | `lint:workflow-entry-budget`（`default-implement` 下降并归类全部 3 个新 `on_demand` 文件）与 `lint:skill-entrypoints` 0 报错 |
| **U3** | 8 宿主运行时投影刷新 | `node bin/spec-first.js init --<host> -y`（8 宿主） | `.agents/skills/spec-work/references/` 零漂移；`doctor --codex --claude` 正常 |
| **U4** | 独立实测与收口 | `docs/validation/2026-12-04-spec-work-route-slim/README.md`、`CHANGELOG.md` | 独立只读 Codex 新会话常规单单元执行路由核验 0 截断、0 加载 3 个按需文件；`honest-closeout` 返回 `verified`；计划状态转 `completed` |
