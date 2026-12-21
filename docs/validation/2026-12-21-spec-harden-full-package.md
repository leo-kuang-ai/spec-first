# spec-harden 全包优化机制验证

本轮目标是让 `spec-harden` 优化存量 Skill 时覆盖整个受管源包，适配强模型减少通用自律提示、保留不变量与工具/预言机合同，并把缺证据的文件显式留在未完成状态。

## 已实施

- `audit-gen --scope <skill-dir>` 为每个输入文件生成 `coverage_ledger` 行，包含 `surface`、`runtime_tier`、原始哈希、`evidence_tier`、`disposition`、`owner`、`source_ref`、`next_action` 与静态证据原因。静态盘点默认标为 `[BLIND]` 和 `evidence_missing`，不会伪造行为证据。
- 新增 `audit-seal --audit <audit-gen.json>`。它重新盘点当前源树，校验包清单、哈希和行级字段，拒绝缺证据、源漂移、重复/遗漏行，以及没有正向和对抗探针引用的 `[BLIND]` 删除候选。
- `spec-harden` 入口明确全包审计默认值，详细流程放在按需的 `references/full-package-optimization.md`。入口压缩到 61 行、7,214 字节，低于本轮前的 7,233 字节预算。
- 全包参考把入口、热引用、条件引用/agent、script/contract、eval/test、notice/docs 分波处理，并要求分别报告 hot-context delta、total-package delta、行为/成本/现场证据和强模型脚手架消融结果。

## 验证

- `npx jest --runInBand tests/unit/spec-harden-*.test.js`：7 个测试套件、368 个测试通过。
- `npm run lint:workflow-entry-budget`：36 个 Skill、17 条路线，0 failures。
- `npm run lint:skill-entrypoints`：扫描 433 个文件通过。
- `npm run typecheck`：225 个 JavaScript 文件通过。
- `spec-harden preflight --check-projections`：Claude、Codex、Cursor、Kiro、Qoder、OpenCode、ZCode、Pi、agy 共 9 个宿主通过。基线中已有的 `tests/conftest.cjs` unresolved directive 仍作为 warning 保留。
- `audit-seal` 在当前 `skills/spec-harden` 包的 10 个文件上完成一次通过演示。

`fresh_source_eval`：`not_run`。本轮没有启动新的 helper reviewer，按项目 fallback 以当前磁盘源码、聚焦合同测试和入口/投射门禁完成只读复核，因此不把当前会话的读取或测试冒称为独立模型语义评测。

## 证据边界

本轮验证证明了静态全包盘点、封存门禁、入口预算和项目回归。没有运行真实 Claude、OpenAI 或其他厂商模型的 A/B 任务，也没有得到现场质量、token 成本或跨模型泛化结果，这些层级保持 `unmeasured`。

---

## 第二阶段：全包优化闭环加固（防绕过、分波增量续写、全包度量与传感器校准）

在上一阶段建立 `audit-gen` / `audit-seal` 基础台账后，本阶段审查并补齐了存量 Skill 全包优化与强模型适配链路上的剩余工程断点：

### 已实施

