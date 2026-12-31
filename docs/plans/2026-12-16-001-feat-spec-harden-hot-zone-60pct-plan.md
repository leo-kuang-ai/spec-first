# spec-harden 存量 Skill 首轮必读热区再降 60% 方案

- 日期：2026-12-16
- 入口：`spec-harden`（`mode:apply`，本地授权编辑，不含 commit / push）
- 基线提交：`d8f980274`
- 状态：规划完成，**审查后待裁决 §2.2.1 的 `must_read` 判据**（未裁决前不得执行 A1）

## 1. 目标与口径

**目标**：把 17 条已登记 route 的首轮必读热区相对当前合同口径降低 60%。

**口径定义**（必须先固定，否则数字无意义）：

| 口径 | 定义 | 当前值 |
| --- | --- | --- |
| **合同口径（本方案主口径）** | 17 条 route 的 `must_read` 实测字节合计 | **789,341 B / 197,759 est_tokens** |
| 60% 目标绝对值 | 上者 × 0.4 | **≤ 315,736 B / ≤ 79,104 est_tokens** |
| 工具全量口径（参考） | `scan --scope skills` 的 `active_hot_bytes`，含 19 个无 route 的 skill 按 `link_graph` 计 | 1,349,656 B / 338,115 est_tokens |

口径差异说明：上一轮 14 包口径 735,194 B 不含 `spec-code-review`、`spec-write-tasks`、`spec-lfg`、`spec-resolve-pr-feedback`、`spec-harden` 五条 route；本方案统一用 17 条 route 全量口径。19 个无 route 的 skill 不在本方案范围内，单列不改。

**19 个无 route skill 的体量（按 `tier_basis=link_graph` 实测，取代早期不可复现的「617,322 B」）**：热区（tier1+tier2）88 文件 / 560,315 B / 140,356 est_tokens；其全部文件 126 个 / 786,873 B；仅 `references/**` 92 个 / 529,890 B；tier1+t2+t3 96 个 / 583,353 B；`entry_linked` 73 个 / 395,707 B。**报告引用该范围体量时必须写明用的是哪一种口径**，不要给单一数字。

**工具全量口径的预期（必须一并披露）**：Layer A 落地后，`scan --scope skills` 的 `active_hot_bytes` 预计从 1,349,656 B 降到 **917,592 B（-32.0%）**，`active_hot_est_tokens` 从 338,115 降到 229,841。原因是 19 个无 route 的 skill 按 `link_graph` 计的热区（88 文件 / 560,315 B / 140,356 est_tokens）不在本方案范围内。**本方案的 60% 目标只在合同口径上成立，工具全量口径达不到 60%，报告不得混用两个口径。**

token/byte ≈ 0.2505，两种单位口径一致。

## 2. 调研结论（决定方案形状的事实）

### 2.1 合同没有运行时消费者

读取 `must_read` / `on_demand` 的代码只有三类：`scripts/lint-workflow-entry-budget.js`、`skills/spec-harden/scripts/harden-ir.cjs`、`tests/unit/*-route-slim.test.js` 与 `*-entry-routing.test.js`。**`src/cli/` 下没有任何运行时读它来决定模型实际读什么。**

**lint 不随包分发**：`package.json` 的 `files` 段包含 `scripts/lint-skill-entrypoints.js` 等，但**不含 `scripts/lint-workflow-entry-budget.js`**；`src/` 随包发布，故合同本身会发布。推论：A2 扩展后的检查只在仓库内生效，安装用户拿不到。是否把 `on_demand` 存在性校验挪进 `src/cli/`（随包发布）或把 lint 脚本加入 `files`，是**独立于本方案热区目标的 scope 决策**，需显式拍板，不在本方案内默认执行。

推论：模型的实际读取行为由 SKILL.md 的触发语句决定，不由合同决定。因此：

- 把「入口触发点已在流程中后段」的引用从 `must_read` 移回 `on_demand`，是**如实记账**——模型本来就在该阶段才读，不是数字游戏。
- 反过来，只改合同而不改入口触发语义，对 `first` 类文件就是纯记账，本方案**不做**。

### 2.2 触发语义重分层（LLM 判断，依据入口原文）

按 `trigger-order.cjs` 抽出的入口触发语句逐条判定，三桶：

- `first`：模型在第一个外部动作（提问 / 写盘 / dispatch / 工具调用）之前**无条件**必读。
- `cond`：条件分支，模式 / 输出格式 / 输入形态命中时才读。
- `later`：触发点明确在流程中后段。

| 桶 | 字节 | 典型触发原文 |
| --- | --- | --- |
| SKILL.md 合计 | 214,413 | — |
| `first` | 142,864 | `STOP. Before Phase 0 source intake`、`Read … in full now`、`before any action`、`Read … now … before gathering evidence` |
| `cond` | 44,022 | `only when OUTPUT_FORMAT=md`、`before bare-prompt discovery`、`investigate.md:35 before forming hypotheses` |
| `later` | 388,042 | `At Stage 1 read`、`before Phase 1`、`after generation/merge`、`Trigger Map: before any implementation write` |

