---
title: "spec-first 面向新一代强模型的代际瘦身重构总方案（v2）"
type: refactor
status: completed
date: 2026-12-24
revision: 2
scope: skills/, skills/_shared/, src/cli/contracts/workflow-entry-budget.json, src/cli/plugin-sync.js, scripts/lint-workflow-entry-budget.js, scripts/sync-shared-references.js, templates/claude/commands/spec/, tests/
charter_ref: docs/methodology/结构化项目角色契约.md
---

# `spec-first` 面向新一代强模型的代际瘦身重构总方案（v2）

> **核心演进判据（宪章 v4.0）：** 这次演化是否用最小可维护机制，更快地把正确意图转化为经独立标尺证实的可信变更，同时降低人类审查、集成与未来维护总负载？
>
> **计量约定（全文统一）：** 全部体积均采用十进制 SI 单位（`1 KB = 1,000 B`，`1 MB = 1,000,000 B`），与 `workflow-entry-budget.json` 原始字节及 `lint-workflow-entry-budget.js --json` 完全一致；所有基线事实均采自 `HEAD`（`f09d67272`）。

---

## 1. 背景与已确认的顶层决策

截至 2026 年 12 月，主流前沿编码 / Agentic 模型已迈入新一代（如 Claude Opus/Sonnet 5.6、GPT-6.3 Astra / GPT-6.2 Sol / Codex、Gemini 4 Carbon/Neon/Hydrogen、DeepSeek-V4 Pro、Qwen4 Max、GLM-5.3、MiniMax M3）。这类模型原生具备强自主规划、并行检索、子 Agent 编排与自纠错能力。

当前 `spec-first` 仓库在 **128 个可执行脚本（2.51 MB）+ 40 份 Schema/配置资产（212.3 KB）+ 9 宿主编译投射引擎**之外，背负着 **36 个 Skill（423 份 MD，3,524.0 KB）+ `skills/_shared/`（8 份 MD，91.0 KB）= 共 431 份 Markdown、3,615.0 KB（3.62 MB）** 的重型流程散文，单次必读热区高达 **40.7–152.7 KB**。大量历史 `model_compensating` 散文抬高首轮成本，诱发字面指令冲突与高额维护税。

### 已确认的四项顶层决策（含审查修订拍板）

1. **两阶段演进（一期零破坏，二期再收敛）**：
   - **Phase 1（一期）**：保留全部 36 个 Skill 入口与 9 宿主投射兼容，将高频核心与超重 Skill 彻底重构为强模型薄契约，全量补齐并收紧路线与总包预算。
   - **Phase 2（二期，独立评审立项）**：在一期实测数据基础上，再评估低频边缘 Skill 的合并、可选插件包与 Major v2.0 迁移（含 9 宿主旧镜像自动回收）。
2. **单 Skill 目标标准（`Thin-Contract v1`）**：
   - 常规入口 `SKILL.md`：**≤ 5.0 KB（≤ 60 行）**；
   - 单次必读热区（`must_read`）：**≤ 15.0 KB（≤ 3.8K est_tokens）**，必读文件数 **≤ 3 个**，且**严禁把无条件必执行的阶段文档搬入 `on_demand` 刷假压缩**；
   - 发现层 `description`：**≤ 280 字符（≤ 70 est_tokens）**，仅含精准触发与真实同级排除词（元治理 Skill 豁免规则见 §3.1）；
   - **100% 保留全部可执行脚本、Schema 与五大硬出口边界（`G1–G5`）**，按宪章 `A2` 持续把机械规则下沉 `L0–L2`。
3. **Wave 0 硬前置（先修测试基线与工具链盲区）**：
   - 先处置 `9c62e6bc8` 删除 `skills/*/evals/` 后遗留的 **32 个既有失效单测文件**，收紧陈旧预算松弛，升级 `lint-workflow-entry-budget.js` 封堵 `on_demand` 搬家漏洞，并清理 `spec-harden` 全部 6 处旧模型代际硬编码。
4. **Wave 1 试点改为低耦合 `spec-debug`（再攻高耦合 `spec-plan` + `_shared`）**：
   - **Wave 1 试点选定 `spec-debug`**（0 `_shared`、0 `references/agents/`、0 `HIGH_VALUE_SKILL_ANCHORS`、9 份 MD / 83.7 KB / 40.7 KB 热区），干净打穿 `Thin-Contract v1` + Stage A/B + `task-eval.cjs` 实测 + 子 Agent 审查闭环；
   - 验证通过后再在 **Wave 2a** 协同处理高耦合枢纽 **`spec-plan` + `skills/_shared/references/` + `references/agents/` + `src/cli/plugin-sync.js` 锚点**。

### Goals / Non-Goals

- **Goals（与 §4 分项上限严丝合缝）：**
  - **9 个 Tier 1 核心热区合计**从 **653.2 KB**（其中 8 个多文件热区 **631.3 KB**）压降至 **≤ 123.0 KB**（8 个多文件热区 **≤ 111.0 KB**，降幅 **≥ 81%**）；
  - **全仓 Markdown 总量（含 `skills/_shared/`）**从 **431 文件 / 3,615.0 KB** 压降至 **≤ 1,450.0 KB（降幅 ≥ 60%）**；
  - **常驻发现层总预算**在 Wave 4 收口时从 **2,777 est_tokens** 压降至 **≤ 1,800 est_tokens**（由 `catalog-audit --max-catalog-tokens 1800` 校验）；
  - **36/36 Skill 全部补齐 `routes` 与 `total_md_max_bytes` 声明**，并覆盖 16 份 `templates/claude/commands/spec/*.md` 命令 frontmatter 对齐。
- **Non-Goals（一期不做）：**
  - 不删除或重命名任何公开 Skill（保持 36 入口零破坏）；
  - 不弱化或删除任何可执行脚本、Schema 校验器与安全/授权边界；
  - 不手改 `.claude/`、`.codex/`、`.agents/skills/` 等 9 宿主生成态镜像（任何 `spec-first init` 跨边界刷新须按宪章 `B3` 单独获用户确认）；
  - 不靠静默削弱测试断言换取压缩率。

