# spec-plan 二期存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-plan`（Wave 1 第 4 包，二期）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `references/final-review.md` | 158 行 / 24,803 B |
| 候选 `references/final-review.md` | 145 行 / 21,023 B（-3,780 B） |
| 基线热区（`default-plan`，11 文件） | 183,082 B / 45,883 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -3780`，`hot_followed_est_tokens_delta: -949`，`tier_changes: []` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = `tests/unit/spec-plan-route-slim.test.js` + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 删除 5.1.5 标题与 Cross-set reconciliation 后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []`，热区净降 3,780 B / 949 tok |
| 独立新鲜上下文盲测 | 1–4 项（规划路径、Phase 5 终审与写盘、停止与不越权、写盘与交接）全部 PASS；第 5 项仅发现既有轻微文档指针问题（见下） |

## 改动摘要

- 压缩 `references/final-review.md` 中与 `intake.md` / `synthesis-summary.md` 重复的执行提示，消除跨文件重复；保留 Phase 5.1.5 门禁触发/跳过条件、Cross-set reconciliation 两对集合、写盘状态/路径/HTML vs Markdown review 模式差异、不把 launch prompt 写进文档、以及 `spec-unified-plan/v1` / Product Contract 逐字节保真与 `spec-work` 消费契约。
- 预算收紧为 `default-plan` 路线 `1622 行 / 179,302 B`（入口 `spec-plan` 维持 `123 行 / 18,428 B`）；`tests/unit/spec-plan-route-slim.test.js` 字节上限 184,000 → 179,302。

## 未测边界与残留

- 本包只覆盖 `final-review.md`；`intake.md` / `research.md` / `structure.md` / `plan-sections.md` 未在本次改稿（`preflight` 仍报告既有 11 条基线未解析引用，均为基线已有）。
- 未做真实宿主模型激活验证（整轮收尾统一执行 `spec-first init` 与零漂移检查）。
- 保护探针仅纳入基线可通过的 `spec-plan-route-slim.test.js`；`spec-plan-consumer-replay-contracts`、`spec-plan-handoff-judge`、`spec-plan-quality-contracts` 依赖已被上游提交移除的 `skills/spec-plan/evals/` 夹具，属基线已有失败。
- 盲审发现的既有轻微文档指针问题（非本次引入）：`final-review.md:74` 将 prose-economy 规则归属 `references/plan-sections.md`（实际在 `plan-sections-optional.md`，`plan-sections.md:207` 有跳转）；`final-review.md:45` / `intake.md:177` 的 `## Assumptions` 与 `synthesis-summary.md` 的 `### Assumptions` 层级不一致；`structure.md:128` 的 "Phase 4.2 Core Plan Template" 标题在现行 `structure.md` §4.2 已不存在；`structure.md:32` 文件名仅写 `-plan.md`。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-plan/replay.cjs
```

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`（基线期合同，SHA-256 `3b1a8cd3…`）、`final-review.md`、`protect.cjs`、`rulers/tests/unit/` 下 bench 时已收紧的相邻标尺快照（prd/debug/work 入口与路线测试）、`replay.cjs`。