**首轮热区 = SKILL.md + `first` = 357,277 B，相对合同口径 -54.7%。**

#### 2.2.1 判据未被一致执行（审查发现，必须先裁决）

上表的 `later` 桶是按**「SKILL.md 触发语句的阶段字面位置」**划的。但方案自己的 `first` 定义是「模型在第一个外部动作（提问 / 写盘 / dispatch / 工具调用）之前无条件必读」。逐条核对 35 个迁移文件的入口触发原文后，**21 个（253,882 B）的触发语句排在首个副作用动作（写盘 / 改文件 / dispatch / 提交）之前**，与 `first` 的字面定义相符，却被划入 `later`/`cond`。典型：

- `spec-work/execution-strategy.md`：`Before first write/test/review-fix, task tracking, worker dispatch, commit, or landing`
- `spec-work/implementation-loop.md`：`Before any implementation write, including trivial work`
- `spec-work/feedback-and-tests.md`：`Before behavior mutation, test design, or verification coverage claim`
- `spec-debug/fix.md`：`before writing Phase 2's recommendation or editing any file`
- `spec-doc-review/dispatch.md`：`before dispatch or inline review. It owns authorization`
- `spec-plan/final-review.md`：`before the pre-write review or plan write`
- `spec-compound/promotion.md`：步骤 5 发布前硬闸
- `spec-code-review/scope.md`：Stage 1 首个实质动作

同一批数据在三种判据下的结果（均为实测，非估算）：

| 判据 | A1 后 `must_read` 合计 | 降幅 | 距 315,736 B 缺口 | 缺口须从 SKILL.md（214,413 B）压出 |
| --- | --- | --- | --- | --- |
| **A. 触发语句阶段字面位置**（方案现行） | 357,277 B | **-54.7%** | 41,541 B | 19.4% |
| **B. 只保留带显式「未读即阻断」硬闸的文件**（10 个 / 119,092 B） | 476,369 B | **-39.6%** | 160,633 B | 74.9% |
| **C. 首个副作用动作之前必须已读**（严格，21 个 KEEP） | 629,054 B | **-20.3%** | 313,318 B | 146.1%（不可能） |

判据 B 的 10 个文件：见 `gate-facts.cjs` 输出；判据 C 的 21 个 KEEP 明细：见 `reclass2.cjs` 的 `VERDICT` 常量（每条附 SKILL.md 行号理由）。两者都是 gitignore 目录下的只读分析脚本，不入库。

**这不是措辞问题，是口径问题。** 判据 A 自洽（按阶段分桶），判据 C 同样有据（按 `must_read` 的字面含义「开始干活前必须读完」）。`must_read` 若被理解为「首轮必读热区」，判据 C 更保守也更贴合字面。**必须由维护者显式裁决采用哪一条，方案才能继续**；在此之前 §3 的迁移清单与 §10 的验收数字都只是判据 A 下的值。

### 2.3 封存绑定合同，无豁免开关

`harden-ir.cjs` 在 verify / preflight 阶段把路由合同与基线绑定：基线记录了 `routes_source` 而当前合同哈希不同，直接 `reject(2, ['routes_contract_changed'])`；`--allow-modified-ruler` 只管标尺，不管合同。

推论：**路由分层带来的降温不能计入同一基线下的候选 delta。** 必须「先改合同 → 重扫基线 → 再做候选」，且合同层与候选层的达成必须分开陈述。

### 2.4 新链接计热规则

声明为 `on_demand` 的文件若相对基线被入口**新引用**，仍按热计入并告警 `declared_on_demand_newly_entry_linked`。

推论：本方案**不新增任何入口链接**。所有降级文件的触发语句在基线入口中已存在，因此不触发该规则。跨 skill 抽取共享引用会新增入口链接 → 反而计热 → **不做**。

### 2.5 热区内部去重上限约 1%，且 A1 之内无法兑现

`hot-dup.cjs`：17 条 route 的 68 个热区文件内，跨文件重复段落 14 块，可省 7,591 B（占 789,341 B 的 0.96%）。

审查复核（重跑 `hot-dup.cjs`）推翻了原方案对重复位置的描述：

- 最大块 1,780 B × 6 横跨 6 个 SKILL.md，全部保留在 `must_read`；
- `spec-compound/references/modes.md`（`first`，保留）也在块内；
- 14 块中 10 块是 `spec-brainstorm/references/settled-decisions.md` ↔ `spec-plan/references/settled-decisions.md`，两份都是 `first`/保留；
- 1 块 606 B 跨 `spec-plan/intake.md`（`first`）+ `research.md` + `structure.md`；
- 原方案点名的 `html-rendering.md` ×4、`concepts-vocabulary.md` ×3 **不在 14 块清单里**（它们在 `on_demand`，本就不计热）。

