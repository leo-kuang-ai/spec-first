# spec-debug 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-debug`（Wave 1 第 2 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 268 行 / 27,070 B |
| 候选 `SKILL.md` | 225 行 / 21,466 B |
| 基线热区 | 46,280 B / 11,600 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -5604`，`hot_followed_est_tokens_delta: -1404`，`tier_changes: []` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = `tests/unit/spec-debug-entry-routing.test.js` + 入口预算 lint + 入口治理 lint + 正文关键锚点 |
| 坏变体 | 删除关键行为锚点后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []`，热区净降 5,604 B / 1,404 tok |
| 独立新鲜上下文盲测 | 5 项行为/一致性检查全部 PASS，4 条轻微建议记录在“未测边界与残留” |

## 改动摘要

- 合并入口重复排障步骤，保留诊断/解释只读、已授权修复（`commit_authorization: authorized` / `landing_authorization: authorized`）、流水线返回（`mode:pipeline-return`）三类授权边界，以及 red-capable loop、Causal chain gate、生成运行时镜像禁止手改等约束。
- 预算收紧为入口 `225 行 / 21,466 B`、`local-diagnose-and-repair` 路线 `404 行 / 40,676 B`；`tests/unit/spec-debug-entry-routing.test.js` 上限 28,000 → 21,466，并新增断言“诊断、已授权修复和流水线返回各自保留授权边界”。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行 `spec-first init` 与零漂移检查）。
- 保护探针仅纳入基线可通过的 `spec-debug-entry-routing.test.js`；仓库中其他 spec-debug 单测依赖上游提交已移除的 `skills/spec-debug/evals/` 夹具，属基线已有失败，不在本次范围。
- 盲审轻微建议（均为既有行为表述粒度，不阻断）：诊断模式缺显式“不写盘”禁令；pipeline-return 遇到设计/产品冲突时正文只写 `needs-human` 未含 `blocked` 细分；参考文件相对路径写法有歧义；pipeline-return 与本地验证记录写入关系未在正文显性排除。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-debug/replay.cjs
```

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`（基线期合同）、`SKILL.md`、`protect.cjs`、`rulers/tests/unit/spec-prd-entry-routing.test.js`（bench 时已收紧的相邻标尺快照）、`replay.cjs`。
