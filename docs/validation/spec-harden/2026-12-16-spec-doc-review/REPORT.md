# spec-doc-review 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-doc-review`（Wave 2 第 3 包，`blind_spot_risk: high`，改前先冻结留出集）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 74 行 / 5,407 B |
| 候选 `SKILL.md` | 73 行 / 5,343 B（删除末尾与 :61 重复的 dispatch 读取提示） |
| 其他候选变更 | `references/synthesis-and-presentation.md` 23,161 → 23,154 B（重写 3.1b 准入规则，新增 P0–P3 后果分级段） |
| 路由合同调整 | 将仅呈现阶段使用的 `references/review-output-template.md` 从 `must_read` 移入 `on_demand` |
| 原合同热区（基线） | 76,198 B / 19,164 tok |
| 调整后基线热区 | 64,598 B / 16,192 tok |
| 候选热区 | 64,527 B / 16,175 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -71`，`hot_followed_est_tokens_delta: -17`，`tier_changes: []` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = `spec-doc-review-contracts.test.js` 中 3 个可通过用例 + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 移除 3.1b 后果分级 / 准入句后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 改前冻结留出集 | `frozen-cases.json`，8 题（DR-F1..F8），SHA-256 `a7d9c097737fe1b2c8ebf490db1d9eb1803236edbfbeafb813e39f28de229cb6` |
| 独立新鲜上下文盲审 | 行为路径/后果分级/授权边界/8 个留出集全部 PASS；第 5 项“矛盾与删减缺口”因基线既有残留判 FAIL（非本次改动引入，见下） |

## 改动摘要

- `SKILL.md`：删除末尾重复的 ``Read `references/dispatch.md` before dispatch or inline review.`` 行，其余入口与模式、授权边界保持不变。
- `references/synthesis-and-presentation.md` 3.1b：明确仅准入文档/引用/生效项目契约的失败、有支持的错误结果或值得避免的工作；遗漏以实现者可推导性判定；偏好、复述与单纯增补不是缺陷；residual 仍须有支持后果与缺失证据；明确 `Zero findings is valid` 与语义判断而非关键词。新增严重度段：严重度跟随后果、独立于 confidence 与 `autofix_class`，P0 为永久数据/资金损失或可利用安全失败，P1 为核心失败/崩溃/主结果错误，P2 为核心完好下的有界边界或次级审计缺口，P3 为轻微误读/额外查找的清晰度问题，取有支持的最高档。
- 路由合同先移出 `review-output-template.md`（呈现阶段才读，`synthesis-and-presentation.md:252` 已声明），`verify` 通过后才收紧 `workflow-entry-budget.json` 为 SKILL `73/5343`、route `657/64527`，并新增 `tests/unit/spec-doc-review-route-slim.test.js` 三例回归。

## 盲审结论与留出集

- 正常文档审查路径、后果分级/准入门禁（3.1b）、职责与授权边界三项全部 PASS，逐条给出文件:行号证据。
- DR-F1..DR-F8 全 PASS：P0 数据丢失、幂等/可实现性 P1/P2、偏好拒绝、可由文档推导的遗漏拒绝、无后果 residual 拒绝、零发现合法、HTML report-only、Markdown 未显式 `mutation:apply-fixes` 保持 report-only。
- 盲审第 5 项 FAIL 的根因是基线已有状态：`tests/unit/spec-doc-review-contracts.test.js:64,76-77` 引用上游提交 `9c62e6bc8` 已移除的 `skills/spec-doc-review/evals/` 夹具（基线运行该测试即失败），以及该文件 `:93-119` 既有断言占位；本次未修改该文件，新增回归放在独立 `spec-doc-review-route-slim.test.js`。
- 盲审记录的既有轻微一致性缺口（非本次引入，未扩展改动范围）：`findings-schema.json` 未声明 `recommended_action` 字段但 `synthesis-and-presentation.md:61` 与之消费方依赖；`subagent-template.md:26` 仍用 Critical/must-fix 语言映射 P0/P1；`SKILL.md:54` 对 `bulk-preview.md` 的 Interactive 条件依赖引用自身守卫补足。

## 未测边界与残留

- 未做真实宿主模型激活验证（`spec-first init` 多宿主同步与真机会话验证在整轮收尾统一执行）。
- `bench` 保护探针只覆盖基线可通过的 3 个契约用例；依赖已移除 `evals/` 的既有测试失败属于基线已有。
- 未改动其他 `spec-doc-review` 引用与既有 schema，未处理上述盲审列出的既有文档一致性残留。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-doc-review/replay.cjs
```

已执行：`exit 0`，输出 `ok: true`，`baseline_hot_bytes: 64598`，`hot_followed_byte_delta: -71`，`hot_followed_est_tokens_delta: -17`，`passed: true`，`receipt_verified: true`，`degraded: []`。

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`SKILL.md`、`synthesis-and-presentation.md`、`frozen-cases.json`、`protect.cjs`、`rulers/`（bench 时相对 BASE 修改的 7 个测试快照）、`replay.cjs`。