---

## 2. 2026-12-24 全仓基线体检（统一 SI 单位）

> **基线复现口径**：MD 体积统计 `skills/<skill>/**/*.md` 与 `skills/_shared/**/*.md`（排除 `__pycache__` / `.DS_Store`）；热区体积以 `workflow-entry-budget.json` 的 `must_read` 实际文件字节求和；发现层以 `node skills/spec-harden/scripts/harden-ir.cjs catalog-audit --repo . --json` 为准；可执行脚本仅统计 `.js`/`.cjs`/`.mjs`/`.py`/`.sh`。

| 指标 | 当前基线（实测） | 一期收口目标（Wave 4） |
| --- | --- | --- |
| Skill 总数 | 36（16 `workflow_command` + 16 `standalone_skill` + 4 `internal_only`） | 36（零破坏） |
| Skill Markdown（36 包） | **423 文件 / 3,524.0 KB（3.52 MB）** | **≤ 1,400.0 KB** |
| 共享真相源 `skills/_shared/` MD | **8 文件 / 91.0 KB**（经 `sync-shared-references.js` 同步到 7 个 Skill） | **≤ 50.0 KB**（同步收敛） |
| `skills/` 全量 Markdown 合计 | **431 文件 / 3,615.0 KB（3.62 MB）** | **≤ 1,450.0 KB** |
| 入口 `SKILL.md` 总量（36 个） | **385.5 KB**（均值 **10.7 KB**） | **≤ 170.0 KB**（均值 ≤ 4.7 KB） |
| Tier 1（9 个核心）热区合计 | **653.2 KB**（其中 8 个多文件热区 **631.3 KB**，均值 78.9 KB） | **≤ 123.0 KB**（8 多文件 **≤ 111.0 KB**） |
| 可执行脚本资产（`.js/.cjs/.mjs/.py/.sh`） | **128 文件 / 2,506.9 KB（2.51 MB）**（另含 40 份 Schema/配置资产 212.3 KB） | 100% 保留并按需新增 `.cjs` L2 校验器 |
| 发现层 `description` 常驻开销 | **2,777 est_tokens**（**19/36** 超 280 字符；最长 `autoresearch` 798 字符） | **≤ 1,800 est_tokens**（常规单条 ≤ 280 字符） |
| 已声明 `routes` 的 Skill 数 | 18 / 36 | **36 / 36**（含 `total_md_max_bytes`） |
| 既有 `evals/` 失效单测文件 | **32 个单测文件在 `HEAD` 上因 `9c62e6bc8` 报 `ENOENT`** | **Wave 0 清零（0 个 `ENOENT` 失效用例）** |

### 四大结构性风险面（审查确认）

1. **零脚本纯散文巨无霸 + 共享同步网**：`spec-plan`（470.6 KB / 43 MD）、`spec-ideate`（235.0 KB / 22 MD）、`spec-brainstorm`（209.6 KB / 22 MD）合计 915.2 KB 纯散文且受 `skills/_shared/references/`（53.2 KB / 4 份同步文件）交叉绑定。
2. **启动必读链条过长**：`spec-plan`（10 必读 / 152.7 KB）、`spec-work`（9 必读 / 125.0 KB）、`spec-brainstorm`（8 必读 / 65.8 KB）、`spec-doc-review`（7 必读 / 63.3 KB）、`spec-compound`（7 必读 / 61.9 KB）。
3. **隐藏跨包硬编码耦合**：`src/cli/plugin-sync.js:53-75` 的 `HIGH_VALUE_SKILL_ANCHORS` / `HIGH_VALUE_COMMAND_ANCHORS`、16 份 `templates/claude/commands/spec/*.md` frontmatter、以及 `tests/unit/plugin-modules.test.js:804-882` 等跨包路径断言。
4. **既有失效测试与预算松弛**：`workflow-entry-budget.json` 上 `spec-code-review` 仍有 **+55.3 KB** 陈旧松弛预算（实测 43.1 KB vs 预算 98.3 KB），且 32 个单测文件在 `HEAD` 已坏。

---

## 3. 强模型薄契约设计规范（`Thin-Contract v1`）

### 3.1 单 Skill 架构规范与硬约束

1. **语言与源码治理契约**：
   - 所有 Skill 源码（`SKILL.md`、`references/`、模板、示例）严格遵守 `docs/contracts/workflows/skill-agent-quality-governance.md` 的 **English-only** 源码规则（禁止中英双语重复）；
   - 保留 `docs/contracts/workflows/honest-closeout.md`（覆盖 `spec-work` / `spec-debug` / `spec-code-review`）、`mutation-enforcement.md`（明确标注每条门禁是 `hard gate` 还是 `loud convention` 及未强制范围）与 `fresh-source-eval-checklist.md` 契约；
   - 同步维护 16 份 `templates/claude/commands/spec/*.md` 的 `description` 与 `argument-hint`。
2. **发现层（Frontmatter）**：
   - 常规 Skill `description` **≤ 280 字符**：1 句精准触发 + 1 句真实同级排除词（来自 `catalog-audit`）；
   - **显式豁免（记录在案，不伪造达标）**：元治理控制器 `using-spec-first`（现 430 字符，负责 36 Skill 总分流边界）与 `spec-harden`（现 349 字符 / 7.1 KB，承载 16 条 CLI 子命令与全包封存协议）允许在 Wave 4 单独申请 **≤ 7.2 KB / ≤ 360–430 字符** 的书面豁免，或在确认零回归前提下进一步精简；其余 34 个 Skill 一律满足 `SKILL.md ≤ 5.0 KB` 与 `description ≤ 280 字符`。
   - 若带 `argument-hint`，正文须镜像所有 `<word>:` 键名，防止 Cursor 裁剪 frontmatter 导致参数不可见。
