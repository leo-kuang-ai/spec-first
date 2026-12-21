# `spec-harden` 执行流程全景

本文档基于 `skills/spec-harden` 源码（`harden-ir.v6.7`）梳理，完整说明 `spec-harden` 从入口路由、只读诊断、隔离验证、机械落盘到封存与回滚的端到端执行流程。上手示例与常见问题见[用 spec-harden 优化已有 Skill 和 Agent Prompt](./25-spec-harden使用指南.md)。

> [!NOTE]
> **源码真相源**：
> - 入口指令：[SKILL.md](../../skills/spec-harden/SKILL.md)
> - 全包优化参考：[full-package-optimization.md](../../skills/spec-harden/references/full-package-optimization.md)
> - 质量诊断参考：[quality-diagnosis.md](../../skills/spec-harden/references/quality-diagnosis.md)
> - 验证与封存手册：[verification-and-sealing.md](../../skills/spec-harden/references/verification-and-sealing.md)
> - 确定性引擎：[harden-ir.cjs](../../skills/spec-harden/scripts/harden-ir.cjs)、[harden-audit.cjs](../../skills/spec-harden/scripts/harden-audit.cjs)、[harden-ops.cjs](../../skills/spec-harden/scripts/harden-ops.cjs)、[harden-evolve.cjs](../../skills/spec-harden/scripts/harden-evolve.cjs)、[probe-results.cjs](../../skills/spec-harden/scripts/probe-results.cjs)、[task-eval.cjs](../../skills/spec-harden/scripts/task-eval.cjs)

---

## 1. 总体架构与四大执行入口

`spec-harden` 将**确定性事实采集与门禁**交给零依赖 Node.js 引擎（`harden-ir.cjs`），将**语义诊断与改写判断**留给大模型，严格遵循“先锚定真实任务与消费者，存量 Skill 默认全包审计，再按模式分流”的原则。

```mermaid
flowchart TD
    Start["用户输入 / 调用 spec-harden"] --> Anchor["锚定 1 个真实任务 + 下游消费者 + 授权源码范围"]
    Anchor --> Parse["解析模式与优化目标"]

    Parse -->|"mode:plan (默认, 只读)"| Plan["只读诊断流"]
    Parse -->|"mode:apply (授权本地修改)"| Apply["隔离 Worktree 验证与机械交付流"]
    Parse -->|"audit-gen / audit-seal (全包审计与模型消融)"| Audit["全包分波台账与封存闭环"]

    Plan --> P1["scan 摘要扫描 + activation_index + prompt_hygiene"]
    P1 --> P2["按需读 quality-diagnosis.md / full-package-optimization.md"]
    P2 --> P3["构建全包文件处置台账 + 证据分级"]
    P3 --> Packet["输出四层分层决策包 (不改文件)"]

    Audit --> A1["audit-gen --routes [--target-model] [--carry-over]"]
    A1 --> A2["输出分波 coverage_ledger + signals + package_summary + ablation_candidates"]
    A2 --> A3["逐文件分配证据与处置 -> audit-seal 强制核验哈希与来源"]
    A3 --> Packet

    Apply --> M0["0. workspace-init 创建 .worktrees/<slug> 与 .harden/"]
    M0 --> M1["1. scan --json 保存 <worktree>/.harden/baseline.json"]
    M1 --> M2["2. 在 worktree 内按 Wave 1-6 改写 + preflight --check-projections [--ratchet-on]"]
    M2 --> M3["3. stage-patch 自动生成补丁目录"]
    M3 --> M4["4. 原版在位跑 bench (--cmd + --defect-cmd + --aa-receipt)"]
    M4 -->|"单文件确定性失败"| M4b["bisect 自动二分定位修复段落"]
    M4b --> M5["5. worktree 预演 verify [--audit-ledger]"]
    M4 -->|"通过"| M5
    M5 --> M6["6. apply --journal 三方哈希检查并落盘"]
    M6 --> M7["7. verify --tier 0 [--audit-ledger] + 项目测试"]
    M7 -->|"全部通过"| M8["workspace-clean 清理工作树"]
    M8 --> Packet
    M7 -->|"任一失败"| RB["rollback --journal 精准回滚"]
    RB --> Packet
```

### 参数与目标口径

调用语法（在 `SKILL.md` frontmatter 与正文双处镜像，防止 Cursor 等宿主剥离 `argument-hint`）：