推论：去重不是 60% 的杠杆；且 7,591 B 中绝大部分位于保留区，**Layer A 之内拿不到去重收益**，只有 Layer B 改 SKILL.md 正文时才可能兑现。

### 2.6 迁移会缩小 lint 检查面（治理回退）

`scripts/lint-workflow-entry-budget.js:82-84` 的「必读文件提到的引用必须归类」只对 `must_read` 文件跑 `mentionsIn`。**注意 lint 对 `SKILL.md` 本身也跑 `mentionsIn`**（`checkRoute` 的 `for (const relative of route.must_read)` 包含 `SKILL.md`），因此检查面必须分两个口径看，否则会高估迁移造成的治理回退：

| 口径 | 迁移前 | 迁移后 | 保留率 |
| --- | --- | --- | --- |
| 不含 `SKILL.md`（只看引用文件） | 155 | 38 | 24.5% |
| **含 `SKILL.md`（lint 实际行为）** | **295** | **178** | **60.3%** |

两种口径下迁移掉落的提及都是 **117 条**（35 个被移文件中有 30 个带提及，5 个为 0）。SKILL.md 一侧贡献 140 条提及，迁移后原样保留。

脱离检查的大户：`spec-doc-review/synthesis-and-presentation.md` 12 条、`spec-plan/final-review.md` 11 条、`spec-code-review/scope.md` 7 条、`spec-plan/research.md` 7 条、`spec-code-review/finish-review.md` 7 条。

**结论：只迁移不补检查面，净效果是治理变弱**（按 lint 实际口径丢失 40% 的提及检查）。必须把提及检查扩展到 `on_demand` 文件，与迁移捆绑提交。

扩展后（含 `SKILL.md`、覆盖 `must_read ∪ on_demand`）被检查提及为 **459 条**，当前会新增 **28 条未归类提及**。按「本 skill 目录内是否存在该文件」拆开：

- **24 条本 skill 内真实存在 → 真违规**，须由 A3 逐条判定并补进 `on_demand`（如 `spec-compound/references/enhancement.md` 提到 6 个未归类的 `references/agents/*.md`；`spec-sweep/references/run.md` 提到 `model-tiers.md`、`subagent-template.md`、`plan-template.md`；`spec-lfg/references/shipping-tail.md` 提到 `next-work-handoff.md`、`tracker-defer.md`）。
- **4 条本 skill 内不存在 → 跨 skill 引用，可由存在性过滤排除**：`spec-lfg/pr-watch-loop.md → references/full-mode.md`、`spec-lfg/shipping-tail.md → references/commit-and-push.md`、`spec-lfg/work-return.md → references/return-to-caller.md`、`spec-resolve-pr-feedback/full-mode.md → references/commit-and-push.md`。

**lint 不能一律报错**，否则会堵死合法的跨 skill 引用；需要 lint 能区分「本 skill 目录内存在的引用文件」与「仓内其他 skill 的文件 / 不存在的示例路径」。

### 2.7 距 60% 的缺口

判据 A 下，合同层降级后首轮热区 357,277 B，距目标 315,736 B 差 **41,541 B**，只能来自 17 个 SKILL.md 正文（214,413 B）的真实压缩，即入口正文需再压 **19.4%**。判据 B 为 74.9%，判据 C 为 146.1%（不可能）——见 §2.2.1。

## 3. 方案：两层分开陈述

### Layer A — 合同层（如实记账）+ lint 检查面补偿

把 `later` + `cond` 桶的引用从 `must_read` 移入 `on_demand`，同步收紧各 route 的 `max_bytes` / `max_lines`。**不改任何 SKILL.md 触发语句。**

**A1 迁移**：按下表逐 route 迁移 `must_read` → `on_demand` 并收紧预算。

**A2 lint 检查面补偿（与 A1 捆绑，不可拆开）**：把 `scripts/lint-workflow-entry-budget.js` 的提及归类检查从「仅 `must_read`」扩展到「`must_read ∪ on_demand`」，并新增 `on_demand` 文件存在性校验。扩展需能区分：

- 本 skill 目录内真实存在的引用文件 → 必须在 `must_read ∪ on_demand` 中归类；
- 仓内其他 skill 的文件、示例路径、模板占位 → 不作为违规。

**A3 28 条按需层漂移归类**：逐条 LLM 判定，真引用补进对应 route 的 `on_demand`，其余记录为「已判定非本 route 引用」并附理由。

净效果：账更准 + 提及检查面从 295 条扩到 459 条（迁移前 295 条仅覆盖 `must_read`，迁移后覆盖 `must_read ∪ on_demand` 全集），比迁移前更严。A3 判定后，这 459 条里本 skill 内存在的引用必须全部归类，4 条跨 skill 引用由存在性过滤排除。