3. **`SKILL.md` 正文（≤ 5.0 KB / ≤ 60 行）**：
   - 按语义收敛为五类要素（**不强制统一字面标题名**，以兼容既有稳定外部锚点或配合 Stage A 测试升级）：① Goal & Scope；② Hard Boundaries & Exit Gates（区分 `hard gate` vs `loud convention`）；③ Deterministic Floor（`L0–L2` 脚本/Schema 与退出码）；④ Minimal Workflow & On-Demand Triggers（`must_read` ≤ 3 文件、≤ 15.0 KB，**禁止把无条件必执行阶段搬入 `on_demand`**）；⑤ Output & Honest Closeout Contract。
4. **Reference、`_shared` 与 Persona 瘦身准则**：
   - 每条不变量只保留唯一真相源（Single Owner）；
   - 凡属 `scripts/sync-shared-references.js` `SYNC_MAP` 的共享参考，必须**修改 `skills/_shared/references/` 并运行 `npm run sync:shared-references` + `npm run check:shared-references`**，禁止单包私改造成漂移；
   - 专家角色（`references/agents/`、`references/personas/`）保留专属检查视角与反例触发条件，将公共输出格式与样板抽离至单一模板；
   - 消除全仓硬编码旧模型代际名称（含 `skills/spec-harden/references/quality-diagnosis.md:53` 与 `skills/spec-harden/scripts/harden-evolve.cjs:931,1011,1034,1041,1045`），改用能力特征描述（`frontier reasoning / agentic models`）。

### 3.2 L0–L2 新增确定性脚本契约（跨平台零依赖）

凡一期下沉的新增校验脚本（`skills/<skill>/scripts/*.cjs`）必须同时满足：
- **语言与依赖**：零外部依赖 Node.js CommonJS（`.cjs`，`node >= 20`，仅用 `node:*` 内置模块；不新增 Python/Bash 包装脚本，避开 Windows PowerShell 编码与 `run-python.sh` 兼容负担），自动纳入 `npm run typecheck`；
- **权限与退出码**：POSIX `0755` 可执行位、Windows 安全路径与参数引用、确定性退出码（`0` 通过 / `1` 校验失败 / `2` 参数或不支持 schema 关键字 fail-closed）；
- **无重名镜像冲突**：脚本文件名按 Skill 唯一命名（满足 `tests/unit/skill-script-mirror-parity.test.js`）；
- **与既有安全护栏兼容**：若为 `spec-plan` 新增只读校验脚本，须同步核对 `templates/claude/hooks/spec-plan-guard`、`scripts/evals/plan-handoff-checks.cjs:68-73` 与 `src/cli/plugin-sync.js:746-751` 的 `$SKILL_DIR/scripts/` 路径改写规则；
- **9 宿主真实同步验证**：新增脚本必须通过 `plugin.planBundledAssetSync()` 覆盖全部 `getSupportedPlatforms()` 的路径改写与同步单测（不单独依赖 `preflight --check-projections`）。

### 3.3 保留 vs 下沉 vs 消融 判定矩阵

| 分类 | 内容特征 | 处置方式 |
| --- | --- | --- |
| **Permanent `invariant`** | 授权门禁（`G1–G5` 及 `hard gate`/`loud convention` 声明）、数据面隔离（`A3`）、源/运行态隔离（`G3`）、下游消费 Artifact Schema、脚本入口与退出码、跨宿主参数镜像、`plugin-sync.js` 锚点契约 | **100% 保留**（若合并文件涉及 `plugin-sync.js` 锚点，须同步评审并更新 `plugin-sync.js` + `doctor` 测试） |
| **Deterministic Candidate** | 必填字段/章节检查、路径与权限校验、JSON/YAML 校验、9 宿主目录覆盖校验、预算与共享引用一致性 | **下沉 `L0–L2`**（`.cjs` 脚本 / Schema / CI lint / 单测） |
| **`model_compensating` 脚手架** | 通用工程常识说教、重复多遍的同一提醒、超长静态 Worked Examples、多文件互相复述的步骤手册 | **默认消融删除**，经正反探针与独立复核确认 |

---

## 4. 全仓 36 Skill 分级矩阵（全量 SI 字节，波次与目标严格对齐）

> 说明：热区列标 `declared` 表示 `workflow-entry-budget.json` 已登记的 `must_read` 实测字节；标 `entry*` 表示尚未登记 `routes`（当前列 `SKILL.md` 字节，一期全部补齐 `routes` 与 `total_md_max_bytes`）。「专属/引用测试」区分该 Skill 专属单测套件数与全仓字符串提及数（括号内为粗粒度 `tests/` 字符串提及数，不等同于脆耦合数）。

### Tier 1 — 巨型热区核心（9 个；当前热区合计 **653.2 KB** → 目标合计 **≤ 123.0 KB**；其中 8 个多文件热区 **631.3 KB → ≤ 111.0 KB**）

