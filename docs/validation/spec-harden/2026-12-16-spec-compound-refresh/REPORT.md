# spec-compound-refresh 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-compound-refresh`（Wave 3 第 2 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 166 行 / 15,340 B |
| 候选 `SKILL.md` | 160 行 / 14,920 B |
| 基线热区（default-entry，含已同步的新共享 yaml-schema） | 15,340 B / 3,840 tok |
| 候选热区 | 14,920 B / 3,735 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -420`，`hot_followed_est_tokens_delta: -105`，`changed_files` 仅 `SKILL.md` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 2 套共享契约 Jest 单测 + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 将 `Deletion requires the complete evidence gate` 改为弱化表达后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲审 | 5 项全部 PASS（workflow contract、维护规则、phase/reference 覆盖、一致性/悬空、报告与 spec-compound 关系） |

## 改动摘要

- 压缩 Refresh Order 的重复理由为一句并保留原有顺序与 pattern doc 检查要求；压缩 Interaction 收尾句；压缩 Core Rule 9 文档集设计与 Core Rule 10 delete-don't-archive 的冗长表述，保留 `git log --diff-filter=D -- docs/solutions/`、禁止 `_archived/` 等契约。
- 本包基线已包含上一包 `spec-compound` 通过共享源同步的 `references/yaml-schema.md`（不重复计为本包改动），离线复验将其纳入基线快照。
- `verify` 通过后收紧 `workflow-entry-budget.json` 为 SKILL `160/14920`、`default-entry` route `160/14920`，新增 `tests/unit/spec-compound-refresh-route-slim.test.js` 三例回归。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行）。
- 盲审注记：`no _archived/ directory` 与 `references/scope.md` 对遗留目录的条件清理语义兼容，非本次引入。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-compound-refresh/replay.cjs
```

已执行：`exit 0`，`ok: true`，`baseline_hot_bytes: 15340`，`hot_followed_byte_delta: -420`，`hot_followed_est_tokens_delta: -105`，`passed: true`，`receipt_verified: true`，`degraded: []`。

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`SKILL.md`、`skills/spec-compound-refresh/references/yaml-schema.md`（基线快照）、`protect.cjs`、`rulers/`、`replay.cjs`。
