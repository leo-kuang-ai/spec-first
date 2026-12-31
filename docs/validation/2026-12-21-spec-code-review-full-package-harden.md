# `spec-code-review` 全包优化与强模型适配验证记录

本轮使用升级后的 `spec-harden mode:apply goal:combined` 对 `skills/spec-code-review/` 完整源码包执行隔离优化、红转绿缺陷修复、59 文件全包台账封存与独立 `fresh_source_eval` 复核，并将候选机械落回主工作树。

## 改动清单

| 文件 | 变更前 | 变更后 | 差值 | 目的与消费者影响 |
| --- | ---: | ---: | ---: | --- |
| `references/personas/spec-first.code-workspace` | 343 B | 已删除 | −343 B | 消除 git 跟踪的本地编辑器工作区文件，避免本地路径泄露至 9 宿主镜像 |
| `references/findings-schema.json` | 8,581 B | 8,609 B | +28 B | 为 `why_it_matters` 补齐 `"minLength": 1`，对齐 `findings-mechanics.py` 消除 L0/L2 漂移 |
| `references/subagent-template.md` | 25,408 B | 11,701 B | −13,707 B (−53.9%) | 以 `{schema}` 作为唯一枚举/锚点真相源，消除重复枚举、冗余示例与 WEAK/STRONG 教学段；完整保留 compact/full 传输、quote-the-line、8 条 FP 抑制、1000 行例外、只读边界与全部槽位（6–10× 并发乘数） |
| `references/validator-template.md` | 8,223 B | 6,198 B | −2,025 B (−24.6%) | 精简重复三问与示例表述，完整保留三态决策、8 类 `protected_subject`、严格 `counterevidence`、remote/index 隔离读取与只读门禁（最多 15× 并发乘数） |
| `references/select-and-route.md` | 10,175 B | 8,503 B | −1,672 B (−16.4%) | 与 `persona-catalog.md` 去重合并条件选择边界，保留全部路由规则、silent-pass 守卫与既有合约引脚 |
| `references/personas/agent-native-reviewer.md` | 9,271 B | 9,254 B | −17 B | 消除第 2 节与 Output Format 中完全重复的 Capability Map 表头（`duplicate_wasted_bytes` 归零） |
| `tests/unit/spec-code-review-harden-defects.test.js` | 新增 | 3 项测试 | 新增 | 冻结红转绿缺陷回归（`personas/` 仅 `.md`、`why_it_matters.minLength >= 1`）以及 `{schema}`/`{persona_file}`/`{diff_scope_rules}`/`{file_list}`/`{diff}` 单次占位符嵌入与只读行无条件插值守卫 |

## 四层证据分列（Tiered Decision Packet）

### 1. Structure
- **优化目标**：`combined`（`--ratchet --ratchet-on both`），使用路线合同 `src/cli/contracts/workflow-entry-budget.json`。
- **热区（`local-report-only` `must_read`）**：`SKILL.md`（68 行 / 5,999 B）+ 6 个必读引用保持 **43,050 B / 0 B 净增长**（416 行，远低于 741 行预算）。
- **整包体量变化**：Markdown 正文净减 **−17,421 B**（引用池由 2,544 行降至 2,424 行），整包总净减 **−17,736 B**（其中 `contract: +28 B`、`reference: −17,764 B`、`entry: 0 B`、`script: 0 B`）。
- **全包覆盖台账（`audit-seal` + `verify --audit-ledger`）**：59 / 59 文件完整封存（`unresolved_count: 0`、`[CODE]: 25`、`[BLIND]: 34`、`modify: 5`、`protect: 43`、`retain: 11`），19 个未测语义的 persona 如实保留 `[BLIND]` 保护状态。
- **九宿主投射预检**：`preflight --check-projections` 覆盖 Claude、Codex、Cursor、Kiro、Qoder、OpenCode、ZCode、Pi、AGY 共 9 宿主、全部 42 个 Markdown 文件，`issues: []`。

### 2. Behavior & Oracle
- **隔离 A/B `bench`**：
  - 保护探针（`protect`：6 个既有 `spec-code-review` 测试套件、129 项测试）：Arm A 1/1 → Arm B 1/1（`verified_equivalent`）。
  - 红转绿缺陷探针（`fix`：`spec-code-review-harden-defects.test.js`）：Arm A 0/1（RED）→ Arm B 1/1（GREEN，`defect_fixed`，`defect_fixes_verified: 1`）。
  - 主工作树机械 `apply` 无冲突，联动封存 `verify --tier 0 --audit-ledger --ratchet --ratchet-on both` 通过（`passed: true`、`receipt_verified: true`、`degraded: []`）。
- **独立 `fresh_source_eval` 挑刺与二次修复**：
  - 独立只读子代理在初稿落盘后复核全部 diff，检出并立即修复了 **1 个 P1**（`subagent-template.md` 正文引用了 3 次 `{schema}` 占位符，全局替换会三倍注入 schema → 修复为正文仅单次 `{schema}`，并把全部 5 个大占位符单次嵌入约束下沉到 `spec-code-review-harden-defects.test.js`）、**1 个 P2**（只读规则行无条件插值 `{review_artifact_dir}/{reviewer_name}.json` 在缺目录时退化为根路径 → 改为概念引用非空 `REVIEW_ARTIFACT_DIR`）以及 **2 处 P3** 细微措辞回补（`diff-only` 的 `or claim plan-aware coverage` 与 `previous-comments` 的 `Keep prior feedback limited to its own lens.`）。
- **最终交付树验证**：全部 8 组聚焦测试（7 组 `spec-code-review-*.test.js` + `dispatch-authorization-matrix-contracts.test.js`）以及 `plugin-modules.test.js`、`npm run lint:workflow-entry-budget`、`npm run lint:skill-entrypoints`、`npm run typecheck`、`git diff --check` 全部通过。

### 3. Cost & Reviewability
- 静态压缩主要落在每次派发会被 **6–10× / 最多 15×** 并发放大的 `subagent-template.md`（−13,707 B）与 `validator-template.md`（−2,025 B），单次派发审查预计可减少 ~20,000–35,000 静态输入 Token。
- 真实厂商强模型实测 `input_tokens` / `output_tokens` / `reasoning_tokens` / `turns` / `cost_usd` 与 `--aa-receipt` 仍为 **`unmeasured` / `not_run`**。

### 4. Field Outcome & Residuals
- **采用建议**：`adopt`（限于本轮已证实的缺陷修复与高倍模板单真相源精简）。
- **残留 `[BLIND]` 与未完成项**：
  - 19 个 persona 文件与 10 个声明式 `evals/cases/*.yaml` 仍缺少真实厂商强模型双臂行为执行评测（`task-eval.cjs`）；遵循不盲删 `[BLIND]` 规则原则，本轮未对 persona 领域规则做消融。
  - 后续若接入受权外部模型执行器，可优先对 `subagent-template.md` / `validator-template.md` 及核心 persona 跑 `task-eval.cjs` development + holdout 行为对照，并同步决定是否推进 P4（将参数冲突与 task-context 预校验下沉到 `review-scope.py`）。