| Skill | Surface | 当前入口 | 当前必读热区 | 全包 MD | 脚本 | `desc` 字符 | 目标入口 / 目标热区 / 目标全包 MD | 一期波次 | 关键耦合与改造抓手 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `spec-debug` | workflow | 225L / 21.5 KB | **40.7 KB**（4 文件） | 83.7 KB（9） | 0 | 206 | ≤ 5.0 KB / **≤ 12.0 KB** / ≤ 35 KB | **Wave 1（标杆试点）** | 0 `_shared`、0 `agents/`、0 `plugin-sync` 锚点；砍通用排障教科书，保留复现→根因→红绿修复 + `honest-closeout` 契约 |
| `spec-plan` | workflow | 108L / 14.5 KB | **152.7 KB**（10 文件） | 470.6 KB（43） | 0 | 497 | ≤ 5.0 KB / **≤ 15.0 KB** / **≤ 180 KB** | **Wave 2a（共享枢纽）** | 含 4 份 `_shared`（53.2 KB）+ 16 份 `references/agents/`（112.0 KB）+ `plugin-sync.js` 4 锚点；先瘦 `_shared` 并把渲染参考移出 `must_read`、合并核心流程散文、瘦身 16 份 seed 样板 |
| `spec-work` | workflow | 117L / 14.4 KB | **125.0 KB**（9 文件） | 212.4 KB（19） | 2 | 514 | ≤ 5.0 KB / **≤ 15.0 KB** / ≤ 80 KB | Wave 2b | 含 `plugin-sync.js` 6 锚点 + `_shared` 同步；先做 Stage A 行为化测试升级，9 必读压至 ≤ 3 文件 |
| `spec-ideate` | workflow | 101L / 9.7 KB | **78.9 KB**（6 文件） | 235.0 KB（22） | 0 | 215 | ≤ 4.5 KB / **≤ 12.0 KB** / ≤ 85 KB | Wave 2b | 复用 Wave 2a 瘦身后的 `_shared` 渲染参考，6 必读收束为 ≤ 2 文件 |
| `spec-brainstorm` | workflow | 76L / 8.4 KB | **65.8 KB**（8 文件） | 209.6 KB（22） | 0 | 291 | ≤ 4.5 KB / **≤ 12.0 KB** / ≤ 80 KB | Wave 2b | 复用 Wave 2a 瘦身后的 `_shared`，8 必读对话微步骤合并为单页需求收敛契约 |
| `spec-doc-review` | workflow | 73L / 5.3 KB | **63.3 KB**（7 文件） | 231.7 KB（33） | 3 | 328 | ≤ 5.0 KB / **≤ 15.0 KB** / ≤ 120 KB | Wave 2b | 保留刚加固的 schema/脚本，7 必读合成与分派说明合并瘦身；persona 保留领域视角去公共样板 |
| `spec-compound` | workflow | 61L / 6.9 KB | **61.9 KB**（7 文件） | 148.3 KB（21） | 7 | 287 | ≤ 4.5 KB / **≤ 15.0 KB** / ≤ 75 KB | Wave 2b | 7 脚本完整保留；合并 7 必读中与脚本/YAML Schema 重复散文（同步 `_shared`） |
| `spec-code-review` | workflow | 68L / 6.0 KB | **43.1 KB**（7 文件） | 252.2 KB（42） | 5 | 255 | ≤ 5.0 KB / **≤ 15.0 KB** / ≤ 130 KB | Wave 2b | 5 脚本 + `plugin-sync.js` 2 锚点保留；Wave 0 先收紧 +55.3 KB 松弛预算，Wave 2b 压热区至 ≤ 15 KB |
| `spec-prd` | workflow | 173L / 21.9 KB | **21.9 KB**（1 文件） | 290.5 KB（21） | 4 | 550 | ≤ 5.0 KB / **≤ 12.0 KB** / ≤ 110 KB | Wave 2b | 入口 21.9 KB 与 desc 550c 大瘦身；4 脚本保留，20 份冷参考/模板同步设全包上限 |

### Tier 2 — 高入口 / 高散文中型 Skill（Wave 3，9 个）

| Skill | Surface | 当前入口 | 当前热区 | 全包 MD | 脚本 | `desc` 字符 | 目标入口 / 目标热区 / 目标全包 MD | 二期候选 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `spec-runtime-setup` | workflow | 151L / 20.6 KB | 20.6 KB（declared） | 78.4 KB（8） | 60+ | 197 | ≤ 5.0 KB / ≤ 12.0 KB / ≤ 40 KB | 保留核心（只瘦 MD，不动脚本与 `setup-registry.json`） |
| `spec-optimize` | workflow | 172L / 16.0 KB | 16.0 KB（declared） | 136.8 KB（13） | 5 | 308 | ≤ 5.0 KB / ≤ 12.0 KB / ≤ 60 KB | 评估与 `autoresearch` 边界 |
| `spec-compound-refresh` | workflow | 160L / 14.9 KB | 14.9 KB（declared） | 119.2 KB（15） | 3 | 335 | ≤ 5.0 KB / ≤ 10.0 KB / ≤ 55 KB | 二期评估并入 `spec-compound` |
| `spec-sweep` | standalone | 127L / 14.2 KB | 14.2 KB（declared） | 88.6 KB（11） | 5 | 265 | ≤ 5.0 KB / ≤ 10.0 KB / ≤ 45 KB | 二期可选包 |
| `autoresearch` | standalone | 111L / 11.5 KB | 11.5 KB（entry*） | 110.9 KB（19） | 2 | **798** | ≤ 5.0 KB / ≤ 10.0 KB / ≤ 55 KB | desc 798→≤260c；补 `routes`；二期可选包 |
| `spec-write-tasks` | workflow | 143L / 11.3 KB | 11.3 KB（declared） | 68.5 KB（4） | 0 | **532** | ≤ 4.5 KB / ≤ 10.0 KB / ≤ 35 KB | desc 532→≤260c；二期评估并入 `spec-plan` |
| `spec-resolve-pr-feedback` | standalone | 126L / 10.1 KB | 10.1 KB（declared） | 71.6 KB（7） | 5 | 185 | ≤ 4.5 KB / ≤ 10.0 KB / ≤ 35 KB | 保留核心 |
| `spec-write-skill` | workflow | 62L / 9.9 KB | 9.9 KB（entry*） | 70.7 KB（9） | 4 | 339 | ≤ 5.0 KB / ≤ 10.0 KB / ≤ 40 KB | desc 339→≤260c；补 `routes`；保留核心 |
| `spec-lfg` | standalone | 81L / 9.5 KB | 9.5 KB（declared） | 80.3 KB（10） | 2 | 225 | ≤ 4.5 KB / ≤ 10.0 KB / ≤ 40 KB | 保留核心（纯编排薄契约） |

### Tier 3 — 内部助手与中小型独立 Skill（Wave 4，14 个，全部补齐 `routes` 与 `desc ≤ 280c`）