| route | 现 `must_read` 字节 | 迁移后 | 新 `max_bytes` |
| --- | --- | --- | --- |
| spec-plan/default-plan | 179,302 | 65,418 | 65,418 |
| spec-work/default-implement | 124,993 | 22,927 | 22,927 |
| spec-ideate/default-ideate | 78,938 | 32,458 | 32,458 |
| spec-brainstorm/default-brainstorm | 65,775 | 34,295 | 34,295 |
| spec-doc-review/default-report-only | 64,527 | 20,044 | 20,044 |
| spec-compound/default-capture | 61,904 | 12,716 | 12,716 |
| spec-code-review/local-report-only | 50,619 | 16,537 | 16,537 |
| spec-debug/local-diagnose-and-repair | 40,676 | 30,275 | 30,275 |
| 9 条 SKILL.md-only route | 122,607 | 122,607 | 不变 |
| **合计** | **789,341** | **357,277（-54.7%）** | |

> **本表是判据 A（§2.2.1）下的值。** 若裁决改用判据 B 或 C，迁移清单与本表必须按 `reclass2.cjs` / `gate-facts.cjs` 的 `VERDICT` 重算，Layer B 的缺口随之变为 160,633 B 或 313,318 B。

逐 route 迁移清单：

- **spec-plan**：移出 `research.md`、`structure.md`、`plan-sections.md`、`final-review.md`、`plan-handoff.md`、`markdown-rendering.md`。
- **spec-work**：移出 `work-intake.md`、`workspace-setup.md`、`execution-strategy.md`、`implementation-loop.md`、`feedback-and-tests.md`、`shipping-workflow.md`、`return-to-caller.md`。
- **spec-ideate**：移出 `grounding.md`、`divergent-ideation.md`、`post-ideation-workflow.md`。
- **spec-brainstorm**：移出 `dialogue.md`、`approaches.md`、`handoff.md`。
- **spec-doc-review**：移出 `persona-selection.md`、`dispatch.md`、`rendering-floor.md`、`synthesis-and-presentation.md`。
- **spec-compound**：移出 `research.md`、`assembly.md`、`promotion.md`、`report.md`、`yaml-schema.md`。
- **spec-code-review**：移出 `scope.md`、`intent-and-plan.md`、`finish-review.md`、`action-class-rubric.md`、`review-output-template.md`。
- **spec-debug**：移出 `fix.md`、`anti-patterns.md`。

**保留在 `must_read` 的 `first` 集（142,864 B，不可降级）**：

- spec-plan：`planning-evidence-boundaries.md` 9,894、`settled-decisions.md` 5,141、`output-mode.md` 7,523、`intake.md` 24,432
- spec-work：`input-triage.md` 8,502
- spec-ideate：`output-mode.md` 6,215、`scope-gates.md` 16,572
- spec-brainstorm：`interaction-rules.md` 5,276、`settled-decisions.md` 5,141、`output-mode.md` 4,384、`phase-0.md` 11,096
- spec-doc-review：`modes.md` 4,294、`document-intake.md` 10,407
- spec-compound：`modes.md` 5,829
- spec-code-review：`modes-and-output.md` 9,349
- spec-debug：`investigate.md` 8,809

### Layer B — 候选层（真实正文压缩）

在 Layer A 生效并重扫基线之后，对 17 个 SKILL.md 做正文压缩，目标合计 **≥ 41,541 B**。逐包用 `spec-harden` 标准闭环验证。

压缩对象限定为**决策中性的重复**与**入口对引用内容的复述**，不动：授权边界、硬出口、触发语句、first-pass 事实、证据要求、handoff 契约。

`--target 60 --enforce-target` 只对 Layer B 相对**新基线**的压缩率生效，不能用来表达「相对原始基线的总降幅」；总降幅在报告中人工合成并单列。

## 4. Goals / Non-Goals

**Goals**

1. 合同口径首轮热区相对 `d8f980274` 降低尽可能接近 60%，Layer A 与 Layer B 达成分别陈述。
2. 不改变任何路线的授权边界、硬出口、证据要求与 handoff 契约。
3. 补齐确定性缺口：lint 提及归类检查扩展到 `on_demand`、校验 `on_demand` 文件存在性；为 `spec-code-review` 补 route-slim 测试。
4. 收紧合同虚高项，使 `max_bytes` 等于实测值。
5. Layer A 的迁移与 lint 检查面补偿捆绑，净治理效果不得弱于迁移前。

**关于「质量提升」的诚实定位**：Layer A 不改变模型行为（合同无运行时消费者，触发语句不改），因此不带来模型输出质量的直接提升。它的价值是记账准确 + 检查面从 295 条扩到 459 条。真正的模型侧收益只可能来自 Layer B（入口正文压缩）。

**Non-Goals**

