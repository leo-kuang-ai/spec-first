# spec-prd 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-prd`（Wave 1 第 1 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 191 行 / 27,192 B（SHA-256 `e388a200f187…`） |
| 候选 `SKILL.md` | 173 行 / 21,921 B（SHA-256 `b3cad0229ae1…`） |
| 路由合同调整 | 将 `assets/templates/*.md` 与 `assets/overlays/securities.md` 登记为 `default-entry.on_demand`（首轮按需模板不再计入入口热区） |
| 原合同热区（基线） | 67,758 B / 16,956 tok（入口 + 8 个直链模板） |
| 调整后基线热区 | 27,192 B / 6,806 tok（仅 `SKILL.md`） |
| 候选热区 | 21,921 B / 5,486 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -5271`，`hot_followed_est_tokens_delta: -1320`，`tier_changes: []` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 8 套 spec-prd Jest 单测 + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 删除停止点与 `report-only` 后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲测 | 4 项行为 + 1 项不变量完整性全部 PASS；记录 1 处既有轻微文档指针错位（见“未测边界与残留”） |

## 改动摘要

- 保留 WHAT/HOW 边界、证据标签、Decision Card、四类合法停止点、Pre-Write Closure Gate、validate report-only 零写盘、0-1 路由 `spec-brainstorm`、finalize 独占 readiness receipt 字段等全部行为约束。
- 合并入口中重复的执行步骤与参考文件触发描述，模板/证券 overlay 改为按需声明，避免首轮即计入热区。
- 不修改任何既有 tests 断言；verify 封存后才收紧 `workflow-entry-budget.json`（入口与 `default-entry` 路线：173 行 / 21,921 B）与 `spec-prd-entry-routing.test.js` 上限。

## 未测边界与残留

- 未做真实宿主模型激活验证（`spec-first init` 六/九宿主同步与真机会话验证在整轮收尾统一执行）。
- `bench` 保护探针只覆盖既有可通过的 8 套 Jest 单测；仓库中其余 spec-prd 单测依赖已被上游提交移除的 `evals/` 夹具，属于基线已有的失败，不在本次范围。
- 盲审发现既有轻微指针错位：`references/prd-readiness-lens.md:43` 与 `references/prd-output-template.md:219` 指向 `SKILL.md` 的 `Closure-disposition razor`，实际权威定义在 `references/phase1-analysis-and-closure.md:31`（非本次改动引入，不阻断行为）。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-prd/replay.cjs
```

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`（基线期合同，确认 SHA-256 `fd0dd74d443e…`）、`SKILL.md`、`protect.cjs`、`replay.cjs`。
