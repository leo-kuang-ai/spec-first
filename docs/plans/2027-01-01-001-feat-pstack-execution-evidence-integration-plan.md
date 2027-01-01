# PStack 执行证据机制集成计划

- 状态：completed（本计划范围）
- target_repo：`/Users/kuang/xiaobu/spec-first`
- 输入来源：`/Users/kuang/knowledge/ai-coding-harness/pstack`，当前镜像提交 `b5c32a3cc6cf2cefbaf1e5c35b933d614635ad5f`，插件版本 `0.15.51`
- 目标用户：在 spec-first 中执行中长任务、恢复中断任务、审查 rebase 后变更和收口 PR 的研发人员与工作流维护者

## Goal Capsule

把 PStack 已验证的三个工程机制吸收到 spec-first 的现有合同中，使长任务和 stacked PR 的关键判断可复核、可恢复、可降级。交付后，使用者可以在一个 `spec-work` run 下追加不可变决策记录，使用一个确定性脚本判断旧验证证据是否仍与当前 patch 对应，工作流文案会把两者接入恢复与交付检查。

## 现状与范围

- 已有能力：`spec-work` 已有不可变 `run.json`、CAS 追加状态快照、worktree fingerprint 与恢复字段。`spec-handoff` 已有带 SHA-256 的跨会话 artifact。`spec-lfg` 已有 PR watch 状态机与当前 head/base 事实。
- 本次缺口：没有面向长任务的逐决策追加轨迹，没有独立的 patch 等价性事实探针，`spec-work` 与 `spec-lfg` 入口没有把这两项机制纳入可复制的使用路径。
- 不纳入：复制 PStack 的 `/tmp` 恢复笔记、第二套工作状态机、Cursor 专有模型 slug、未验证的多模型成本优化、PR/发布外部写入。

## 设计决策

1. 决策轨迹使用 run-local `decisions.jsonl`，与现有 `run.json` 和 `state/*.json` 同目录，采用 CAS 序号、链式 SHA-256 和原子追加。它记录人类可读的决策证据，不替代执行状态或验证收据。
2. patch 证据探针只准备事实，不替 LLM 宣称验证通过。它比较 `base..verified_head` 与 `base..current_head` 的稳定 patch-id，并把仅文档、测试、lint 配置漂移标成 `needs-recheck`，把行为路径漂移标成 `invalidated`。
3. 继续复用 `spec-work-run-artifact` 的 target-repo containment、safe id 和 `spec-lfg` 的工作树指纹，不引入 generated runtime 修改。

本计划完成的是第一批执行证据机制。更大范围的 PStack 39 项候选能力、跨宿主自然入口和现场收益评估不属于本计划的完成范围，继续由融合方案中的后续 M0–M5 证据门控。

## 实施单元与验收

### U1 决策日志

- 新增 `src/cli/helpers/spec-work-decision-log.js` 与 `spec-first internal spec-work-decision-log append|read`。
- 新增 `docs/contracts/workflows/spec-work-decision-ledger.schema.json`、单测和 `skills/spec-work/references/decision-ledger.md`。
- 验收：首条记录 sequence=1，错误 expected sequence 返回冲突且不写入，损坏/断链读取失败，重复 append 不覆盖历史，绝对路径、换行和疑似凭据被拒绝。

### U2 patch 等价性

- 新增 `skills/spec-lfg/scripts/patch-equivalence.cjs` 与 `tests/unit/spec-lfg-patch-equivalence.test.js`。
- 更新 `skills/spec-lfg/references/shipping-tail.md` 或 `pr-watch-loop.md`，要求在复用 verdict 前运行探针并保留输出引用。
- 验收：相同 patch-id 返回 `equivalent`，只允许路径漂移返回 `needs-recheck`，源码/配置行为漂移返回 `invalidated`，非法 ref 和非 Git 目录返回结构化失败。

### U3 文档与发布面

- 更新 `skills/spec-work/SKILL.md`、`skills/spec-lfg/references/shipping-tail.md`、`CHANGELOG.md` 和本融合方案的当前状态。
- 不运行 `spec-first init`，不手改任何 generated runtime mirror。

## 验证计划

- 最窄检查：两组新增 Jest 单测、`npm run typecheck`、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget`。
- 受影响回归：`tests/unit/spec-work-run-artifact-producer.test.js`、`tests/unit/spec-lfg-contracts.test.js`、`tests/unit/spec-lfg-pr-watch-state.test.js`。
- 真实行为：在临时 Git fixture 中执行 append/read/冲突和三类 patch 结论。
- 未验证范围：当前宿主缓存是否已重新加载 source skill，真实远端 Forge API、外部模型收益、现场返工/成本变化。

## 完成判据

- U1/U2 源码、合同、测试和入口引用可从当前 checkout 直接复核。
- 所有声明都区分脚本确认、工作流判断和未测现场收益。
- 既有 spec-work run artifact、state CAS、PR watch 和 handoff 测试保持通过。
- `patch-equivalence.cjs` 的 `patch_identity_match` 仅表示 patch 身份证据，不授予跳过当前检查的权限。