- **分波、强模型诊断与优先队列（`audit-gen`）**：每个 `coverage_ledger` 行新增 6 波次标注（`wave` 1–6、`wave_name`）、估算 Token 及单文件 `signals`（锚点、补偿规则、`prompt_hygiene`、巨型代码/模板围栏块 `large_fenced_blocks_count`/`fenced_bytes`、`code_shadow`、重复段落、兄弟样板、孤立文件、脆性测试耦合及发现层信号），顶层输出 `package_summary`（按 `surface` 与 `wave` 分面统计总包与热/冷体量）与按波次和信号排序的全包 `optimization_backlog`。
- **多波次增量续写（`audit-gen --carry-over <prior.json>`）**：未改动文件按 SHA-256 精确继承既有审阅裁决；已改动文件强制重置为 `[BLIND]` / `evidence_missing` 并标 `stale_due_to_edit: true`，防止改稿后静默沿用旧证据。
- **反橡皮图章与防哈希绕过（`audit-seal`）**：强制校验 64 位 `source_inventory_digest` 与逐行 `sha256`（删字段不再绕过漂移检测）；`[CODE]`/`[EVAL]` 必须具备可回源 `source_ref` 且 `evidence_basis` 不可留为 `static_inventory_only`/`stale_after_source_edit`；`[BLIND]` 删除候选要求互不相同的 `positive_probe_ref` 与 `adversarial_probe_ref`；修复刷新 `routes_source` 失效时未捕获 `exitCode !== 0` 的异常。
- **全包体量度量与封存联动（`preflight` / `verify --tier 0`）**：`preflight` 新增支持 `--ratchet-on hot|total|both`；`preflight` 与 `verify` 均输出 `total_package_bytes`、`total_package_byte_delta`、`total_package_compression_ratio_pct` 与 `per_surface_deltas`；`verify --tier 0` 新增 `--audit-ledger <audit.json>`，在最终封存时一步验证行为收据、棘轮、作用范围覆盖与全包台账完备性。
- **全包九宿主投射预检与传感器校准**：`checkMultiHostProjections` 从仅查 `SKILL.md` 扩展到全包所有非 eval Markdown 文件（含 `references/` 与 `references/agents/` 的 `transformAgentContent`）；统一并增强 `hasExclusionCue`（识别 `use <other-skill> for ...` 及中文排除边界）与 CJK `indexTokens`；修复 `cache_busting_static_prefix` 对行内代码审查示例（如 `` `Date.now()` ``）的误报，新增 `model_compensating_prose` 传感器。
- **入口与文档同步**：`skills/spec-harden/SKILL.md` 压缩至 61 行 / 7,210 字节（低于 7,214 字节基线）；同步更新 `references/full-package-optimization.md`、`references/verification-and-sealing.md`、`docs/user-guide/25-spec-harden使用指南.md`、`docs/user-guide/26-spec-harden执行流程.md` 与 `CHANGELOG.md`。

### 验证（四层证据分列）

- **Structure**：
  - `npm run typecheck`：225 个 JS 文件通过。
  - `npm run lint:workflow-entry-budget`：36 个 Skill、17 条路线、0 failures（`spec-harden` 61 行 / 7,210 B）。
  - `npm run lint:skill-entrypoints`：433 个文件通过。
  - 全仓 36 个 Skill 431 个非 eval Markdown 文件 9 宿主投射干跑零 `<this-skill-dir>` 误报与转换异常，同时真实检出 6 个既有 Skill 的 Cursor `argument-hint` 未镜像项（基线既有，未扩面改动）；`skills/spec-harden` 自身 5 个 Markdown 文件 9 宿主投射 0 issues。
- **Behavior & Oracle**：
  - `tests/unit/spec-harden-audit-ledger.test.js` 扩展为 5 组正反例与端到端测试（覆盖哈希绕过、橡皮图章拦截、`--carry-over` 失效、`preflight --ratchet-on both`、非入口投射拦截、`verify --audit-ledger` 联动及中英文传感器精度）。
  - `skills/spec-code-review` 实跑确认 `has_exclusion_cue: true`、`prompt_hygiene: 0`（历史误报均已消除）。
  - `skills/spec-harden` 自身 10 文件全包 `audit-gen` → `audit-seal` → `verify --tier 0 --audit-ledger --ratchet-on both` 端到端通过（`[CODE]: 9, [BLIND]: 1`，`unresolved_count: 0`）。
  - `npx jest tests/unit/spec-harden-*.test.js`：**7 个测试套件、371 个测试全部通过**（`spec-harden-task-eval`、`spec-harden-audit-ledger`、`spec-harden-world-class`、`spec-harden-evolution`、`spec-harden-goal-contract`、`spec-harden-trust-boundary`、`spec-harden-verification`）。
- **Cost & Reviewability**：
  - `SKILL.md` 入口从 7,214 B 降至 7,210 B（−4 B）；真实厂商模型 input/output/reasoning tokens、turns 与美元成本保持 `unmeasured`。
- **Field Outcome & Residuals**：
  - `fresh_source_eval`：已完成独立只读子代理正式评审（见下方第三阶段）；首轮检出 3 P1 / 5 P2 / 1 P3 全部修净并补齐对抗回归。
  - 真实多厂商强模型（Claude/GPT/Gemini）`task-eval.cjs` 双臂行为执行与冻结 holdout 成本数据仍待接入受权外部执行器后补齐（保持 `unmeasured`）。

---

## 第三阶段：模块拆分、独立 `fresh_source_eval` 挑刺修复与宿主镜像同步

### 已实施

