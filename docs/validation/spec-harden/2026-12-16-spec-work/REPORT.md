# spec-work 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-work`（Wave 1 第 3 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 126 行 / 15,936 B |
| 候选 `SKILL.md` | 117 行 / 14,425 B |
| 原版 `references/workspace-setup.md` | 58 行 / 6,586 B |
| 候选 `references/workspace-setup.md` | 50 行 / 4,791 B |
| 基线热区 | 128,299 B / 32,112 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -3306`，`hot_followed_est_tokens_delta: -829`，`tier_changes: []` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 7 套基线可通过的 spec-work Jest 单测 + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 删除 `commit_authorization` 锚点后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []`，热区净降 3,306 B / 829 tok |
| 独立新鲜上下文盲测 | 1–4 行为项全部 PASS；第 5 项唯一的实质缺口为既有维护性文档引用悬空（见“未测边界与残留”） |

## 改动摘要

- 把派发、工作区与提交/落地授权条件归回执行策略，合并重复步骤；保留输入分流、脏工作树重叠保护、worker 未授权时 inline/serial 降级、生成运行时镜像禁止手改、真实运行证据要求、`commit_authorization`/`landing_authorization` 独立授权，以及 Return-to-Caller 仅返回 `plan_status_completion_candidate` 且不 commit/push/写 plan 状态。
- 预算收紧为入口 `117 行 / 14,425 B`、`default-implement` 路线 `983 行 / 124,993 B`；`tests/unit/spec-work-route-slim.test.js` 上限 130,000 → 124,993。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行 `spec-first init` 与零漂移检查）。
- 仓库中另 5 套 spec-work 单测依赖上游提交已移除的 `skills/spec-work/evals/` 夹具，属基线已有失败，不在本次范围。
- 盲审发现的既有文档缺口（非本次改动引入）：`references/return-to-caller.md:41` 仍引用已移除的维护资产 `skills/spec-work/evals/` 下 `check-return-to-caller.sh` / `check-closeout-order.sh`；`references/shipping-workflow.md:185` 将 `fingerprint-helper-unavailable` 出处写作 SKILL.md，实际定义在 `references/return-to-caller.md:47`；另有 `SKILL.md:101` 未闭合粗体、`work-intake.md:19-38` 编号重复、`return-to-caller.md:19` 多余转义等格式瑕疵。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-work/replay.cjs
```

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`（基线期合同）、`SKILL.md`、`workspace-setup.md`、`protect.cjs`、`rulers/tests/unit/` 下 bench 时已收紧的相邻标尺快照（prd/debug 入口测试）、`replay.cjs`。
