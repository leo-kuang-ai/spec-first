# spec-optimize 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-optimize`（Wave 3 第 1 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 180 行 / 16,498 B |
| 候选 `SKILL.md` | 172 行 / 15,972 B |
| 基线热区（default-entry） | 16,498 B / 4,126 tok |
| 候选热区 | 15,972 B / 3,995 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -526`，`hot_followed_est_tokens_delta: -131`，`changed_files` 仅 `SKILL.md` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 5 套 spec-optimize Jest 单测 + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 改写 `Mechanical-apply bar` 后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲审 | 5 项全部 PASS（contract 覆盖、phase 引用、默认值与阈值、一致性/悬空、无行为回归） |

## 改动摘要

- 将重复的 “Required-read phase references” 清单与 “Workflow sequence” 五步合并为 “Phase References And Workflow Sequence”，保留 5 个 phase 引用的按阶段读取要求与全部治理/判断段落。
- 将重复列出 Quick Start 默认值的段落压缩为指向 Quick Start 默认值并保留 `plateau_iterations` / `max_runner_up_merges_per_batch` 与 opt-in 阈值提示。
- `verify` 通过后收紧 `workflow-entry-budget.json` 为 SKILL `172/15972`、`default-entry` route `172/15972`，新增 `tests/unit/spec-optimize-route-slim.test.js` 三例回归。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行）。
- 盲审注记：合并后不再显式列出每个引用对应的 Phase 编号，但各引用文件自身声明所属 Phase 且五步顺序一致，不阻断行为。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-optimize/replay.cjs
```

已执行：`exit 0`，`ok: true`，`baseline_hot_bytes: 16498`，`hot_followed_byte_delta: -526`，`hot_followed_est_tokens_delta: -131`，`passed: true`，`receipt_verified: true`，`degraded: []`。

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`SKILL.md`、`protect.cjs`、`rulers/`、`replay.cjs`。