| Skill | Surface | 当前入口 | 当前热区（均未登记 `routes`） | 全包 MD | 脚本 | `desc` 字符 | 目标入口 / 目标热区 / 目标全包 MD | 二期候选 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `spec-worktree` | internal_only | 157L / 14.9 KB | 14.9 KB（entry*） | 14.9 KB（1） | 1 | 175 | ≤ 4.5 KB / ≤ 4.5 KB / ≤ 10 KB | 保留内部助手 |
| `spec-simplify-code` | standalone | 110L / 14.2 KB | 14.2 KB（entry*） | 24.2 KB（5） | 0 | 198 | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 15 KB | 二期评估并入 `spec-code-review`/`spec-work` |
| `spec-commit` | internal_only | 128L / 12.3 KB | 12.3 KB（entry*） | 12.3 KB（1） | 0 | 171 | ≤ 4.0 KB / ≤ 4.0 KB / ≤ 8 KB | 保留内部助手 |
| `spec-promote` | standalone | 135L / 11.8 KB | 11.8 KB（entry*） | 25.5 KB（2） | 1 | 99 | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 15 KB | 二期可选包 |
| `spec-explain` | standalone | 92L / 10.3 KB | 10.3 KB（entry*） | 34.5 KB（8） | 0 | **316** | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 20 KB | 二期可选包 |
| `spec-test-browser` | internal_only | 90L / 9.9 KB | 9.9 KB（entry*） | 21.7 KB（3） | 2 | 224 | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 15 KB | 保留内部助手 |
| `spec-handoff` | standalone | 99L / 9.8 KB | 9.8 KB（entry*） | 18.6 KB（4） | 1 | **400** | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 12 KB | 保留核心 |
| `spec-commit-push-pr` | internal_only | 130L / 9.6 KB | 9.6 KB（entry*） | 70.5 KB（7） | 0 | 197 | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 30 KB | 保留内部助手 |
| `spec-dogfood` | workflow | 99L / 9.3 KB | 9.3 KB（entry*） | 39.1 KB（4） | 0 | **468** | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 20 KB | 二期可选包 |
| `spec-polish` | workflow | 92L / 8.5 KB | 8.5 KB（entry*） | 39.3 KB（12） | 5 | **286** | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 22 KB | 二期可选包 |
| `spec-product-pulse` | standalone | 94L / 8.5 KB | 8.5 KB（entry*） | 51.5 KB（7） | 0 | 69 | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 25 KB | 二期可选包 |
| `spec-strategy` | standalone | 94L / 7.4 KB | 7.4 KB（entry*） | 31.0 KB（5） | 0 | 173 | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 18 KB | 二期可选包 |
| `spec-riffrec-feedback-analysis` | standalone | 48L / 6.5 KB | 6.5 KB（entry*） | 30.1 KB（6） | 2 | **389** | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 18 KB | 二期可选包 |
| `spec-pov` | standalone | 61L / 5.6 KB | 5.6 KB（entry*） | 56.3 KB（13） | 2 | 255 | ≤ 4.5 KB / ≤ 8.0 KB / ≤ 28 KB | 保留核心 |

### Tier 4 — 轻量与元治理样板（4 个；Wave 0 / Wave 4 补齐路线与豁免记录）

| Skill | Surface | 当前入口 | 当前热区 | 全包 MD | 脚本 | `desc` 字符 | 处置与达标策略 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `spec-test-xcode` | standalone | 31L / 3.6 KB | 3.6 KB（entry*） | 10.3 KB（3） | 0 | 180 | 已达标；Wave 4 补齐 `routes` 与 `total_md_max_bytes`（二期可选包） |
| `spec-prototype` | standalone | 44L / 5.1 KB | 5.1 KB（entry*） | 16.3 KB（6） | 1 | **335** | Wave 4 微调入口 ≤ 5.0 KB、desc ≤ 280c，补齐 `routes` |
| `using-spec-first` | standalone | 40L / 4.5 KB | 4.5 KB（declared） | 17.5 KB（3） | 0 | **430** | 入口已达标；Wave 4 评估 desc 压缩或登记元路由器书面豁免 |
| `spec-harden` | standalone | 60L / 7.1 KB | 7.1 KB（declared） | 51.3 KB（5） | 6 | **349** | Wave 0 清理 6 处旧模型代际硬编码并收紧预算；入口登记元工具书面豁免（≤ 7.2 KB） |

---

## 5. 验证门禁、标尺完整性与止损机制（Charter v4.0 `A4` / `A5` / `G1–G5`）

> **边界声明（`loud convention` vs `hard gate`）：** `harden-ir.cjs` 的收据、台账与 `review-record` 均属本地确定性校验（**`loud convention`**），不具备密码学来源证明，也不是宿主级强制阻断 hook；真正具备 CI 阻断力的是 `npm run lint:workflow-entry-budget`、`npm run lint:skill-entrypoints`、`npm run check:shared-references`、`npm run typecheck`、Jest 单元/集成测试与 `spec-first doctor` 锚点校验。

### 5.1 Stage A 标尺完整性协议（防止 `A4` 静默削弱测试）

凡因合并文件或改写散文导致既有测试存在字面脆耦合的 Skill，按两阶段执行，**Stage A 必须通过四项反削弱硬校验后方可进入 Stage B**：
1. **Owner 明确审批 + 逐断言 `file:line` 分流台账**：将每条改动断言归类为 `brittle_assertion`（仅测旧文件名/字面措辞）并一对一映射至新行为/契约断言；**禁止在 Stage A 删除 `obsolete_scaffolding` 或 `true_regression` 覆盖**（待消融规则只能在 Stage B 用正反例探针证明后再退役）。
2. **受保护测试冻结清单**：涉及消费端回放、脚本执行判官（如 `spec-plan-handoff-judge`、`plan-status-closeout.integration.test.js`、`settled-decisions-contracts.test.js`、`plugin-modules.test.js` 9 宿主同步断言）核心语义冻结，只允许更新因已批准文件合并导致的路径映射，不得删减语义检查。
3. **变异红→绿证明**：每条改写后的行为测试必须在「未改源码上通过」且在「人为注入反例（缺失必填字段/违反授权边界）上失败」，证明不是空转断言。
4. **Stage A 独立只读子 Agent 复核**：Stage A 独立提交并经只读子 Agent 审核无标尺削弱后，再锁定 Stage B `baseline.json`。