1. 不改 `harden-ir.cjs`——理由是**避免改动 verify 语义与封存纪律**（热区口径、合同绑定、receipt 复算都是本方案赖以验证的地基）。补充事实：`tests/unit/spec-harden-verification.test.js` 与 `spec-harden-trust-boundary.test.js` 用的是 `tests/fixtures/spec-harden/verification.cjs` 的合成 fixture，**不构成**「不改」的充分理由，只是行为契约的现状记录。
2. 不动 19 个无 route 的 skill。
3. 不做跨 skill 共享引用抽取（会触发新链接计热）。
4. 不删除任何引用文件；孤儿/死文件处置另案。
5. 不改 generated runtime mirror；source 变更后用 `spec-first init` 重新生成。
6. 不 commit / push（未获授权）。

## 5. Source / Runtime 边界

- Source-of-truth：`skills/**/SKILL.md`、`src/cli/contracts/workflow-entry-budget.json`、`scripts/lint-workflow-entry-budget.js`、`tests/unit/**`。
- Generated runtime：`.claude/`、`.codex/`、`.agents/skills/`、`.cursor/`、`.kiro/`、`.qoder/`、`.opencode/` —— **只读，不手改**。
- 收尾用 `spec-first init` 重新生成并确认零漂移。

## 6. Script-owned facts vs LLM-owned judgment

| 归属 | 内容 |
| --- | --- |
| **脚本（确定性事实）** | 字节 / 行数 / est_tokens 求和、合同哈希、文件存在性、lint 结果、harden `scan`/`preflight`/`bench`/`verify` 全部输出 |
| **LLM（语义判断）** | `first`/`cond`/`later` 三桶分层、某段入口正文是否决策中性、压缩后语义是否等价、盲审结论 |

`route-facts.cjs` / `reclass.cjs` 中的 `CLASS` 常量是 LLM 判断的固化，脚本只做求和；改分层必须改常量并重新核对入口原文。

## 7. 风险与反模式

| 风险 | 处置 |
| --- | --- |
| 把 `first` 文件降级导致模型跳过必需 owner | `first` 集 142,864 B 全部保留，不降级 |
| **迁移清单内含首个副作用动作前硬闸**（§2.2.1） | 35 个迁移文件里 21 个（253,882 B）的入口触发语句排在写盘 / dispatch / 提交之前，其中 10 个（119,092 B）带显式「未读即阻断」语句。判据未裁决前不得执行 A1；裁决为 A 时，A1 落地须逐个确认对应 SKILL.md 的 STOP / Before 语句**未被削弱**，并在报告中单列这 21 个文件的清单 |
| A3 把 `references/agents/*.md` 声明为 `on_demand` 后产生 `tier_changes` warnings | 预期内（见 §10 验收标准 2 的 tier 清单），不得误判为回归 |
| 触发链断裂（文件降级后无人指向） | 4 个 indirect 文件的二跳触发已逐条核实存在（`output-mode.md:27`、`assembly.md:34` / `research.md:79`、`finish-review.md:71`、`investigate.md:35`），降级不删触发句 |
| `declared_on_demand_newly_entry_linked` 计热 | 不新增入口链接；改完合同立即 `scan` 复核 `warnings` 为空 |
| `routes_contract_changed` 拒绝 | Layer A 先改合同 → 重扫基线 → 再做 Layer B 候选；不跨层混算 |
| lint「引用必须归类」规则 | 迁移只发生在 `must_read` ↔ `on_demand` 之间，并集不变故不报错；但按 lint 实际口径检查面缩到 60.3%（不含 SKILL.md 口径为 24.5%），必须由 A2 补偿 |
| A2 lint 扩展误伤跨 skill 引用 | 扩展必须区分「本 skill 目录内存在的引用」与「仓内其他 skill 文件 / 示例路径」；A3 逐条判定并留理由 |
| A2 扩展后 28 条现存漂移一次性爆红 | A3 先完成归类再启用检查，避免把已知漂移当新回归 |
| 入口正文压缩损伤语义 | 逐包 `bench --k 3` + 坏变体必须 `regressed` + 独立新鲜上下文盲审 |
| 数字游戏 | 合同层与候选层分开陈述；总降幅人工合成并注明基线 |

**反模式**：只改合同不改语义却宣称降温；跨层混算压缩率；把 advisory 的 `true_orphans` 当删除依据；用当前会话缓存的 typed-agent/skill 调用验证 prose 变更。

## 8. 确定性缺口与遗留项

