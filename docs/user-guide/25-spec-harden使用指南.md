# 用 spec-harden 优化已有 Skill 和 Agent Prompt

当一个 Skill 每次都加载许多低频示例，或在真实任务中出现错误分流、过早停止、重复读取时，用 `spec-harden` 找出可以下沉到脚本/测试、删除、合并、按需加载、保留或补充的部分，再对照原版验证关键行为。没有可复现收益时，保留原版也是有效结果。首次使用建议挑一个熟悉的 Skill，先看只读诊断。

> [!NOTE]
> **执行边界（`loud convention`）**：`skills/spec-harden/scripts/harden-ir.cjs` 提供确定性本地扫描、三方哈希冲突检查、补丁落盘/回滚与未签名 JSON 收据内部一致性校验，**不是**宿主级强制阻断 hook，也不提供密码学来源证明。外部副作用、宿主运行时投射与跨会话授权仍依赖人工复核与项目测试。

## 第一次使用

在已安装 `spec-harden` 的宿主会话里发送下面这段话。示例使用本仓库的 `skills/spec-code-review`，在其他项目中请换成实际的 Skill 源码目录。

```text
使用 spec-harden mode:plan scope:skills/spec-code-review
找出每次审查都要读的内容、发现层描述碰撞、重复规则和可以按需加载的示例。
列出预计节省的上下文、必须保留的行为、下游消费者和验证方法。把真实失败回归与保护检查分开。只在会话里回答，不修改文件。
```

`spec-harden` 是独立 Skill。支持斜杠调用的宿主也可以输入 `/spec-harden mode:plan scope:skills/spec-code-review`。这些示例都在宿主会话中使用。找不到入口时，按[本地源码安装说明](./06-本地源码安装.md)检查宿主投射并重启会话。优化对象选项目源码，避免手改 `.claude/`、`.agents/skills/` 等宿主副本。

在 spec-first 源码仓库试用新版本时，可以直接要求「读取 `skills/spec-harden/SKILL.md`，按这份源码执行下面的任务」。在 Codex 更新已安装的副本前，用 `node bin/spec-first.js init --codex --dry-run -y` 查看涉及的项目和用户级文件。核对范围后运行 `node bin/spec-first.js init --codex`，再开新会话。

## 选择优化目标

每轮执行先声明一个目标，基线、探针收据和封存结果必须保持同一值。

- `slimming` 用于保持已验证行为并降低入口跟随的热上下文。封存时启用 context ratchet，入口、直接引用或已链接 `on_demand` 文件的正向增长都会产生 `ratchet_hot_bloat`。
- `quality_repair` 用于修复已复现的正确性、路由、授权、证据或维护缺陷。必要的最小增长可以保留，但必须记录缺陷、受影响消费者和验证证据。该目标不强制 slimming ratchet。
- `combined` 同时报告质量修复和成本变化，并沿用热上下文成本棘轮。质量通过不抵消成本增长，成本下降也不抵消行为回归。

扫描时把目标写入基线（建议每条命令直接写出 `skills/spec-harden/scripts/harden-ir.cjs`，避免依赖跨调用 shell 变量）：

```bash
node skills/spec-harden/scripts/harden-ir.cjs scan \
  --repo . --scope skills/spec-code-review \
  --routes src/cli/contracts/workflow-entry-budget.json \
  --goal quality_repair --json > /tmp/spec-harden-baseline.json
```

探针与封存复用同一基线。使用 `--cmd` 运行已有保护检查，用 `--defect-cmd` 运行先红后绿缺陷探针（要求原版 Arm A 失败、候选 Arm B 通过，封存记录 `defect_fixes_verified`）：

```bash
node skills/spec-harden/scripts/harden-ir.cjs bench \
  --repo . --cand-dir /tmp/spec-harden-patch \
  --baseline /tmp/spec-harden-baseline.json \
  --goal quality_repair \
  --cmd 'protect::npm run test:unit' \
  --defect-cmd 'fix::node path/to/repro-defect.cjs' \
  --json > /tmp/spec-harden-receipt.json

node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
  --repo . --baseline /tmp/spec-harden-baseline.json \
  --bench-receipt /tmp/spec-harden-receipt.json \
  --goal quality_repair --json
```