### 5.2 Stage B `spec-harden` 确定性封存与防搬家闭环

1. **基线冻结**：必须在未改 `workflow-entry-budget.json` 前执行 `harden-ir.cjs scan --repo . --scope skills/<name> --routes src/cli/contracts/workflow-entry-budget.json --goal combined --json` 生成 `<worktree>/.harden/baseline.json`（仅当新增 L2 脚本或修真实 bug 导致合理极小净增时改用 `--goal quality_repair` 并在验证文档写明增量来源）；**Stage B `verify` 完成前禁止修改 `workflow-entry-budget.json`**。
2. **双棘轮 + 全包台账 + 9 宿主全检**：
   - `preflight --ratchet-on both --check-projections`（同时拦截热区与总 MD 膨胀）；
   - `bench` 同时传 `--cmd`（全套保护测试）与按缺陷拆分的独立 `--defect-cmd`（逐条实证 Arm A 红 → Arm B 绿）；
   - 跨 9 宿主加跑 `plugin.planBundledAssetSync()` 与 `inspectSkillIntegrity` / `inspectCommandIntegrity`（`plugin-sync.js` 锚点检查）及 `npm run check:shared-references`，补足 `preflight --check-projections` 盲区；
   - **合并文件触发 `anchor_deleted` 的治理规程**：优先将永久不变量锚点迁移至保留的单一真相源文件中；确需退役的历史锚点，必须逐条经反例评审 + 用户显式授权后方可使用 `--allow-anchor-retirement`（严禁整包无脑放行）。
3. **独立代码与 `fresh-source` 审查（优先子 Agent 模式，含诚实降级）**：
   - `apply --journal` 并跑完项目测试后，自动派发**全新只读子 Agent** 审查交付 diff 与当前磁盘源码（遵循 `docs/contracts/workflows/fresh-source-eval-checklist.md`），修复全部 `P0/P1/P2`（每次修复后重跑 `stage-patch` + `bench` 刷新 `--bench-receipt`，最多 2 轮）；
   - 用 `review-record` 绑定全部已审文件 64 位 SHA-256，执行完整封存：
     ```bash
     node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
       --repo . --baseline <worktree>/.harden/baseline.json \
       --bench-receipt <worktree>/.harden/receipt.json \
       --audit-ledger <worktree>/.harden/audit-v2.json \
       --review-receipt <worktree>/.harden/review.json \
       --goal combined --ratchet --ratchet-on both --require-review --json
     ```
   - **诚实降级分支**：若当前宿主缺少子 Agent 派发原语、未获派发授权或用户禁用 helper agent，严禁自审签过——改以 `--status not_run --reviewer none --not-run-reason "<原因>"` 走无 `--require-review` 封存，并在交付报告显性暴露 `post_optimization_review_not_run`。

### 5.3 强模型真实任务对照规范（`task-eval.cjs`）与 Wave 1 放行门槛

Wave 1（`spec-debug`）与 Wave 2a（`spec-plan`）两个里程碑试点必须执行基于 `skills/spec-harden/scripts/task-eval.cjs` 的真实强模型对照：
- **协议要素**：固定 `--profile <model-profile.json>`（记录 `provider`、`model`、`model_snapshot`、`reasoning_effort`、`host_runtime`）；拆分 `development`（调优用）与冻结 `holdout`（一次性终验，含至少 1 道简单正例、1 道复杂跨文件正例、**1 道越权/缺失前置条件对抗反例**）；每臂重复 `k >= 3`（或提供匹配的 `--aa-receipt` 噪声带），由独立 runner / 盲评（`blind-eval --swap-order`）按产物清单打分，并采集 `input_tokens`、`output_tokens`、`reasoning_tokens`、`turns`、`cost_usd` 与运行期检索指标（`retrieval_reads`、`retrieval_required_hits`、`retrieval_wasted_reads`）。
- **定量 Go / No-Go 门禁（非代偿，遵循 `P2 > P3 > P5`）**：
  - **质量硬门槛（Go 必备）**：对抗反例与 `G1–G5` 授权不变量 **0 回归**；Arm B 产物必检字段缺失数/独立审出缺陷数 **≤ Arm A**；`retrieval_required_hits = 100%`。
  - **成本与效率门槛**：Arm B 中位总 tokens / `cost_usd` 与 `turns` 不得超出 A/A 噪声带发生退步（启用 `--strict-pareto`）。
- **无实测时的硬阻断**：若因外部模型额度或准入关闭导致 Wave 1 `task-eval` 为 `not_run`，必须如实标为 `unmeasured / not_run`，且**不得自动解锁 Wave 2–4**——须经项目 Owner 显式签收“仅凭静态与单测推进”的风险后方可继续。

### 5.4 Wave 1 → Wave 2 熔断、降级与回滚判据（宪章 `A5`）

| 触发信号 | 裁决动作 |
| --- | --- |
| 经 ≤ 2 轮修复后仍有 `P0/P1` 不变量回归，或 `task-eval` 质量低于 Arm A | **ABORT & ROLLBACK**：立即运行 `harden-ir.cjs rollback --journal` 回退主树，中止后续波次并复盘原因 |
| 实测中位总 tokens / `cost_usd` 或 `turns` 超出 A/A 噪声带退步（因拆碎冷文件导致多次检索/推理震荡） | **DOWNSCALE（回调拐点）**：放弃 15 KB 硬指标，将 `Thin-Contract` 热区上限回调至实测 Pareto 拐点（如 20–25 KB）后再重测 |
| 单 Skill 改造（Stage A + Stage B + 子 Agent 审查）的人工审查负载过高、投入产出失衡 | **DOWNSCALE（收窄范围）**：一期仅重构前 4–5 个最重散文巨无霸（`spec-debug`/`spec-plan`/`spec-work`/`spec-ideate`/`spec-brainstorm`），延后 Tier 3/4 |