1. **lint 不校验 `on_demand` 存在性**（当前 166 条全部存在），且提及归类检查只覆盖 `must_read`（见 §2.6）。由 A2 补齐并加红/绿测试。注意 `CONTRACT_PATH` 硬编码、`lint(contract, skillDirs)` 为纯函数可做内存预演。
2. **按需层 28 条未归类漂移**（见 §2.6）。由 A3 逐条判定归类。
3. **`spec-code-review` 无 route-slim 测试守护**，且合同虚高 47,699 B（`max_bytes` 98,318 vs 实测 50,619）。补测试并收紧。
4. **合同虚高项**（复核后共 4 处，其余 15 条 route 的 `max_lines` / `max_bytes` 精确等于实测）：
   - `spec-code-review/local-report-only` `max_lines` **741 vs 实测 471（虚高 270 行）**、`max_bytes` 98,318 vs 50,619（虚高 47,699 B）；
   - `spec-harden/default-entry` `max_bytes` 4,260 vs 4,148（虚高 112 B，行数无虚高）；
   - `skills.spec-code-review.skill_md_max_bytes` 9,209 vs 实际 7,188；
   - `skills.spec-harden.skill_md_max_bytes` 4,260 vs 实际 4,148。
5. **on_demand 一跳不可达 20 个**（复核后比原方案多 9 个）：spec-brainstorm 1 / spec-code-review 2 / spec-ideate 5 / spec-plan 3 / **spec-prd 9**。spec-prd 的 9 个全部以 `assets/` 开头（`assets/overlays/securities.md` + 8 个 `assets/templates/*.md`）。
   **A2 的提及归类扩展对它们无覆盖能力**：`mentionsIn` 的正则是 `/references\/[\w.\/-]*\.md/g`，`/references\/[\w.\/-]*\.md/.test('assets/templates/00-generic.md')` = `false`，`assets/**` 根本不在匹配范围内。只有 A2 新增的 `on_demand` 存在性校验能覆盖它们。本方案不新增链接（计热规则），列为遗留。
6. **36 个同 skill 内除自身外无任何 `.md` 以完整 `references/...` 路径提及的引用文件，合计 230,860 B**（复核后取代原方案不可复现的「12 个 / ≈74.5 KB」）：tier3 32 个 + tier4 4 个；按目录 personas 24 / agents 8 / sources 3 / 顶层 1（`spec-doc-review/references/cross-model-eval.md`，2,900 B，tier4）。全部不计热。另案处置，删除前须确认无运行时字符串拼接引用。
7. **隔离 stage 跑 `scan` 的两个坑**（已实测确认，非方案缺陷，但会影响复核结论）：① `--routes` 相对当前工作目录解析，不相对 `--repo`，传相对路径会静默读到仓库合同、结果与基线完全相同——必须传绝对路径并核对 `routes_source.sha256`；② 只拷 `skills/` + 合同的 stage 会让 `broken_links` 从 0 变成 1（`skills/_shared/README.md → scripts/sync-shared-references.js`）并改变 `external_entry_refs`（缺 `docs/`），这是 stage 不完整造成的，真实仓库重扫不出现。隔离验证时要先区分这两类噪声再下结论。

## 9. 测试改写清单

**A1 迁移后必须重写（否则直接失败）**：`spec-plan-route-slim.test.js` 与 `spec-work-route-slim.test.js` 各自硬编码了**完整的 `mustReadFiles` 数组**，其中包含全部待迁移文件（spec-plan 11 项含 6 个待迁移、spec-work 9 项含 7 个待迁移），并断言 `toBeLessThanOrEqual(179302)` / `(124993)`。迁移后数组与 ceiling 都要重写。

| 测试 | 现状 | 需要的改动 |
| --- | --- | --- |
| `spec-plan-route-slim.test.js` | 硬编码 `mustReadFiles` 11 项全量数组 + ceiling 179,302；另两个 test 读 `plan-handoff.md` / `plan-sections.md` / `research.md` 断言含 on_demand 引用 | 按新 `must_read` 重写数组 + ceiling 65,418；三个文件内容不变故引用断言仍成立 |
| `spec-work-route-slim.test.js` | 硬编码 `mustReadFiles` 9 项全量数组 + ceiling 124,993；读 `execution-strategy.md` / `feedback-and-tests.md` / `shipping-workflow.md` | 按新 `must_read` 重写数组 + ceiling 22,927 |
| `spec-ideate-route-slim.test.js` | SKILL.md ≤ 9,671；断言 `must_read` **不含** `ideation-sections.md` / `html-rendering.md` / `markdown-rendering.md` 且 `on_demand` **含**之；读 `post-ideation-workflow.md` / `scope-gates.md` / `grounding.md` | 成员断言方向在迁移后仍成立（被迁移文件本就不在断言名单内）；核对是否需补「`must_read` 不含 `grounding.md` 等」的反向断言 + ceiling 32,458 |
| `spec-brainstorm-route-slim.test.js` | SKILL.md ≤ 8,398；断言 `must_read` 不含 `plan-write.md` / `brainstorm-sections.md` / `markdown-rendering.md` / `html-rendering.md`；读 `plan-write.md` / `handoff.md` | 同上；核对 ceiling 34,295 |
| `spec-doc-review-route-slim.test.js` | SKILL.md ≤ 5,343；断言 `must_read` 不含 `review-output-template.md` 且 `on_demand` 含之；读 `synthesis-and-presentation.md` 断言含 `3.1b Admit by Consequence` 等 | 成员断言仍成立（`review-output-template.md` 不在迁移清单内）；核对 ceiling 20,044 |
| `spec-compound-route-slim.test.js` | `route.must_read.reduce(...)` 累加 ≤ 61,904（自动适配）；读 `modes.md` / `yaml-schema.md` / `promotion.md` | 随新 `must_read` 自动变化，核对 ceiling 12,716 |
| `spec-debug-entry-routing.test.js` | SKILL.md ≤ 21,466；SKILL.md 含 `triage-and-escalation-details.md` / `post-fix-closeout.md` / `pipeline-return.md` | 无需改（Layer B 若压 SKILL.md 则收紧） |
| `spec-prd-entry-routing.test.js` | SKILL.md ≤ 21,921；`prd-readiness-lens.md` ≤ 35,000 | 无需改 |
| `spec-code-review` | **无 route-slim 测试** | 新增 |
| `workflow-entry-budget.test.js` | 合成 fixture（`ROUTE = { must_read: ['SKILL.md','references/a.md'], on_demand: ['references/b.md'], max_lines: 6, max_bytes: 999 }`）测 `lint` 纯函数，含「合计超预算」用例 | A2 扩展后加用例：on_demand 存在性、提及归类覆盖 on_demand、跨 skill 引用不误报 |