1. **模块化拆分 [harden-audit.cjs](../../skills/spec-harden/scripts/harden-audit.cjs)**：将全包分类、分波、分面统计与 `audit-gen`/`audit-seal` 引擎从 `harden-ir.cjs` 抽离为独立零依赖 CommonJS 模块，`harden-ir.cjs` 减重 449 行，保持 CLI 与 exports 100% 兼容。
2. **正式 `fresh_source_eval`（独立只读子代理）全量修复**：
   - **P1 修复 1**：`audit-seal` 反橡皮图章扩展到全部非 `evidence_missing` 行（含 `[BLIND]`），拒绝未修改的 `static_inventory_only`/`stale_after_source_edit` 与 `audit-gen` 默认占位 `reason`。
   - **P1 修复 2**：`audit-gen` 与 `audit-seal` 将相对 `routes_source.path` 按 `--repo` 解析（修复 worktree / 临时仓跨 cwd 漂移），并在 `audit-seal` 中强制校验 `routes_source.sha256`（变更即报 `audit_routes_contract_changed`）。
   - **P1 修复 3**：对齐 `verification-and-sealing.md` 与 `harden-ir.cjs` 对 `--ratchet-on total|both` 的精确口径（棘轮约束热区与全包 Markdown 正文，非 Markdown `scripts/`/`assets/` 下沉增减由 `total_package_byte_delta` 与 `per_surface_deltas` 独立报告）。
   - **P2 修复**：`verify --audit-ledger` 改为逐文件核验交付范围覆盖与 `preset` 一致，并自动豁免仓内台账控制文件；`--carry-over` 禁止洗白 `stale_due_to_edit: true` 并记 `carried_stale_unresolved`；修复 `model_compensating_prose` 被 `!NEGATION_CONTEXT_RE` 屏蔽的 2 条死分支；`checkMultiHostProjections` 不再跳过非入口文档中的 fenced bash 代码块；`hasExclusionCue` 排除自指与冠词/代词、`indexTokens` 对中文词段统一 2-gram 切分。
   - **P3 修复**：`audit-seal` 在 `!current.sha256` 时显式报 `ledger_file_unreadable`，不静默跳过。
3. **全新强模型上下文实战探针（`mode:plan scope:skills/spec-code-review`）反馈修复**：
   - 修复 `classifyPackageSurface` 优先级：`evals/` 优先于文件名含 `contract`（`06-one-way-door-contract-break.yaml` 归入 `test_or_eval` Wave 5），`*-schema.json` 优先于 `/references/`（`findings-schema.json` 归入 `contract` Wave 4）。
   - 在 `SKILL.md`（进一步压缩至 **61 行 / 7,177 B**）、`full-package-optimization.md` 与 `quality-diagnosis.md` 中补齐 `mode:plan` 的 `audit-gen` 与 `--routes`/`--goal` 指导，并统一四层 Tiered Decision Packet 命名。
   - 探针同时在真实存量包 `skills/spec-code-review` 上产出可执行全包计划（精准发现 git 跟踪的 `references/personas/spec-first.code-workspace`、`findings-schema.json` 缺失 `why_it_matters.minLength` 以及 `subagent-template.md` 25.4 KB 多倍运行时模板膨胀，建议 `keep_open` 分批落地）。
4. **受管宿主运行时刷新**：通过 `node bin/spec-first.js init --claude -y`、`--codex -y`、`--agy -y` 重新投射最新源码至 `.claude/`、`.codex/` 与 `.agents/skills/`（保留原 developer profile `agy-validation`），并通过三宿主 `doctor` 验证。

### 本阶段验证

- `npm run typecheck`：226 个 JS 文件通过（含新增 `harden-audit.cjs`）。
- `npm run lint:workflow-entry-budget`：36 个 Skill、17 条路线、0 failures（`spec-harden` 61 行 / 7,177 B）。
- `npm run lint:skill-entrypoints`：433 个文件通过。
- `tests/unit/spec-harden-audit-ledger.test.js`：全部对抗回归通过（含 3 P1 / 5 P2 / 1 P3 与分类顺序修复）。
- `npx jest tests/unit/spec-harden-*.test.js`：**7 个测试套件、371 个测试全部通过**。
- `spec-first doctor --claude / --codex / --agy`：`CLAUDE` 正常、`CODEX` 正常、`AGY` 36 个技能投影到位（仅既有本机 MCP setup `sequential-thinking` / `context7` pending，非本轮 drift）。
