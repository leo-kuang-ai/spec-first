# spec-simplify-code 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-simplify-code`（Wave 3 第 4 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 111 行 / 14,389 B |
| 候选 `SKILL.md` | 110 行 / 14,223 B |
| 基线热区 | 16,725 B / 4,190 tok |
| 候选热区 | 16,559 B / 4,149 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -166`，`hot_followed_est_tokens_delta: -41`，`changed_files` 仅 `SKILL.md` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 3 套仓库契约 Jest 单测（`project-graph-consumption-contracts` / `skill-source-language` / `private-scratch-migration-contracts`）+ 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 将 `Never simplify away a safety check` 改为弱化表达后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲审 | 5 项全部 PASS（scope/authorization、dispatch/worker 边界、行为保持、一致性/悬空引用、无回归） |

## 改动摘要

- 压缩 Step 1 blocking-question 回退说明与 Step 2 派发 live-facts 说明，并统一 `model override`/`bounded parallelism` 用语；保留相同授权字段、缺失回退、inline 覆盖限制与不静默跳过约束。
- `verify` 通过后收紧 `workflow-entry-budget.json` 的 `spec-simplify-code` SKILL 预算为 `110/14223`，新增 `tests/unit/spec-simplify-code-route-slim.test.js` 三例回归。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行）。
- 该 Skill 现有专属 `ce-outcome-judge-calibration` 单测依赖上游提交已移除的 `evals/` 夹具，属于基线已有失败，未纳入保护探针；保护探针改用 3 套基线通过的跨技能契约测试。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-simplify-code/replay.cjs
```

已执行：`exit 0`，`ok: true`，`baseline_hot_bytes: 16725`，`hot_followed_byte_delta: -166`，`hot_followed_est_tokens_delta: -41`，`passed: true`，`receipt_verified: true`，`degraded: []`。

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`SKILL.md`、`protect.cjs`、`rulers/`、`replay.cjs`。