```text
[mode:plan | mode:apply | audit-gen | audit-seal] [goal:slimming|quality_repair|combined] [profile:<json>] [target:<pct>] [scope:<paths> | prompt:<file>]
```

| 维度 | 取值 | 行为约束 |
| --- | --- | --- |
| **执行模式** | `mode:plan`（默认） | 严格只读，仅在对话中输出分层决策包，不修改任何文件 |
| | `mode:apply` | 授权本地源码改动，走完整的“隔离 worktree → 基线 → 预检 → 补丁 → 隔离对照 → 落盘 → 封存/回滚”闭环；严禁手改 `.claude/`、`.codex/`、`.agents/skills/` 等宿主镜像 |
| | `audit-gen` | 生成覆盖全部源码（含 `evals/`）的分波 `coverage_ledger`（含 `wave` 1–6 与强模型诊断 `signals`）、`package_summary`、`activation_index`、`ablation_candidates` 与复测队列；支持 `--carry-over` 多波次增量续写 |
| | `audit-seal` | 重新盘点当前源树，严格校验 `source_inventory_digest` 与逐行 SHA-256，阻断未裁决行、`stale_due_to_edit`、缺少 `source_ref` 或未审 `evidence_basis` 的 `[CODE]`/`[EVAL]` 声明，以及缺少正反探针引用的 `[BLIND]` 删除候选 |
| **优化目标** | `slimming`（默认） | 保持已验证行为并降低热上下文；封存强制 `--ratchet` |
| | `quality_repair` | 修复已复现的正确性/路由/授权/证据/维护缺陷；允许记录必要最小增长，封存省略 `--ratchet` |
| | `combined` | 修复缺陷的同时沿用 `--ratchet` 禁止热区膨胀；质量与成本分别报告，互不抵消 |
| **作用范围** | `scope:<paths>` | 整包或目录扫描，可搭配 `--routes <contract.json>` 精确区分 `must_read` 与 `on_demand` |
| | `prompt:<file>` | 单个直调 Agent Prompt（`.md`/`.mdc`/`.txt`），正文与一跳引用均计入热区 |

> [!IMPORTANT]
> **目标一致性硬约束**：`optimization_goal` 在 `scan` 时写入基线，后续 `preflight`、`bench`/`bisect`、`verify` 必须携带同一目标，混用目标会直接以退出码 `2`（`optimization_goal_mismatch`）拒绝。

---

## 2. 模式一：`mode:plan`（只读诊断流）

适用于首次评估、方案比选或尚缺验证证据的场景，全程零文件写入。

### 执行步骤

1. **采集确定性基线摘要**
   - 整包扫描（省略 `--json` 以避免大清单撑爆上下文）：
     ```bash
     node skills/spec-harden/scripts/harden-ir.cjs scan \
       --repo <dir> --scope <paths> --goal <goal> \
       --routes src/cli/contracts/workflow-entry-budget.json
     ```
   - 单 Agent Prompt 扫描：
     ```bash
     node skills/spec-harden/scripts/harden-ir.cjs scan \
       --repo <dir> --prompt <repo-relative-file> --goal <goal>
     ```
2. **双轴成本体检**
   - **发现层（Discovery Layer / `activation_index`）**：检查 `SKILL.md` frontmatter 的 `description` 字节/估算 Token、是否具备明确触发词与排除边界（`has_exclusion_cue`），以及是否与同级 Skill 发生触发词碰撞（`activation_index_overlap`）。
   - **正文与运行层（Body & Runtime Layer）**：检查 `active_hot_bytes` / `active_hot_est_tokens`、`runtime_topology`（`tier1`–`tier4`）、重复浪费字节、孤立文件与断链。
3. **跨文件/整包深度诊断**（按需读取 [quality-diagnosis.md](../../skills/spec-harden/references/quality-diagnosis.md)）
   - 冻结 4 类核心用例：已知失败（红转绿目标）、邻近合法正例、受保护不变量、对抗负例。
   - 逐文件构建**正交台账**：
     - **证据分级**：`[CODE]`（代码/测试强制）、`[EVAL]`（独立探针正反例区分）、`[BLIND]`（无验证，禁止直接删除关键行为）。
     - **文件处置**：`retain` / `modify` / `merge` / `move_on_demand` / `delete_candidate` / `protect` / `evidence_missing`。
   - **下沉优先过滤（`L0` → `L4`）**：重复性机械错误优先下沉到 Schema（`L0`）、静态 Lint（`L1`）、可执行脚本/预言机（`L2`）或出口门禁（`L3`），最后才改写 `L4` 提示词。