Layer A 新增测试（`tests/unit/`）：

- A2 lint 扩展的红/绿测试：on_demand 文件缺失应报错；on_demand 文件提到本 skill 内未归类引用应报错；提到仓内其他 skill 文件或示例路径不报错。
- A3 归类结果的守护测试：28 条已判定项的归属不回归。

**精确等值断言（`toBe`，不是 `toBeLessThanOrEqual`）共 4 个文件 5 处**，任何预算收紧都必须逐一核对：

| 文件 | 行 | 断言 |
| --- | --- | --- |
| `spec-compound-refresh-route-slim.test.js` | 14 | route `max_bytes` `toBe(14920)` |
| `spec-runtime-setup-route-slim.test.js` | 13–14 | `skill_md_max_bytes` 与 route `max_bytes` 均 `toBe(20563)` |
| `spec-optimize-route-slim.test.js` | 14 | `toBe(15972)` |
| `spec-sweep-route-slim.test.js` | 14 | `toBe(14247)` |

这 4 条 route 都是 SKILL.md-only，Layer A 不动它们；但 Layer B 若压到这四个入口，断言值与 `skills.<name>.skill_md_max_bytes` 基线必须同步改。

**Layer A 收紧预算时必须重算全部 17 条 route 的 `max_lines` / `max_bytes` 与 36 个 `skill_md_max_bytes`**，不能只改迁移的 8 条——`spec-code-review` 的 `max_lines` 741 与 `spec-harden` 的 112 B 虚高在原方案里只提了字节没提行数。

## 10. 验收标准

1. `node scripts/lint-workflow-entry-budget.js` exit 0；`node scripts/lint-skill-entrypoints.js` exit 0。
2. Layer A 后 `scan --repo . --scope skills --routes <绝对路径> --json`：
   - **不得断言 `warnings` 为空。** A3 会把 23 个目标中的 10 个 `references/agents/*.md` 从 tier3 翻成 tier4（`harden-ir.cjs:649` 的 `declared === 'on_demand'` 优先于 L650 的 tier3 判定），`buildTierChanges` 会把它们推入 warnings（前 10 条 + 可能带 `tier_changes_truncated`）。这是**预期内**的。验收只要求：无 `declared_on_demand_newly_entry_linked`；warnings 中除 `tier_changes*` 外无其它条目。
   - 预期 tier3 → tier4 的 10 个文件（必须在 A3 前记录基线 tier 快照以便对照）：`spec-compound/references/agents/` 的 `best-practices-researcher.md`、`data-integrity-guardian.md`、`framework-docs-researcher.md`、`pattern-recognition-specialist.md`、`performance-oracle.md`、`security-sentinel.md`、`session-historian.md`；`spec-optimize/references/agents/` 的 `repo-research-analyst.md`、`learnings-researcher.md`；`spec-resolve-pr-feedback/references/agents/pr-comment-resolver.md`。
   - `files` 中 `tier_basis=declared_routes` 且 `runtime_tier` 为 tier1/tier2 的字节合计 = **357,277**（判据 A）；`summary.active_hot_bytes` = **917,592**（-32.0%）。scan 只给全局 `active_hot_bytes`，没有「17 条 route 合计」字段，合同口径必须按 `tier_basis` 求和，不得把 357,277 写成 `active_hot_bytes`。`--routes` 相对当前工作目录解析而非相对 `--repo`，在隔离 stage 中必须传绝对路径，否则会静默读到仓库合同。