结果中的 `optimization_goal` 是本轮口径，`ratchet_enforced` 是实际是否执行瘦身棘轮。它们只证明脚本记录和封存边界一致。真实模型行为、运行成本、现场结果和 runtime projection 仍需分别取得对应证据，静态扫描或通过封存不能替代这些证据。

## 单独优化 Agent Prompt

给出源文件和一次具体交付中的问题。可用下面的真实回顾任务试跑。

```text
使用 spec-harden prompt:skills/spec-explain/references/agents/work-recap-scout.md
回顾某个提交区间时，证据文件里有出处，交给上游的简报却只有概述和文件路径。
请核对调用方要求，找出最小改法，说明怎样验证简报可直接追溯、空区间仍不写文件。
```

一次调用中，模型会读完整份 Agent Prompt。即便它在整包中按需加载，单独诊断时也要把它当入口。Skill 会选用以下命令（从仓库根目录执行）：

```bash
node skills/spec-harden/scripts/harden-ir.cjs scan --repo . --prompt skills/spec-explain/references/agents/work-recap-scout.md
```

`--prompt` 接受一个仓库内的 UTF-8 源文件（`.md`、`.mdc` 或 `.txt`）。整包分析用 `--scope` 和可选的 `--routes`。两种口径各自建立基线。核算净变化时，预检和交付还计入 `external_entry_refs` 中直接关联的仓库文件。调用方、其他分支和真实模型输入另查执行记录。

## 读懂诊断结果

`mode:plan` 是默认模式，输出四层互不代偿的**分层决策包**（`Structure`、`Behavior & Oracle`、`Cost & Reviewability`、`Field Outcome`）：

- **双轴成本**：除正文热/冷字节与估算 Token 外，`scan` 与 `audit-gen` 还会输出发现层 `activation_index`（frontmatter `description` 字数/估算 Token、触发词与排除边界、同级 Skill 路由词碰撞告警）。
- **路线合同**：在本仓库分析整包时，传 `--routes src/cli/contracts/workflow-entry-budget.json` 区分 `must_read`（热）和 `on_demand`（冷），见[路线声明](../../src/cli/contracts/workflow-entry-budget.json)。
- **证据分级与文件处置正交**：每个文件同时标明处置结论（`retain` / `modify` / `merge` / `move_on_demand` / `delete_candidate` / `protect` / `evidence_missing`）与证据级别：

| 诊断标记 | 决定能否精简或删除时要看什么 |
| --- | --- |
| `[CODE]` | 核对实际执行约束的代码和测试。重复性机械错误优先下沉到 schema/lint/脚本，再精简重复说明。 |
| `[EVAL]` | 独立探针实际拒绝已知错误版本并接受相近正例。旧失败报告可作回归题，还需在当前版本上复现。 |
| `[BLIND]` | 关键行为缺少验证。先保留规则，或只做不改变含义的改写，直至补齐区分探针。 |

## 确认范围后应用与机械落盘

```text
使用 spec-harden mode:apply scope:skills/spec-code-review target:30%
只精简重复说明和低频示例。保留触发条件、只读边界、证据要求和报告字段。
用相同检查对比原版和候选版。检查失败时不要应用候选版，不要为达标放宽判据。
报告实际压缩率、通过次数、未验证行为和降级项。不提交、不推送。
```

`target:30%` 表示显式要求减少 30% 的活跃上下文（可选）。未指定显式目标时，不以 CLI 报告字段中的默认 70% 倒逼继续删减；`--enforce-target` 必须搭配显式 `--target` 使用。

标准 `mode:apply` 机械闭环（自动在 `.worktrees/<slug>` 创建隔离 Git Worktree 并用 `<worktree>/.harden/` 保存全套证据；非 Git 仓库自动降级为 `tmp_fallback`）：