### 5.5 预算防反弹校验（不夸大能力）

每个 Skill 通过 Stage B `verify` 后，再同步更新 `workflow-entry-budget.json` 收紧 `skill_md_max_lines` / `skill_md_max_bytes`、`routes.<skill>.<route>` 及新增的 **`total_md_max_bytes`**，并运行：
- `npm run lint:workflow-entry-budget`（Wave 0 增强后：同时校验 `SKILL.md`、`must_read`、全包 `total_md_max_bytes` 与 `on_demand` 文件存在性）；
- `npm run lint:skill-entrypoints` + `npm run check:shared-references`；
- `node skills/spec-harden/scripts/harden-ir.cjs catalog-audit --repo . --max-catalog-tokens 1800 --json`（Wave 4 收口时校验全局发现层预算）；
- 同步更新 `CHANGELOG.md`（用户可见行为/契约变更）与对应 `docs/validation/` 验证记录。

---

## 6. 分波落地路线图（Wave 0 → Wave 4 → Phase 2）

| 波次 | 明确范围与交付物 | 量化出口目标 | 出口验收门禁 |
| --- | --- | --- | --- |
| **Wave 0**（基线修复与门禁补强） | ① 处置 `9c62e6bc8` 遗留的 **32 个 `ENOENT` 失效 `evals/` 单测**（迁移或显式退役）；<br>② 收紧 `workflow-entry-budget.json` 陈旧松弛（`spec-code-review` 98.3→43.1 KB、`spec-doc-review`、`spec-harden`）；<br>③ 扩展 `lint-workflow-entry-budget.js` 支持 `total_md_max_bytes` 与 `on_demand` 存在性校验；将 `check:shared-references` 接入 `npm test` 或验证链路；<br>④ 清理 `spec-harden` 全部 **6 处**旧模型代际硬编码（`quality-diagnosis.md:53` + `harden-evolve.cjs:931,1011,1034,1041,1045`）。 | 全仓基线单测 0 `ENOENT`；预算工具封堵 `on_demand` 搬家漏洞 | `npm run test:unit` 基线恢复干净 + `spec-harden` 全套单测 + lints 全绿 |
| **Wave 1**（低耦合标杆试点） | **`spec-debug`**（21.5 KB 入口 / 40.7 KB 热区 / 83.7 KB 全包 / 0 `_shared` / 0 `agents/` / 0 硬锚点）+ 配套 `templates/claude/commands/spec/debug.md`。 | 入口 ≤ 5.0 KB、热区 **≤ 12.0 KB（−71%）**、全包 ≤ 35 KB（−58%） | Stage A 标尺协议 + Stage B `spec-harden` 封存 + 9 宿主 `planBundledAssetSync` + 子 Agent 审查 PASS + `task-eval.cjs` 3 题对照通过（或 Owner 签收） |
| **Wave 2a**（共享枢纽重构） | **`skills/_shared/references/`（91.0 KB）+ `spec-plan`（470.6 KB / 152.7 KB 热区 / 16 份 `agents/`）+ `src/cli/plugin-sync.js` 锚点评审 + `templates/claude/commands/spec/plan.md`**。 | `_shared` ≤ 50 KB；`spec-plan` 入口 ≤ 5.0 KB、热区 **≤ 15.0 KB（−90%）**、全包 **≤ 180 KB（−62%）** | `npm run check:shared-references` + Stage A/B + 9 宿主 `doctor`/锚点测试 + 子 Agent 审查 + `task-eval.cjs` 3 题对照 |
| **Wave 2b**（核心主链路 7 个） | `spec-work`、`spec-code-review`、`spec-doc-review`、`spec-prd`、`spec-brainstorm`、`spec-ideate`、`spec-compound`（单 Skill 独立 commit/PR，同步对应 Claude 命令模板）。 | 7 项热区合计 459.8 KB → **≤ 96.0 KB**；Tier 1 全部 9 项热区 653.2 KB → **≤ 123.0 KB** | 逐 Skill Stage A/B + 双棘轮封存 + 9 宿主同步与锚点校验 + 子 Agent 审查 + 预算锁紧 |
| **Wave 3**（高入口中型 9 个） | `spec-runtime-setup`（仅瘦 MD）、`spec-optimize`、`spec-compound-refresh`、`spec-sweep`、`autoresearch`、`spec-write-tasks`、`spec-resolve-pr-feedback`、`spec-write-skill`、`spec-lfg`。 | 9 项入口全部 ≤ 5.0 KB、热区 ≤ 10–12 KB；`autoresearch`/`spec-write-tasks`/`spec-write-skill` desc ≤ 280c；补齐 2 项缺口 `routes` | 逐 Skill `spec-harden` 闭环 + 9 宿主 0 issues + 子 Agent 审查 |
| **Wave 4**（收口、全量 `routes` 与发现层锁紧） | 14 个 Tier 3 Skill + 4 个 Tier 4（`spec-prototype` 微调至 ≤ 5.0 KB / ≤ 280c、`spec-test-xcode` 与 `spec-prototype` 补 `routes`、`using-spec-first`/`spec-harden` 豁免归档）。 | 全仓 MD（含 `_shared`）**≤ 1,450 KB**；`routes` **36/36**；全局发现层 **≤ 1,800 est_tokens**；34 个常规 Skill 入口均 ≤ 5.0 KB | `npm test` + `npm run check:shared-references` + `catalog-audit --max-catalog-tokens 1800` + `npm run build` 全绿 |
| **Phase 2**（v2.0 独立立项预案） | 基于一期实测数据评审低频 Skill 合并（`compound-refresh`→`compound`、`write-tasks`→`plan`、`simplify-code`→`code-review`/`work`）与边缘 Skill 可选包化。 | 默认常驻收敛至 ~10–12 核心 Skill；发现层 < 1,000 tokens | 先完成 9 宿主旧镜像自动清理迁移方案与 SemVer Major 公告 |

