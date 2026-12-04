---
title: "核心 Skill 交接第二阶段试点计划 - Plan"
type: refactor
date: 2026-12-02
status: active
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# 核心 Skill 交接第二阶段试点计划

本阶段从 PRD 的宿主读取开始。第一阶段确认本地评审会读到 JSON 附录，也观察到同版读量波动超出预登记上限。下一轮沿用原模板，并为新目标单独校准。[第一阶段证据](../validation/2026-12-02-core-handoffs/README.md) · [十个入口路线图](../methodology/强模型时代核心Skill演化路线图.md)

| 执行顺序与负责人 | 输入、验收及停止条件 |
|---|---|
| 1 · PRD 维护者和测试负责人 | 选一个未参与调优的真实增量需求，从目标宿主自然入口记录实际可见的末尾交接约束、截断提示、恢复动作和追加字节。用独立任务校准时限。先判断能否正确恢复和使用约束，再挑一处高成本阅读做单变量比较。保住原始验例与决策权，控噪失败时保留原版。 |
| 2 · 审查与规划维护者 | 有真实非空差异或实际 Plan 接手时，按文件和重复读取定位主要成本。新题预登记两个基线、预算、改善阈值和质量反例；可观测且准入通过才试一处加载调整。 |
| 事件触发 · 交付负责人 | 下一次实际业务 UI 变更具有明确来源、浏览器能力和适用授权时验证 U1-b，保留清理至最终工作树复验的证据。 |
| 事件触发 · 需求与知识负责人 | 下一次跨会话功能沿自然生成的 Plan/Tasks 追踪规则首次丢失处。后继真实任务记录经验是否自然召回及失效判断，收集一次退回与一次通过的配对。 |

每项产出记录源版本、实际宿主、有效与失败次数、最早漏检点和最终可核对的用户行为。默认路径调整须在新任务上复验；单例只支持局部缺陷修复或下一次采样。

## 12 月 2 日执行结果

首轮取证与实验已结束，保留现行 PRD 和 Review 默认入口。现场验收继续按真实任务触发。

- **PRD**。选用尚未参与 PRD 调优的知识失效标记需求。首读截掉中段，恢复用量 31,587 B；接手者保住工单号、空原因拒绝和正式规划状态。[收到的内容与处置](../validation/2026-12-02-core-handoffs-wave2/prd.md)
- **Review**。历史两次补读中，第一次 4,085 B 全是此前未送达的内容；第二次 15,257 B 中有 3,441 B 与已送达内容重叠。另取新题做两次独立 A/A，同版读量 67,036 B 与 59,963 B，波动 7,073 B，超过预登记上限 1,536 B。按预案结束该候选，未进行 A/B。[实际区间](../validation/2026-12-02-core-handoffs-wave2/review/historical-coverage.json) · [准入裁定](../validation/2026-12-02-core-handoffs-wave2/review/allow-ab.json)
- **Plan 与现场**。一次真实 Plan 接手的可归属指导正文为 87,954 B，识别出同一源行重复 659 B。该任务直接交给 Work。当前仍缺真实业务 UI、自然跨会话 Tasks 投射、后继任务实际采用经验及一次通过对照。下次按上表触发条件采样。[现场记录](../validation/2026-12-02-core-handoffs-wave2/field.md)

## 12 月 3 日现场复核

核对本地全部 Git 引用、唯一工作树及该仓库上次盘点后的 Codex 会话。最新提交仍为 `930c5692a`，工作树中的变更属于本试点；会话增量只见试点收尾与本次核查。四个现场项目均无新增合格样本。当前计数为真实业务 UI 验收 0 次、自然跨会话 Plan → Tasks 完整样本 0 份、后继任务自然采用经验 0 次、退回与一次通过配对 0 组（已有退回 1 份）。取样范围限于本地可见记录。

## 12 月 3 日 `spec-prd` 入口瘦身落地（U1–U4 已闭环）

基于 12 月 2 日 PRD 截断取证，单开实施计划 [2026-12-03-001-refactor-spec-prd-entry-slim-plan.md](./2026-12-03-001-refactor-spec-prd-entry-slim-plan.md)（已 `completed`）将 `skills/spec-prd/SKILL.md` 从 `349` 行 / `69,655` 字节重构为 `187` 行 / `26,830` 字节（带行号单次读取 `28,139` 字节，低于 `40,108` 字节实测截断线），抽离 `references/phase1-analysis-and-closure.md` 与 `references/execution-protocols.md`，收紧 `workflow-entry-budget.json` 并刷新本仓 8 宿主投影。18 组测试与入口 lint 全绿，并已在独立只读 Codex 新会话（`codex-cli 0.172.0`）完成正例（`spec-first doctor --stale-only`）与负例（`route-out -> spec-debug`）自然入口实测（均 `0` 截断、`0` 恢复读，负例 `0` 读取 `spec-prd/references/`），详见 [验证记录](../validation/2026-12-03-spec-prd-entry-slim/README.md)。