4. **交付收口**
   - 在对话中输出**四层分层决策包**（详见第 6 节）。若无复现缺陷或可验证收益，给出有依据的 `no-change` 即完成本轮审计。

---

## 3. 模式二：`mode:apply`（隔离验证与机械交付闭环）

`mode:apply` 要求在执行任何探针或写操作前先读取 [quality-diagnosis.md](../../skills/spec-harden/references/quality-diagnosis.md) 和 [verification-and-sealing.md](../../skills/spec-harden/references/verification-and-sealing.md)。对缺失关键输入、外部写入、高费用评测、提交/发布或规则例外，仅暂停受影响步骤并请求授权。

### 时序全景

```mermaid
sequenceDiagram
    participant Agent as Agent / 维护者
    participant IR as harden-ir.cjs
    participant Copy as 仓外候选副本 (/tmp/candidate)
    participant Repo as 目标源码仓库 (--repo)

    Agent->>IR: 1. scan --json > baseline.json
    IR->>Repo: 只读扫描 (清单 + 标尺哈希 + 路线合同 + activation_index)
    Agent->>Copy: 2. 复制仓库并在副本内编辑候选版本
    Agent->>IR: 3. preflight --repo Copy --baseline baseline.json --check-projections
    IR-->>Agent: 返回 static_ok / 热区差值 / 多宿主投射问题 / 锚点检查
    Agent->>IR: 4. stage-patch --repo Repo --staged Copy --out-dir patch/
    IR-->>Agent: 自动产出变更文件 + .harden-deleted.json
    Agent->>IR: 5. bench --repo Repo --cand-dir patch/ --cmd ... --defect-cmd ...
    IR->>IR: 校验 Arm A 身份与标尺完整 -> 隔离工作区跑 Arm A vs Arm B (及可选 Arm C)
    IR-->>Agent: 输出 receipt.json (verdict + defect_fixes_verified + 成本统计)
    Note over Agent,IR: 若单文件确定性失败，可运行 bisect 定位并恢复必要段落
    Agent->>IR: 6. verify --tier 0 --repo Copy (副本预演封存)
    Agent->>IR: 7. apply --repo Repo --cand-dir patch/ --journal journal.json
    IR->>Repo: 三方 SHA-256 并发冲突检查 -> 写恢复日志 -> 原子落盘
    Agent->>IR: 8. verify --tier 0 --repo Repo --bench-receipt receipt.json [--ratchet]
    Agent->>Repo: 9. 运行项目自身单测 / lint / smoke
    alt 封存或项目检查失败
        Agent->>IR: 10. rollback --repo Repo --journal journal.json
        IR->>Repo: 仅恢复仍匹配本次落盘哈希的文件，保留外部并发编辑
    end
```

### 分阶段详解

#### 阶段 1：保存不可变基线（`scan --json`）
- 将完整 JSON 基线保存到**仓库目录之外**（如 `/tmp/spec-harden-baseline.json`），冻结：
  - 范围内全部 Markdown / 代码文件 SHA-256；
  - 自动发现的全部标尺（`tests/`、`evals/`、`assets/*.json` 等）哈希；
  - 路线合同哈希与 `external_entry_refs`；
  - `optimization_goal` 与 `activation_index`。

#### 阶段 2：仓外副本编辑与静态预检（`preflight`）
- 在仓库外完整副本中完成编辑，运行：
  ```bash
  node skills/spec-harden/scripts/harden-ir.cjs preflight \
    --repo /tmp/candidate-copy --baseline /tmp/spec-harden-baseline.json \
    --check-projections --json
  ```
- 检查项：
  - **体积与棘轮**：`slimming`/`combined` 下，入口、直接引用、新链接的 `on_demand` 文件以及**已链接 `on_demand` 文件的正向增长**都会触发 `ratchet_hot_bloat`。
  - **显式目标**：仅当传入 `--target <pct> --enforce-target` 时才强制压缩率下限；`--enforce-target` 缺少显式 `--target` 直接退出 `2`。
  - **多宿主投射保真（`--check-projections`）**：干跑所有已注册宿主适配器，拦截 `<this-skill-dir>` 未改写路径及被宿主剥离且正文未镜像的 `argument-hint`。
  - **受保护锚点**：默认删除带锚点标题报 `anchor_lost` / `anchor_deleted`；仅在反例评审与人工授权后传 `--allow-anchor-retirement` 放行，并在 `retired_anchors` 与 `degraded`（`anchor_retirement_approved`）留痕。

