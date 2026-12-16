# spec-brainstorm 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-brainstorm`（Wave 2 第 2 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 78 行 / 8,661 B |
| 候选 `SKILL.md` | 76 行 / 8,398 B（-263 B） |
| 原路线合同热区（`default-brainstorm`，11 文件） | 97,862 B / 24,959 tok |
| 路由合同调整 | 按 `output-mode.md` 与 `plan-write.md` 已声明的写入阶段加载规则，将 `references/plan-write.md`、`references/brainstorm-sections.md`、`references/markdown-rendering.md` 移入 `on_demand` |
| 调整后基线热区（8 文件） | 66,038 B / 16,560 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -263`，`hot_followed_est_tokens_delta: -66`，`tier_changes: []` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 3 套 spec-brainstorm Jest 单测 + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 删除 `spec-pov` 路由与 `artifact_readiness: requirements-only` 后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []`，较调整后基线净降 263 B / 66 tok |
| 独立新鲜上下文盲测 | 5 项全部 PASS；仅记录若干非阻断既有文档观察（见下） |

## 改动摘要

- 压缩 `SKILL.md` 中重复说明与冗长表述，保留 Lightweight chat / durable 路线分流、`spec-pov` 外部裁决路由、`worker_dispatch_authorization` 与 inline/serial 降级、`OUTPUT_FORMAT` 互斥、Markdown `status: active` 与 HTML 无生命周期元数据、`spec-unified-plan/v1`/`artifact_readiness: requirements-only`/`product_contract_source: spec-brainstorm`、Goal Capsule+Product Contract（无 Goal Launch Block/Reader Index）、`settled-decisions` 单一 owner、空 feature description 必须询问不推进等契约。
- 预算收紧为入口 `76 行 / 8,398 B`、`default-brainstorm` 路线 `492 行 / 65,775 B`；`tests/unit/spec-brainstorm-route-slim.test.js` 新增入口字节上限与“只在写 durable plan 时加载章节/格式规则”的回归断言。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行 `spec-first init` 与零漂移检查）。
- 盲审非阻断观察（均为既有文档问题）：`references/synthesis-summary.md` 个别压缩句生硬；`html-rendering.md:60-68` 的可见导航区与 `brainstorm-sections.md` 禁 Reader Index 存在解释张力；`worker_dispatch_outcome` 无取值枚举；仓库外 `docs/contracts/workflows/spec-id-traceability.md:60` 仍指向不存在的 `skills/spec-brainstorm/references/requirements-capture.md`。
- 本 Skill 无 evals 套件，未新增 evals；保护探针覆盖仓库现有 3 套 brainstorm 单测。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-brainstorm/replay.cjs
```

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`（基线期合同）、`SKILL.md`、`protect.cjs`、`rulers/` 下 bench 时相对基线已修改的相邻标尺快照、`replay.cjs`。
