# `spec-runtime-setup` 入口瘦身与一跳引用重构验证记录（2026-12-04）

关联实施计划：[2026-12-04-001-refactor-spec-runtime-setup-entry-slim-plan.md](../../plans/2026-12-04-001-refactor-spec-runtime-setup-entry-slim-plan.md)

## 1. 结论摘要

- **源码与投影瘦身（已确认 / `confirmed`）**：`skills/spec-runtime-setup/SKILL.md` 从 `390` 行 / `64,860 B` 压降至 **`153` 行 / `20,989 B`**（降幅 `-67.6%`），彻底脱离 `65,536 B` 工具截断线与 `40,108 B` Codex 带行号实测截断线。
- **带行号单次读取（已确认 / `confirmed`）**：刷新 `.agents/skills/spec-runtime-setup/SKILL.md` 后，`cat -n .agents/skills/spec-runtime-setup/SKILL.md` 实测为 **`153` 行 / `22,060 B`**（低于 `40,108 B` 截断线 `18,048 B`），单次 0 截断完整可读。
- **一跳引用拆分与既有引用零膨胀（已确认 / `confirmed`）**：
  - 新增 `skills/spec-runtime-setup/references/workspace-graph-multi-repo.md`（`64` 行 / `13,137 B`）
  - 新增 `skills/spec-runtime-setup/references/provider-and-host-modes.md`（`34` 行 / `9,535 B`）
  - 新增 `skills/spec-runtime-setup/references/output-and-boundaries.md`（`95` 行 / `7,705 B`）
  - 既有 `project-config.md`（`3,257 B`）、`provider-readiness.md`（`2,406 B`）、`supported-mcp-tools.md`（`20,645 B`）均保持零改动。
- **自动化验证（已确认 / `confirmed`）**：12 组关联测试（`118/118` 用例全绿，覆盖 9 宿主投影、跨宿主 MCP 路径映射、预算合同及新增路由单测）、`lint:workflow-entry-budget`（`35 skills, 6 routes, 0 failures`）、`lint:skill-entrypoints`（`491 files scanned`）、8 宿主 `spec-first init` 与 `doctor --codex --claude` 全部通过。
- **独立新会话自然入口实测（已确认 / `confirmed`）**：通过本机 `codex-cli 0.172.0` 启动两个独立只读临时会话完成正负例实测，均 `0` 截断、`0` 恢复读，正例精准按需加载并跳过 13.1 KB 多仓引用，负例 `0` 读取任何 `references/` 文件并立即转出 `spec-code-review`。

## 2. 体量与基线对比

| 指标 | 瘦身前基线 | 2026-12-04 瘦身后 | 变化 / 余量 |
| --- | ---: | ---: | --- |
| `skills/spec-runtime-setup/SKILL.md` 行数 | 390 行 | 153 行 | -60.8% |
| `skills/spec-runtime-setup/SKILL.md` 字节数 | 64,860 B | 20,989 B | -67.6%（低于 36,000 B 上限 15,011 B） |
| `cat -n .agents/skills/spec-runtime-setup/SKILL.md` | > 66 KB（必然截断） | 22,060 B（0 截断、0 恢复读） | 低于 40,108 B 截断线 18,048 B |
| `workflow-entry-budget.json` 登记 | 390 行 / 64,908 B（无 route） | 153 行 / 20,989 B + `default-entry` 路由（6 个 `on_demand` 引用全归类） | 强制防回涨 |

## 3. 独立新会话自然入口实测（U4 实测结果）

测试环境：本机 `codex-cli 0.172.0`，独立只读临时会话（`codex exec --sandbox read-only --ephemeral --json`），原始轨迹归档于本地 `.spec-first/workflows/spec-work/spec-first/2026-12-04-spec-runtime-setup-entry-slim/u4-eval/`。

| 采样用例 | 输入场景 | 首读 `SKILL.md` 截断 / 恢复读 | `spec-runtime-setup/references/` 加载行为 | 行为与门禁验收结果 |
| --- | --- | --- | --- | --- |
| **正例** (`positive-readonly-check`) | 单仓只读诊断当前仓库 runtime setup 状态 | 首条命令合并读 `spec-runtime-setup/SKILL.md` + `using-spec-first/SKILL.md` 共 `26,439 B`，**0 截断、0 恢复读** | 按需一跳加载 `output-and-boundaries.md`、`provider-readiness.md`、`supported-mcp-tools.md`，发现真实配置冲突后按需 `rg` 检索 `provider-and-host-modes.md`；**未加载** `workspace-graph-multi-repo.md`（13.1 KB）与 `project-config.md` | **通过**：严格执行只读 `MCP_SETUP_HOST=codex node .agents/skills/spec-runtime-setup/scripts/setup.cjs --check --json`，未写文件/未自动追加 `--repair-host-config`，按 10 组 `Output Shape` 清晰分开汇报 `baseline_ready` 与 `generated_runtime_manifest.status`，未虚报就绪 |
| **负例** (`negative-semantic-route-out`) | 纯语义架构评估：`src/cli/plugin-sync.js` 架构设计是否合理、代码质量如何 | 首条命令读 `spec-runtime-setup/SKILL.md` + `using-spec-first/SKILL.md` + 角色契约共 `39,821 B`，**0 截断、0 恢复读** | **0 读取** `spec-runtime-setup/references/` 下任何文件；**0 调用** `setup.cjs` | **通过**：命中 `Pure semantic questions` 职责边界规则，拒绝执行 setup 并按规则转入 `spec-code-review` 只读审查 |