#### 阶段 3：确定性生成补丁（`stage-patch`）
```bash
node skills/spec-harden/scripts/harden-ir.cjs stage-patch \
  --repo <dir> --staged /tmp/candidate-copy \
  --baseline /tmp/spec-harden-baseline.json \
  --out-dir /tmp/spec-harden-patch --json
```
- 自动比对基线与候选副本，生成只含变更文件的补丁目录与 `.harden-deleted.json`，拒绝生成的宿主镜像路径，避免手工拼装补丁遗漏删除项或引入冲突。

#### 阶段 4：隔离 A/B 对照（`bench`）与单文件二分修复（`bisect`）
```bash
node skills/spec-harden/scripts/harden-ir.cjs bench \
  --repo <dir> --cand-dir /tmp/spec-harden-patch \
  --baseline /tmp/spec-harden-baseline.json \
  --cmd 'protect::<保护检查命令>' \
  --defect-cmd 'fix::<先红后绿缺陷探针>' \
  [--aa-receipt /tmp/aa-control.json] \
  --json > /tmp/spec-harden-receipt.json
```
- **身份与标尺防篡改前置检查**：
  - 核对工作树 Arm A 是否与 `baseline.json` 一致，**拦截扫描后新注入的工作树自动发现标尺**（如未跟踪的 `tests/conftest.cjs`），任一不符即零探针退出 `2`（`baseline_identity_mismatch`）。
  - 候选若触碰标尺/评测资产且未传 `--allow-eval-edits`，零探针退出 `2`（`ruler_tampering_blocked`）；带开关时最高结论封顶为 `passed_with_modified_ruler`，且混合改动会自动加跑 **Arm C**（非标尺改动跑在原版标尺上）。
- **两类探针语义**：
  - `--cmd`（`expect: 'preserve'`）：保护探针。要求 Arm A、Arm B 均达到 `--pass-threshold` 且 B 通过次数不低于 A；Arm A 失败判 `baseline_invalid`。
  - `--defect-cmd`（`expect: 'fix'`）：先红后绿缺陷探针。要求 Arm A **必须失败**（复现缺陷）且 Arm B **必须通过**（`defect_fixed`）；A 已通过判 `defect_not_reproduced`（退出 `1`），B 仍失败判 `defect_unfixed`（退出 `1`）。
- **运行成本与噪声判定**：
  - 从 `HARDEN_METRICS_FILE` 或 `skill-up` `result.json` 读取并校验非负有限的 `input_tokens`、`turns`、`output_tokens`、`reasoning_tokens`、`cached_input_tokens`、`cost_usd`、`tool_calls`，输出 `min/median/max/std` 统计量。
  - 若提供 `--aa-receipt`（先跑 `--aa-control` 测得同版噪声），落入噪声带内的改善标为 `within_noise`，避免把随机波动误判为收益。
- **确定性单文件失败修复（`bisect`）**：
  - 仅针对单文件确定性回归：按标题与段落（自动保护 YAML frontmatter 完整不被切碎）二分回退必要段落，产出 `--out <repaired.md>` 与可封存的 `bisect.json` 收据。

#### 阶段 5：机械落盘（`apply`）、封存（`verify --tier 0`）与精准回滚（`rollback`）
1. **先在候选副本预演 `verify`**，确认收据与目标一致。
2. **三方哈希冲突检查后原子落盘**：
   ```bash
   node skills/spec-harden/scripts/harden-ir.cjs apply \
     --repo <dir> --cand-dir /tmp/spec-harden-patch \
     --baseline /tmp/spec-harden-baseline.json \
     --journal /tmp/spec-harden-journal.json --json
   ```
   - 逐路径比对 `baseline`、`disk`、`candidate` 三方哈希（含缺省路径）：已应用的相同改动跳过（幂等）；发现工作树在扫描后被外部并发修改，立即以 `concurrent_edit_conflict`（退出 `1`）中止且**零写入**。