3. A2 生效证据：lint 的提及检查覆盖 `must_read ∪ on_demand`（295 → 459 条）；A3 的 28 条逐条有判定与理由（24 条补归类 / 4 条跨 skill 记为不归类），无遗留未判定项。
4. Layer B 逐包：`preflight --json` `static_ok: true` 且 `hot_followed_*_delta ≤ 0`；`bench --k 3` 通过；坏变体 `regressed`；`verify --tier 0 --ratchet --json` exit 0。
5. 每包独立新鲜上下文盲审 PASS（file:line 证据）。
6. `npm run typecheck`、`npm run lint:workflow-entry-budget`、`npm run lint:skill-entrypoints`、`npm run test:unit`、`npm run test:smoke`、**`npm run test:integration`** 通过。注意 `scripts/run-test-suite.cjs` 的 `all` 链路里**没有 lint 步骤**，lint 必须显式跑；`npm run test:unit` 会跑全部 `tests/unit/*.test.js`，含 `docs/validation/**/rulers/tests/unit/*.test.js`（jest glob 命中后因相对路径 `../..` 解析失败报 module not found），复核单个测试时用 `--runTestsByPath` 指定精确路径。
7. `spec-first init` 后三宿主零漂移。
8. 报告如实给出：Layer A 达成（合同口径 -54.7%、工具全量口径 -32.0%）、Layer B 达成、总降幅、未达成项与原因、未测边界。

## 11. 落地顺序

Layer A 一次做完（合同 + lint 扩展 + 28 条归类 + 测试 + 重扫基线），因为它跨 route 且无行为变更。A1 与 A2/A3 必须同批落地，不得只做 A1。

A 批内部顺序：A3 先判定 28 条归类 → A1 迁移与预算收紧 → A2 扩展 lint 检查面并加红/绿测试 → 跑 lint / `workflow-entry-budget.test.js` / 各 `*-route-slim.test.js` → 重扫基线 `scan --json`。

**合同编辑会使现有 baseline 立即失效**（`routes_contract_changed`，无豁免开关；`--allow-modified-ruler` 只管标尺）。当前 baseline 的 `routes_source.sha256 = 1a1697cc44502775fe0f065bb635399b1cf59c182c52968c3b1fe647d3240739` 与磁盘合同一致，**此刻仍有效**。执行顺序必须是：① 先记录现有 baseline 的 `routes_source.sha256`；② 改合同；③ 重扫基线；④ 之后才构造 Layer B 候选。任何「先做 Layer B 候选、再改合同」的顺序都会让 receipt 无法 verify。

**CHANGELOG 义务**：本轮涉及 source（合同）、script（lint）、tests 变更，按仓库约定必须更新 `CHANGELOG.md`；pre-commit hook 也会检查暂存区是否含 CHANGELOG 记录。本轮尚未获得 commit 授权，CHANGELOG 条目随改动一起写入工作树即可。

Layer B 按入口字节从大到小逐包推进，每包独立闭环：

`spec-debug` 21,466 → `spec-prd` 21,921 → `spec-runtime-setup` 20,563 → `spec-plan` 18,428 → `spec-optimize` 15,972 → `spec-compound-refresh` 14,920 → `spec-work` 14,425 → `spec-sweep` 14,247 → `spec-write-tasks` 11,295 → `spec-resolve-pr-feedback` 10,083 → `spec-ideate` 9,671 → `spec-lfg` 9,458 → `spec-brainstorm` 8,398 → `spec-code-review` 7,188 → `spec-compound` 6,887 → `spec-doc-review` 5,343 → `spec-harden` 4,148。

每包闭环：候选写入 `RUN/cand` → `preflight` → `bench --k 3` → 坏变体 → 盲审 → 应用 → `verify --ratchet` → 收紧基线与测试 → 归档 `docs/validation/spec-harden/2026-12-16-<skill>/` → `CHANGELOG.md`。

## 12. 已知边界（如实声明）

1. **60% 的可达性取决于判据裁决与 Layer B**。判据 A 下 Layer A 锁定 -54.7%，剩余 5.3pp 需要入口正文再压 19.4%；判据 B 下 Layer A 只有 -39.6%（缺口需入口压 74.9%）；判据 C 下 Layer A 只有 -20.3%，60% 目标不可达。若某包无法在不损伤语义的前提下压到份额，允许有据 `no-change`，最终落在判据 A 的 54.7%–60% 之间，报告如实给出。
2. **未做真实宿主模型激活评测**。`bench` 用脚本探针验证结构与回归，不验证真实模型在新触发语义下的召回率。上一轮遗留的真实任务复验仍未执行。
3. **`true_orphans` 等工具输出为 advisory**，不作为删除依据。
