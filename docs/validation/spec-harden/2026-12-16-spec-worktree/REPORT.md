# spec-worktree 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-worktree`（Wave 3 第 3 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 157 行 / 15,153 B |
| 候选 `SKILL.md` | 157 行 / 14,897 B |
| 基线热区 | 15,153 B / 3,791 tok |
| 候选热区 | 14,897 B / 3,727 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -256`，`hot_followed_est_tokens_delta: -64`，`changed_files` 仅 `SKILL.md` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 2 套 spec-worktree Jest 单测 + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 弱化 `Never force a duplicate branch checkout` 后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲审 | 5 项全部 PASS（detect 契约、create/isolate 行为、边界、一致性/悬挂引用、与 dogfood/spec-work 集成） |

## 改动摘要

- 压缩 detect 内部状态推导说明、`bash -c` 包装器与 `CLAUDE_SKILL_DIR` 解析说明、`node` 缺失时的失败说明；全部契约字段、reason_code、禁止绕过 wrapper、示例包装命令保持不变。
- `verify` 通过后收紧 `workflow-entry-budget.json` 的 `spec-worktree` SKILL 预算为 `157/14897`，新增 `tests/unit/spec-worktree-route-slim.test.js` 三例回归（字节硬顶、检测/拒绝契约、wrapper 数量与说明）。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行）。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-worktree/replay.cjs
```

已执行：`exit 0`，`ok: true`，`baseline_hot_bytes: 15153`，`hot_followed_byte_delta: -256`，`hot_followed_est_tokens_delta: -64`，`passed: true`，`receipt_verified: true`，`degraded: []`。

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`SKILL.md`、`protect.cjs`、`rulers/`、`replay.cjs`。