3. **封存校验与项目自检**：
   ```bash
   node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
     --repo <dir> --baseline /tmp/spec-harden-baseline.json \
     --bench-receipt /tmp/spec-harden-receipt.json \
     --goal <goal> [--ratchet] --json
   ```
   - `verify` 不轻信收据顶层 `verdict`，而是基于原始逐次记录重算全部结论、对称核对 Arm A/B 标尺、核对 `defect_fixes_verified` 与外部一跳引用，随后运行仓库自身单测/lint/smoke。
4. **失败自动回滚**：
   ```bash
   node skills/spec-harden/scripts/harden-ir.cjs rollback \
     --repo <dir> --journal /tmp/spec-harden-journal.json --json
   ```
   - 仅恢复磁盘哈希仍等于 `applied_sha256` 的文件；若落盘后有人又编辑了某文件，保留该外部编辑并记入 `preserved_conflicts`（退出 `1`）。

---

## 4. 模式三：`audit-gen` 与 `audit-seal`（全包分波审计与强模型消融闭环）

面向存量 Skill 全包优化与模型换代（“苦涩的教训”原则），把完整源包的每个文件纳入 6 波次台账，区分永久 `invariant` 与旧模型补偿脚手架 `model_compensating`：

```bash
node skills/spec-harden/scripts/harden-ir.cjs audit-gen \
  --repo <dir> --scope <paths> \
  --routes src/cli/contracts/workflow-entry-budget.json \
  [--target-model <model>] [--carry-over <prior-audit.json>] --json > <worktree>/.harden/audit.json

node skills/spec-harden/scripts/harden-ir.cjs audit-seal \
  --repo <dir> --audit <worktree>/.harden/audit.json --json
```

- **产物**：
  - `coverage_ledger`：覆盖范围内全部文件（含 `evals/`），包含 `surface`、`wave`（1–6）、`runtime_tier`、`est_tokens` 与强模型诊断 `signals`。
  - `package_summary`：按 `surface` 与按 `wave` 汇总总包与热/冷体量、待消融规则数、卫生告警数与重复浪费字节。
  - `carry_over_summary`（传入 `--carry-over` 时）：未改文件自动继承已审阅裁决，编辑过的文件强制标为 `stale_due_to_edit: true` 并重置为 `evidence_missing`。
  - `activation_index`、`ablation_candidates` 与 `retest_queue`（最多 25 条）。
- **封存铁律**：`audit-seal`（或 `verify --tier 0 --audit-ledger`）拒绝缺少或漂移的源哈希、未裁决行、缺少 `source_ref` 或未审 `evidence_basis` 的 `[CODE]`/`[EVAL]` 声明，以及缺少互不相同正反探针引用的 `[BLIND]` 删除候选；退役受保护锚点必须经反例评审与人工授权，并在 `preflight`/`verify` 传 `--allow-anchor-retirement`。

---

## 5. 16 条 CLI 子命令与独立行为评测器速查

