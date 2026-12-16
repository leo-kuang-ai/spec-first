# spec-ideate 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-ideate`（Wave 2 第 1 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 105 行 / 10,152 B |
| 候选 `SKILL.md` | 101 行 / 9,671 B（-481 B） |
| 原路线合同热区（`default-ideate`，8 文件） | 107,133 B / 26,901 tok |
| 路由合同调整 | 按 `output-mode.md` / `post-ideation-workflow.md` 已有的“写入阶段再加载”规则，将 `references/ideation-sections.md`、`references/html-rendering.md` 移入 `on_demand`，并补齐 `references/agents/issue-intelligence-analyst.md` 登记 |
| 调整后基线热区（6 文件） | 79,419 B / 19,938 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -481`，`hot_followed_est_tokens_delta: -120`，`tier_changes: []` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = `spec-ideate-route-slim.test.js` + `spec-ideate-phase-contracts.test.js` + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 删除 `external_research_authorization` 与 `spec-write-skill` 边界后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []`，较调整后基线净降 481 B / 120 tok |
| 独立新鲜上下文盲测 | 1–4 项（ideation 路径与延迟加载、授权与降级边界、输出与路由边界、保护行为）全部 PASS；第 5 项仅发现既有文档问题（见下） |

## 改动摘要

- 合并 `SKILL.md` 尾部重复的 dispatch fallback / 独立覆盖声明 / authorized-dispatch examples 表述，保留 `worker_dispatch_authorization`、`external_research_authorization`、模型分层、inline/serial 降级、`ideate_output:` 默认 `html`（pipeline 强制 `md`）、`spec-write-skill` 显式 source-first handoff 等全部约束。
- 预算收紧为入口 `101 行 / 9,671 B`、`default-ideate` 路线 `609 行 / 78,938 B`；`tests/unit/spec-ideate-route-slim.test.js` 新增入口字节上限与“写入阶段才加载状态合同/渲染引用”的回归断言，并从 `on_demand` 补齐 `agents/issue-intelligence-analyst.md`。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行 `spec-first init` 与零漂移检查）。
- 盲审发现的既有文档问题（非本次引入）：`references/decomposition.md:40` 称 Topic Axes 列在 Grounding Context 下，而 `ideation-sections.md:47-57` 将 `## Topic Axes` 定义为独立章节；`references/output-mode.md:19` 的配置注释示例 `# ideate_output: md` 与 `config-template.yaml:70` 的 `html` 示例不一致；`grounding.md` 的 `context_facts_adapter/v1` schema 比 `SKILL.md` 摘要多 `owner`/`source_refs`/`artifact_type` 字段（`grounding.md` 为必读，可恢复）。
- `bench` 保护探针仅纳入仓库现有 2 套 spec-ideate 单测；本 Skill 无 evals 套件（基线 `blind_spot_risk: high`），未补充 evals。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-ideate/replay.cjs
```

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`（基线期合同，含路由调整、未收紧上限）、`SKILL.md`、`protect.cjs`、`rulers/tests/unit/` 下 bench 时相对基线已修改的相邻标尺快照（prd/debug/work/plan 路线测试及并发会话修改的 `mcp-setup-providers.test.js`）、`replay.cjs`。
