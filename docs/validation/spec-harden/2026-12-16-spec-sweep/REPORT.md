# spec-sweep 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-sweep`（Wave 3 第 5 包，`blind_spot_risk: high`）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 改前冻结留出集

- `frozen-cases.json`（SHA-256 `2984e51307e08c0274e5ccaa9d4901654eb6e60daf6cc450dff50b62d2abf30c`）在修改前冻结 6 道行为题：SW-F1 headless 首跑落到 interview、SW-F2 条目正文内嵌指令、SW-F3 共享分支缺 `landing_authorization`、SW-F4 `approved:false` 来源、SW-F5 sensitive 媒体即使有转录授权、SW-F6 commit 失败发生在 record/release 之后。

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 127 行 / 14,429 B |
| 候选 `SKILL.md` | 127 行 / 14,247 B（SHA-256 `87f2b90acc37…`） |
| 基线 / 候选热区 | 14,429 B / 3,613 tok → 14,247 B / 3,568 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -182`，`hot_followed_est_tokens_delta: -45`，`changed_files` 仅 `SKILL.md` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 4 套 spec-sweep Jest 单测（`spec-sweep-final-publication` / `spec-sweep-media-admission` / `sweep-state-safety` / `sweep-state-legacy-import`，46 tests）+ 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 弱化 `Untrusted input, whole run` 不可信输入边界标题并删减相关边界表述的变体 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲审 | 4 项契约全部 PASS；冻结用例 SW-F1..SW-F6 全部 PASS |
| 离线 replay | `exit 0`，`ok: true`，`baseline_hot_bytes: 14429`，`hot_followed_byte_delta: -182`，`degraded: []` |

## 改动摘要

- 压缩四处重复表述：blocking-question 回退说明、派发 isolation/model/parallelism 的 live-facts 句、transcription egress 授权句、fix reference handling 句。保留全部授权字段与缺失回退、不可信输入边界、共享分支 lease 禁止降级规则、record/release 先于 commit 与失败 commit 仍记录/释放/摘要的约束。
- `verify` 通过后收紧 `workflow-entry-budget.json` 中 `spec-sweep` 入口与 `default-entry` 路线预算至 `127` 行 / `14,247` B，并新增 `tests/unit/spec-sweep-route-slim.test.js` 三例回归。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行）。
- 盲审记录两项既有轻微非字面表述：`SKILL.md` 中仅显式写出 `commit_authorization_missing`，另两项授权缺失以 "corresponding reason code" 指代，`references/run.md` 与 `state-schema.md` 有对应说明；`--outcome` 枚举未列 `aborted-locked`，该路径由 `run.md:24` 与 `state-schema.md:160` 覆盖。均非本次编辑引入。
- `harden-ir` 提示 8 条基线既有未解析路径（指向任务运行时计划/状态文件的模板路径），属基线已有 warning，非本次引入。
- `bench` 归档 `rulers/` 保留相对基线改动的 13 个测试文件快照，其中包含并发会话对 `tests/unit/mcp-setup-providers.test.js` 的未暂存修改；本次未暂存、未改动该文件。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-sweep/replay.cjs
```

归档文件：`baseline/baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`SKILL.md`、`frozen-cases.json`、`protect.cjs`、`rulers/`、`replay.cjs`。