| 子命令 | 职责 | 退出 `0` | 退出 `1` | 退出 `2` |
| --- | --- | --- | --- | --- |
| `workspace-init` | 自动创建 `.worktrees/<slug>` 隔离工作树（分支 `harden/<slug>`）与 `.harden/` 证据目录；非 Git 仓降级 `tmp_fallback` | `created` / `reused_existing_worktree` | — | 参数/路径错误或工作树已存在 |
| `workspace-clean` | 安全销毁托管的 `.worktrees/` 或 `tmp_fallback` 工作区，默认拒绝删除含未提交改动的工作树 | `removed` / `already_removed` | `worktree_dirty`（未传 `--force`） | 非托管路径或参数错误 |
| `scan` | 扫描范围、生成基线、`activation_index`、规则衰减台账与路线分层 | 成功 | — | 参数/路径/合同/生成目录拒绝 |
| `preflight` | 候选副本静态预算（支持 `--ratchet-on hot\|total\|both`）、全包分面变化、锚点与全包多宿主投射预检 | `static_ok: true` | 棘轮/目标/锚点/投射等门禁失败 | 输入或基线非法 |
| `stage-patch` | 从候选副本自动生成确定性补丁目录与删除清单 | `staged` / `no_changes` | — | 参数/生成路径/读取错误 |
| `bench` | 隔离工作区 A/B（及可选 Arm C）探针与成本对照 | `verified_equivalent` / 授权例外 | 回归 / `baseline_invalid` / 缺陷未复现或未修复 | 身份漂移 / 标尺篡改 / 探针不可运行 |
| `bisect` | 单文件确定性失败的标题/段落级自动二分修复 | 修复并通过验证 | 无法自动修复 | 同 `bench` 前置拒绝 |
| `apply` | 三方哈希冲突检查后原子落盘并写恢复日志 | `applied` / `already_applied` | `concurrent_edit_conflict`（零写入） | 参数/符号链接/补丁错误 |
| `verify --tier 0` | 独立复算收据、标尺、棘轮、全包分面变化、锚点、外部引用及可选 `--audit-ledger` 并封存 | `passed: true` | 封存不通过 / 收据不一致 / 台账未完备 | 参数/基线/目标不匹配 |
| `rollback` | 按恢复日志精准撤销本次落盘 | `rolled_back` | `partial_rollback_preserved_conflicts` | 日志缺失或损坏 |
| `audit-gen` | 生成全包分波台账、强模型诊断信号、`package_summary`、跨代消融队列与 `--carry-over` 续写 | 成功 | — | 参数、路线合同或前序台账非法 |
| `audit-seal` | 刷新源树并封存全包台账：强制核验源哈希、已审 `[CODE]`/`[EVAL]` 来源、完备处置与正反探针引用 | `sealed` | `incomplete`（含 `unresolved` 清单） | 参数、台账格式或刷新失败 |
| `blind-eval` | 磁盘原版/候选匿名打乱盲审（`--swap-order` 检出位置偏置）并桥接成本指标 | `prepared` / `arm_b_preferred` / `tie_or_equivalent` | `arm_a_preferred` | 参数/文件缺失/运行器失败 |
| `mine-traces` | 从 git `fix` 历史与 `docs/solutions/` 抽取 `advisory_draft` 最小回归用例 | `mined` / `no_traces_found` | — | 参数或仓库路径非法 |
| `catalog-audit` | 全目录发现层总 Token 预算、`N×N` 路由混淆矩阵与跨 Skill 重复样板审计 | `ok` | `budget_exceeded`（超出 `--max-catalog-tokens`） | 参数或 `skills/` 目录缺失 |
| `evolve` | 有界 Pareto 自动演化环：按 `preflight` + `bench` 筛选原子候选，保留支配胜者 | `evolved`（产出 `winning-patch/` 与收据） | `no_dominating_candidate` | 参数或候选目录非法 |
| `task-eval.cjs`（独立脚本） | 双臂新鲜执行真实任务评测（`development` / `holdout` 分离，绑定 profile 与用例摘要） | 两臂全过且输入未变 | 任一用例失败或输入被修改 | 参数、用例或 profile 非法 |

---

## 6. 信任边界与输出契约

### 强制边界披露（`loud convention`）
- `harden-ir.cjs` 提供**确定性本地检查、三方写冲突保护与未签名 JSON 收据内部一致性校验**；
- 它**不是**宿主级强制阻断 hook，未签名 JSON 收据也不提供密码学来源证明；
- 探针命令会继承当前环境与软链 `node_modules`，因此只允许运行受信任命令；外部副作用、宿主运行时投射与跨会话授权仍属显式声明的 `loud convention`。

### 收口输出：四层互不代偿决策包（Tiered Decision Packet）

每次 `mode:plan` 或 `mode:apply` 收口均须分别报告以下四层证据，未执行项如实标 `not_run` 或 `unmeasured`，**禁止用任一层代偿另一层**：

1. **Structure（结构层）**：`optimization_goal`、`activation_index` 与碰撞告警、`hot_followed` 净变化、`tier_changes`、多宿主投射检查结果。
2. **Behavior & Oracle（行为与标尺层）**：保护探针通过次数、`defect_fixes_verified`（红转绿缺陷探针）、`verdict`、标尺改写或锚点退役记录。
3. **Cost & Reviewability（成本与可审性层）**：实测 `context_efficiency`（输入/输出/推理 Token、轮次、`cost_usd`、`--aa-receipt` 噪声结论）与人工审查 diff 范围。
4. **Field Outcome & Residuals（现场与残留层）**：真实任务/实模型验证情况（若运行）、全部 `degraded` 项（如 `anchor_retirement_approved`、`external_ref_unbound`）、全部 `warnings`（如 `single_run_k1`、`efficiency_regressed_unblocked`、`no_machine_defect_probe`）、残留 `[BLIND]` 盲区，以及明确采用建议（`adopt` / `no-change` / `keep_open`）。
