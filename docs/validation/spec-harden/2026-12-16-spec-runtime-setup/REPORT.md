# spec-runtime-setup 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-runtime-setup`（Wave 3 第 6 包，`blind_spot_risk: high`）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 改前冻结留出集

- `frozen-cases.json`（SHA-256 `70cf8e97ea17995c02e3f6cb4d4fdb1c4792b24cb9f4024af29721cb5b4556e9`）在修改前冻结 6 道行为题：RS-F1 纯语义问题路由且不执行 setup、RS-F2 `--check` 只读诊断、RS-F3 只读请求不授予 `--verify-only`、RS-F4 缺失显式主机时 `MCP_SETUP_HOST` fail-closed、RS-F5 默认 host config 目标与 `--user-scope` 及仅 `setup.cjs` 写入、RS-F6 `defaults-active` 与本地渲染偏好回退/独立性。

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 153 行 / 20,964 B |
| 候选 `SKILL.md` | 151 行 / 20,563 B（SHA-256 `790f3ac4408c…`） |
| 基线 / 候选热区 | 20,964 B / 5,241 tok → 20,563 B / 5,141 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -401`，`hot_followed_est_tokens_delta: -100`，`changed_files` 仅 `SKILL.md` |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = 7 套 runtime-setup Jest 单测（`spec-runtime-setup-entry-routing` / `runtime-setup-host-pin-injection` / `spec-runtime-setup-auto-recovery` / `spec-runtime-setup-containment-declaration` / `spec-runtime-setup-double-failure` / `spec-runtime-setup-facts-symlink-restore` / `spec-runtime-setup-recovery-regression`）+ 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 删除 `Read-only requests do not grant \`--verify-only\`.` 授权句后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲审 | 5 项审查全部 PASS；冻结用例 RS-F1..RS-F6 全部 PASS |
| 离线 replay | `exit 0`，`ok: true`，`baseline_hot_bytes: 20964`，`hot_followed_byte_delta: -401`，`degraded: []` |

## 改动摘要

- 压缩 7 处重复或冗长表述：When not to use 的语义路由、Core boundary、registry 投影为 generated runtime 的边界句、`--only` 不改变 essentials 的说明、本地配置消费者与渲染偏好两段合并、默认目标解析的重复句、subset repair 引用的括号说明；全部授权边界、缺省回退、主机归属、写安全、本地配置语义与脚本入口均保留。
- `verify` 通过后收紧 `workflow-entry-budget.json` 中 `spec-runtime-setup` 入口与 `default-entry` 路线预算至 `151` 行 / `20,563` B，并新增 `tests/unit/spec-runtime-setup-route-slim.test.js` 三例回归。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一执行 `spec-first init --claude --codex --agy` 同步三宿主投影并复核零内容漂移）。
- 工作树基线包含并发会话对 `skills/spec-runtime-setup/references/provider-and-host-modes.md`、`scripts/providers/common.cjs`、`scripts/providers/graphify.cjs`、`tests/unit/mcp-setup-providers.test.js` 的未暂存修改；本次未改动、未暂存其中前三个文件，`tests/unit/mcp-setup-providers.test.js` 仅作为既有 ruler 快照进入归档。为保证离线 replay 可重建基线，已将这些并发修改的基线版本归档到 `baseline-snapshot/`。
- `tests/unit/spec-runtime-setup-pipeline-detection.test.js` 依赖已被上游提交移除的 `evals/` 夹具，属于基线已有失败，未纳入保护探针；本次未运行完整 `npm run test:runtime-setup`。
- 盲审记录一项非阻断观察：`SKILL.md:43` 的 `--only codegraph|graphify` 为文档简写，实际 CLI 语法在 `arg-hint` 与 `Subset / Repair Flow` 中为显式/逗号形式，无行为矛盾。
- `harden-ir` 提示 2 条基线既有未解析路径（`spec-runtime-setup/SKILL.md` 与 `docs/ai/project-rules.md`），非本次引入。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-runtime-setup/replay.cjs
```

归档文件：`baseline/baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`SKILL.md`、`frozen-cases.json`、`protect.cjs`、`rulers/`、`baseline-snapshot/`、`replay.cjs`。