```bash
# 0. 创建隔离工作树（分支 harden/<slug>，自动更新 .gitignore 并同步范围内未提交改动）
node skills/spec-harden/scripts/harden-ir.cjs workspace-init \
  --repo . --scope skills/spec-code-review --json

# 1. 保存基线到 <worktree>/.harden/baseline.json，并在 <worktree> 内编辑候选后跑预检
node skills/spec-harden/scripts/harden-ir.cjs preflight \
  --repo <worktree> --baseline <worktree>/.harden/baseline.json \
  --check-projections --json

# 2. 自动生成确定性补丁目录（变更文件 + .harden-deleted.json）
node skills/spec-harden/scripts/harden-ir.cjs stage-patch \
  --repo . --staged <worktree> \
  --baseline <worktree>/.harden/baseline.json \
  --out-dir <worktree>/.harden/patch --json

# 3. 原版在位跑隔离 A/B 对照（可选 --aa-receipt 接入 A/A 噪声下限；记录输出/推理 Token 与 cost_usd）
node skills/spec-harden/scripts/harden-ir.cjs bench \
  --repo . --cand-dir <worktree>/.harden/patch \
  --baseline <worktree>/.harden/baseline.json \
  --cmd 'protect::npm run test:unit' \
  --json > <worktree>/.harden/receipt.json

# 4. 可直接保留在 worktree 分支审查/开 PR，或三方哈希冲突检查后原子落回主工作树
node skills/spec-harden/scripts/harden-ir.cjs apply \
  --repo . --cand-dir <worktree>/.harden/patch \
  --baseline <worktree>/.harden/baseline.json \
  --journal <worktree>/.harden/journal.json --json

# 5. 封存核验（slimming/combined 加 --ratchet；quality_repair 省略）并运行项目测试
node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
  --repo . --baseline <worktree>/.harden/baseline.json \
  --bench-receipt <worktree>/.harden/receipt.json \
  --ratchet --json

# 若封存或项目测试失败，按恢复日志精准回滚（自动保留外部并发改动）
node skills/spec-harden/scripts/harden-ir.cjs rollback \
  --repo . --journal <worktree>/.harden/journal.json --json

# 完成后安全清理工作树（有未提交改动时默认拒绝，需显式 --force）
node skills/spec-harden/scripts/harden-ir.cjs workspace-clean \
  --repo . --staged <worktree> --json
```

拿到结果后，先核对四件事：

1. **行为是否保留或改善？** 查看保护检查通过次数与 `defect_fixes_verified`。`verified_equivalent` 只覆盖实际通过的检查，`baseline_invalid` / `defect_not_reproduced` / `defect_unfixed` 不能事后改称成功。
2. **成本是否真的改善？** 查看 `activation_index`、`tier_changes` 与实测 `context_efficiency`（含 `output_tokens`、`reasoning_tokens`、`cost_usd` 与 `--aa-receipt` 的 `within_noise` 判定）。如果 `context_efficiency` 为 `unmeasured`，运行成本证据不足。
3. **多宿主投射是否保真？** 检查 `preflight --check-projections` 是否检出未改写路径或被特定宿主裁掉的 frontmatter 提示。
4. **有哪些降级与告警？** 逐项查看 `degraded`（含 `anchor_retirement_approved`、`external_ref_unbound`）、`warnings`（含 `single_run_k1`、`efficiency_regressed_unblocked`、`no_machine_defect_probe`）和 `[BLIND]`。

## 批量诊断与模型升级后复测

| 目的 | 在宿主会话中发送 |
| --- | --- |
| 比较两个 Skill | `使用 spec-harden mode:plan scope:skills/spec-plan,skills/spec-work，比较两者的必读内容、发现层碰撞和验证覆盖。` |
| 选择首个试点 | `使用 spec-harden mode:plan scope:skills，按预计收益和验证难度推荐一个试点。` |
| 模型升级后复查旧规则 | `使用 spec-harden audit-gen scope:skills，区分永久不变量与模型补偿脚手架，列出优先复测的文件及理由。` |