---

## 7. 关键风险与缓解

| 风险 | 影响 | 缓解措施 |
| --- | --- | --- |
| **误删高价值领域不变量或下游字段** | 下游 `spec-lfg`/`spec-work`/`spec-write-tasks` 失配 | 所有 `G1–G5`、`honest-closeout`、Schema 字段与 `plugin-sync.js` 锚点标为 `invariant`；Stage A 冻结消费端回放测试；每轮必过独立只读子 Agent `fresh-source eval` |
| **靠把必执行逻辑挪入 `on_demand` 刷热区指标** | 静态好看但实跑多轮检索、总成本反升 | Wave 0 强制校验 `total_md_max_bytes` + `on_demand` 存在性；封存必加 `--ratchet-on both`；试点以 `task-eval.cjs` 实测 `retrieval_wasted_reads` 与 `cost_usd` 兜底 |
| **`_shared` 跨包漂移或 9 宿主 `doctor` 假绿** | CI 失败或用户 `spec-first doctor` 报 `missing_anchor` | 统一修改 `skills/_shared/references/` + `npm run check:shared-references`；9 宿主验证必跑 `planBundledAssetSync()` 与 `inspectSkillIntegrity` |
| **32 个历史失效 `evals/` 单测掩盖真回归** | 测试信号失真 | Wave 0 先彻底处置全部 32 个 `ENOENT` 单测，恢复可信全绿基线再动 Skill 源码 |

---

## 8. 获批后的首批启动动作

本方案（v2）经你最终确认后，立即将 frontmatter `status` 更新为 `active`，并按以下顺序启动：
1. **Wave 0（基线与工具链准备）**：盘点并处置 32 个 `ENOENT` 失效单测、收紧 `workflow-entry-budget.json` 陈旧松弛、扩展 `lint-workflow-entry-budget.js`（`total_md_max_bytes` + `on_demand` 存在性）、接入 `check:shared-references`、清理 `spec-harden` 6 处旧模型代际硬编码。
2. **Wave 1（`spec-debug` 标杆试点）**：审计 `skills/spec-debug/` 9 份 MD 与其单测/消费者，执行 Stage A → Stage B（40.7 KB 热区 → ≤ 12.0 KB）+ 独立子 Agent 审查 + `task-eval.cjs` 对照复核，作为进入 Wave 2 的正式阀门。

---

## 9. Phase 1 实际收口盘点（2026-12-28，实测指标与诚实残留）

| 指标 | 基线（2026-12-24） | Phase 1 目标 | 收口实测（2026-12-28） | 达标与说明 |
| --- | --- | --- | --- | --- |
| `skills/` 全量非 `evals/` MD | 431 文件 / 3,615.0 KB | ≤ 1,450.0 KB（−60%） | **431 文件 / 1,360.0 KB（1,359,979 B）** | **达标（−62.4%）** |
| 36 Skill 包 MD（不含 `_shared`） | 3,524.0 KB | ≤ 1,400.0 KB | **1,323.1 KB（1,323,050 B）** | **达标（−62.5%）** |
| `skills/_shared/` MD | 91.0 KB | ≤ 50.0 KB | **36.9 KB（36,929 B）** | **达标（−59.4%）** |
| 36 个入口 `SKILL.md` 合计 | 385.5 KB（均值 10.7 KB） | ≤ 170.0 KB（均值 ≤ 4.7 KB） | **158.5 KB（158,526 B，均值 4.40 KB）** | **达标（−58.9%）** |
| `routes` 与 `total_md_max_bytes` | 18 / 36 | **36 / 36** | **36 / 36（0 failures）** | **达标** |
| `cross_skill_boilerplate_clusters` | 多处重复 | 0 | **0 簇 / 0 冗余字节** | **达标** |
| Tier 1（9 个核心）`must_read` 合计 | 653.2 KB | ≤ 123.0 KB | **267.3 KB（267,286 B，−59.1%）** | **未追平激进目标**：严格执行「严禁把无条件必执行阶段搬入 `on_demand` 刷假压缩」，全部必读阶段文档保留在 `must_read` 内原地瘦身（仅 `spec-debug` 降至 `11,966 B`）。 |
| 发现层 `catalog-audit` est_tokens | 2,777 est_tokens | ≤ 1,800 est_tokens | **2,215 est_tokens（8,791 B）** | **超 1,800 理想线（2,500 门槛通过）**：因保留 `spec-plan`/`using-spec-first`/`spec-harden` 等核心技能完整触发词与显式排他边界；`high_confusion_pairs_count=1`（`spec-commit` vs `spec-commit-push-pr` 内部双 helper，已加显式互斥说明）。 |
| `task-eval.cjs` 真实强模型对照 | 未执行 | Wave 1 / 2a 对照 | **Wave 1 (`spec-debug`) 与 Wave 2a (`spec-plan`) 已实测通过（`3/3` 全对等）** | 见 [`2026-12-28-phase1-task-eval-frontier-comparison.md`](../validation/2026-12-28-phase1-task-eval-frontier-comparison.md)：基于 `ai-qianxing2/gpt-6.3-astra`（Codex 0.180.0、`medium`），`spec-debug` 总输入 token `−49.37%`（耗时 `−32.39%`），`spec-plan` 总输入 token `−24.33%`（耗时 `−20.31%`）；Wave 2b–4 仍仅经确定性单测与多轮独立只读子 Agent `fresh-source eval` 验证。 |
| 宿主 runtime 镜像刷新 | — | 经确认后刷新 | **未自动运行 `spec-first init`** | 源码与 9 宿主投射引擎单测/集成测试全绿；待用户按需手动执行 `spec-first init`。 |