`audit-gen` 支持 `--routes` 与 `--target-model <model>`，输出覆盖全部源码（含 `evals/`）的 `coverage_ledger`、`activation_index`、基于 `<!-- harden-rule: class=compensating|invariant added_for=<model> -->` 的跨代 `ablation_candidates` 与 `retest_queue`（最多 25 条，带锚点文件优先）。即使新模型不加载 Skill 也能通过单次任务，删除旧规则前仍须通过正反例检查；经反例评审与人工授权主动退役受保护锚点时，在 `preflight` 和 `verify` 显式传入 `--allow-anchor-retirement`（将显性记入 `retired_anchors` 与 `degraded`）。

## 进阶演进能力（盲审、历史轨迹挖题、全目录审计与自动 Pareto 演化）

- **匿名跨模型盲审（`blind-eval`）**：从磁盘直接读取原版与候选，匿名随机打乱顺序并写入独立 `blind-key.json`，可选 `--swap-order` 检测判官位置偏置；在 `bench` 中运行时自动将候选实测成本写回 `HARDEN_METRICS_FILE`。
- **历史轨迹挖回归题（`mine-traces`）**：扫描 git `fix` 提交与 `docs/solutions/`，自动生成 `advisory_draft` 回归用例草案（需人工确认后方可作为正式预言机）。
- **全目录发现层体检（`catalog-audit`）**：统计全仓所有 `SKILL.md` 的 `description` 常驻总 Token 预算（可配 `--max-catalog-tokens` 门禁）、生成 `N×N` 路由混淆矩阵与消歧探针，并定位跨 Skill 重复样板段落。
- **有界 Pareto 自动演化（`evolve`）**：对多个原子候选补丁执行有界轮次（`--max-rounds`）的 `preflight` + `bench` 对照，仅保留 Pareto 支配的胜出候选并输出 `winning-patch/` 与 `winning-receipt.json`。

## 验证没通过怎么办

| 提示 | 下一步 |
| --- | --- |
| `invalid_prompt_entry` 或 `generated_input_excluded` | 选择仓库内真实、非空的源文件。排查符号链接、宿主副本和生成目录中的引用。 |
| `prompt_target_mismatch` | 传入原仓库 `--repo`，将 `--target-rel` 设为基线的 `scope.prompt_entry`。补丁应包含该入口或它直接引用的仓库文件。 |
| `defect_not_reproduced` 或 `defect_unfixed` | `--defect-cmd` 要求原版（Arm A）失败且候选（Arm B）通过。前者说明缺陷探针未在原版复现，后者说明候选尚未修复缺陷。 |
| `regressed` | 保留原版，检查失败用例。单文件且结果稳定时，可用 `bisect` 恢复必要段落（自动保护 YAML frontmatter），并用二分收据封存。 |
| `metrics_missing_on_candidate` | 核对两版每次执行的 `case_id`、重复次数及非负有限指标。漏题或换题会被拒绝。 |
| `baseline_route_measurement_stale` | 用原来的路线声明重新扫描原版，再跑对照。 |
| `receipt_inconsistent` | 保留原记录，重新运行对应的 `bench` 或 `bisect`。 |
| `ratchet_hot_bloat` | 检查入口、直接引用文件以及已链接 `on_demand` 文件的估算 Token 和字节数增长来源。 |
| `concurrent_edit_conflict`（`apply`） | 工作树在扫描后被其他进程修改。检查报告中的冲突路径，决定合并或重新扫描，禁止强行覆盖。 |

创建或迁移 Skill 包可查[公开入口与 Skill 目录](./24-公开入口与Skill目录.md)中的 `spec-write-skill`。想查看三大模式、9 条子命令与退出码的端到端流程图，见 [spec-harden 执行流程全景](./26-spec-harden执行流程.md)；维护者可查阅 [spec-harden 的完整执行说明](../../skills/spec-harden/SKILL.md)。
