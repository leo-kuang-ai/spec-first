# Skill Prompt 设计与优化方法论

> **定位：** 本文是**方法论基线**，不是 runtime behavior contract，也**不是 runtime-injected
> skill**——它是 human/agent **按需查阅**的参考文档。因此它引用的 `<500 行 / reference
> 一层深 / 渐进披露` 等预算，对本文自身只是**自律参考**，不作硬约束（本文用分层重复换可查性，
> 是有意的取舍，见 §7 边际效用递减）。
>
> 它从两份实战技术方案（body 瘦身计划 001 与 Activation-L1 索引治理计划 002，见文末
> 术语锚点）及其多轮 `spec-doc-review` 审查中抽取通用思路，融合 Anthropic 官方 Agent
> Skills authoring best practices 与 16 思维模型透镜，覆盖**三件事**：
>
> - **第一部分（§0–§10）· 优化/精简：** 怎么改好一个既有 skill。
> - **第二部分（§11–§22）· 设计：** 怎么从零写好一个 skill。
> - **第三部分（§23–§26）· 决策模型透镜：** 用精选思维模型锐化设计与优化决策。
> - **§27 端到端样板：** 把上面的方法走一遍长什么样（照做参考）。
>
> 多 agent review 的 fan-out、context isolation、validator budget、aggregate token 与质量/成本
> Pareto，见专项 companion
> [`spec-first-skill-prompt压缩优化组合方法论.md`](./spec-first-skill-prompt压缩优化组合方法论.md)；
> 本文继续作为唯一 canonical，专项文档不重复定义通用 skill 设计合同。
>
> **阅读导引：** 新写 skill → 先读第二部分（§11 起）再回第一部分核对边界；精简既有 skill
> → 读第一部分；想看「照着做一遍」→ 直接跳 §27；需要更锋利的决策直觉 → 查第三部分。
>
> **适用范围（通用核心 vs spec-first 适配层）：** 通用核心可跨项目复用——两轴成本、四类正文模型、STOP trigger 四件套、收益分级、gate-vs-指标，以及第三部分决策模型透镜。但本文的 Playbook、reason_code、`spec-first init` / source-runtime 同源 / host-primitive 等**默认耦合 spec-first**，属**适配层**。跨项目套用时替换适配层、保留通用核心即可。
>
> 角色契约规定项目权威，质量治理合同规定 Skill 对交付方和接手方的义务。本文供设计者取舍方法，系统性审查使用独立的审查方法。[项目角色契约](./结构化项目角色契约.md) · [质量治理合同](../contracts/workflows/skill-agent-quality-governance.md) · [系统性项目审查方法](./系统性项目审查方法.md)

---

## 术语锚点（先读，避免会错意）

本文用到的专有词与本项目实战编号，先在此一次性定义；正文出现即指此处，不再重复解释。

| 术语 | 含义 |
|---|---|
| **两轴成本** | 发现 Skill 时加载的索引与执行时读取的正文、引用。各宿主的实际加载量分别测量。见 §1.1。 |
| **四类正文模型** | L1 交付与边界、L1 行为提醒、L2 条件资料、L3 冗余。见 §1.2。 |
| **behavioral anchor** | 针对已知误判的简短提醒，例如修复前先复现。能否从默认入口撤下，取决于去掉它后相同任务的表现。 |
| **Evidence Matrix** | Scenario × Skill × Evidence 轻量表，改文件前承载候选项与 `implementation_permission`（blocked/candidate/ready）。见 §3 Step 0。planning 表，非 schema。 |
| **eval adequacy L0–L4** | eval 充分性梯度：L0 无 / L1 结构 / L2 语义抽样 / L3 前后对照 / L4 生产证据；按最高可证明等级声明收益。见 §3 Step 5。 |
| **STOP trigger 四件套** | 下沉承重规则时说明触发时机、必读材料、读不到的退路，并留能检验触发的用例。普通参考资料按用途导航。见 §2 原则 2。 |
| **fresh-source eval** | 在全新上下文提供当前磁盘 source，观察给定输入下的行为。宿主能否自然命中入口、读取引用，以及用户拿到的结果，需各自取证。 |
| **deterministic floor / CLI handoff** | 确定性校验交给脚本，prompt 消费其 `--json` 输出（`deterministic_handoff` / `reason_code`），不用 prose 复述规则。见 §2 原则 3。 |
| **loader 探针** | 只读查明「某宿主是否 eager-inline `@./references`」的前置调查，决定哪些下沉真省 token。见 §8。 |
| **premise baseline** | 优化前用**已有** run evidence 建的一次性只读 before 快照，用于破解「无法自证价值」。见 §7。 |
| **计划 001 / 002** | 本方法论的实战来源：001 = body 瘦身 pilot（`docs/plans/2026-07-06-001-refactor-skill-prompt-slimming-plan.md`）；002 = 从 001 拆出的 Activation-L1 索引治理（`docs/plans/2026-07-06-002-refactor-skill-activation-index-governance-plan.md`）。文中引用它们只作**实例佐证**，不是读者必须先读的前置。 |
| **`spec-first init`** | 从 source 重新生成 host runtime mirror（`.claude/` `.codex/` `.agents/skills/` 等）的命令；runtime 只能这样刷新，不能手改。 |

---

## 0. 一句话结论

从一个实际失误出发，例如模型追问了项目已有答案，或只测了成功路径便宣告完成。先固定原始约定和能揭示该失误的验收，再比较现行指导、最小提示和按需参考的效果。保留改变选择或守住工程边界的部分，让模型自己决定怎样达成结果。§11–§16 用研发交接说明这种取舍。

---

## 1. 优化前必须建立的两个心智模型

### 1.1 两轴成本模型：Activation index vs Active body

同一个 skill 有两条**正交**的 token 成本轴，优化手法与收益归属完全不同，**不可混为一谈**：

| | Activation index（description 轴） | Active body（正文轴） |
|---|---|---|
| 载体 | 宿主实际呈现的名称、描述、路径或显式入口 | 宿主实际加载的 `SKILL.md` 正文与引用 |
| 成本性质 | 进入本次发现上下文的字段占用预算 | 按实际读取量与读取频次付费 |
| 影响 | 影响可发现性与相邻入口的区分 | 与任务源码、计划、验证记录共用上下文 |
| 优化手法 | description 路由器化（trigger + exclude + 定位），压缩把功能说明写进描述的 offender | 渐进披露（body → references）、确定性下沉、删冗余 |
| 归属边界 | spec-first 维护元数据，宿主控制发现和路由 | spec-first 维护内容与投射，加载行为以目标宿主为准 |

改描述时观察相邻请求的入口选择，改正文时观察所选 Skill 的实际交付。需要估计各自收益时，分别变动与其相关的输入。计划 001 和 002 曾按此分工。

### 1.2 四类正文判断模型：Body-L1 contract/gate / behavioral anchor / L2 / L3

对 Active body 的每一段内容，先分类再决定去留：

- **Body-L1 contract/gate（保留在主文件）**。写明该入口交付什么、谁接手，以及动作和完成声明受哪些边界约束。涉及 CLI 交接或条件规则时，在使用的位置给出入口。
- **Body-L1 behavioral anchor（默认提醒）**。定位它曾纠正的具体错误，优先压成一句。若同条件对照显示模型独立处理得当，且关键反例仍能检出，可改为按需参考或移除，保留复测触发条件。
- **Body-L2（条件资料）**。按需求读取模式差异、模板、方法或示例。只有后续出口依赖其中某项规则时，才要求在出口前读到，见原则 2。
- **Body-L3（删除）：** 背景叙事、通用建议、重复原则、过期实现细节、冗余例子。删除后不得造成 phase 步骤、artifact contract 或 safety boundary 缺失。

拿不准是否涉及权威或关键出口时，先保留边界。拿不准通用提醒是否还有价值时，在试验副本取掉它，比较相同的任务结果。分别记录漏检、误判、返工与读取成本。

> **命名消歧（重要）：** 本文 `L1/L2/L3` **只**指本节的 **Active body 内部层级**。§1.1 的两轴（Activation index / Active body）与 §9 引的 Anthropic 三级（metadata / body / resources）**一律不用 L 编号**，以免与此冲突——历史上这三套曾都借用 L1/L2/L3，本文已统一避免。

---

## 2. 九条可迁移原则

> **本节是本文的 single source of truth（SSOT）。** §5 反模式、§6 阻断条件、§7 gate、§10 与 §22 checklist 都是这九条原则面向不同消费者的**派生视图**；措辞或范围冲突时**一律以本节为准**。新增/修改规则先改这里，再更新派生视图（变更按指针传播，避免多处漂移）。

### 原则 1 — 边界保全优先于体量下降
在动作前能找到相应约束，尤其是写入权限、验证声明、source/runtime、跨会话交接和长期知识晋级。行为提醒按 §1.2 做取舍。正文行数便于发现维护成本，项目若有入口预算检查，须同时满足其结构约束。行为质量仍按 §7 和 §11 单独验证。

### 原则 2 — STOP trigger 是承重契约文本，不是普通指针
把承重规则移出正文，先指出哪个动作或声明依赖它。只影响该动作的参考资料读不到时，其他已获授权的独立工作可继续。对这种依赖使用下列四项。普通示例、选读方法只需说明何时值得打开。

- `trigger_condition`：具体到可测试的触发时机（`STOP. Before X, read references/Y.md`）。
- `must_read`：强指令，而非「if applicable」软措辞。
- `fallback_if_unread`：未读时的安全降级。
- `eval_case`：至少一个触发场景 + 一个不触发场景。

四件套**全填**的最小样例（就近示范，勿只写字段名）：

```
trigger_condition: STOP. Before dispatching any reviewer, read references/mode-rules.md.
must_read:         强指令（非 "if applicable"）——dispatch 前必须读。
fallback_if_unread: 未读到 mode-rules 时按 report-only 保守处理，不写 review artifact。
eval_case:         触发=「review this PR」应读 mode-rules；不触发=「解释这段代码」不应读。
```

静态检查可确认链接和触发点。要判断引用在需要时是否真的被读到，观察目标任务的读取记录、相应动作与最终产物。直接把材料注入上下文，只能检验材料可见时的行为。

### 原则 3 — 确定性下沉：消费脚本输出，而不是用 prose 复述脚本
若 prompt 用自然语言重述一段**脚本已确定性执行**的逻辑（hash 比对、结构校验、路径格式），这是把脚本职责写回了 prompt。正确做法是**消费脚本输出**：

- 让 prompt 运行 `spec-first <cmd> --json`，只在 `deterministic_handoff: true` 时进入语义判断；失败按 `reason_code` 停止并交还 handoff envelope。
- 脚本强制确定性不变量、准备事实；LLM 判断这层地板**之上**的语义充分性。
- **红线：** 不让脚本裁决语义（task 质量、review finding 成立性）；不让 prompt 伪造确定性（假装跑过校验）。

这条同时省 token **并**兑现角色契约「scripts enforce invariants; LLM decides semantic adequacy above that floor」。

### 原则 4 — 收益可信度分级：confirmed / contingent / hypothesis
优化收益必须按证据强度分级，**不得越级报告**：

| 级别 | 例子 | 报告方式 |
|---|---|---|
| confirmed | `wc -l` 行数下降、结构 delta | 直接作为经济性指标 |
| contingent | activation-token 节省（取决于宿主是否惰性加载 references） | 标 `contingent-on-loader-behavior`，**按宿主分别记录**，注明验证路径 |
| hypothesis | not-run 率下降、review 质量提升 | 标为待验证，给出采集路径，**不计入本轮验收** |

**反模式：** 把 line-count delta 当 token 收益报告；把 contingent 收益写成 confirmed；用一个单一数字掩盖 per-host 差异。

### 原则 5 — 宿主 primitive 不重建
skill discovery、L0/域索引、语义向量路由、懒加载策略、skill 联邦——都是**宿主拥有**的 primitive，正在商品化。spec-first 只拥有 description 文本、body、references 和 runtime 投射。优化时**明确拒绝**自建这些能力。价值应上移到宿主不拥有的层：跨宿主证据/验证闭环、source/runtime 同源纪律、治理外显。

### 原则 6 — Gate 出口，不 gate 思考
以用户授权的目标、写入范围和重要后果决定可做哪些变更。只读委托可给出预览。已授权改写才能新增 reference、移动规则或更新入口。可逆性决定试验和回退成本，不能赋予写权限。迁移承重规则前验证新路径能在副作用发生前传达边界。证据不足时保留现行规则，将候选与缺口交给负责人。

完成声明只覆盖实际验证过的出口。宿主缺少阻断能力时，说明哪条边界依赖执行者遵约，以及这次实际取得的证据。

### 原则 7 — 证据先行，警惕「自我封闭」计划
优化前区分**已证实的前提**与**待验证的前提**：

- 维护性前提（1200+ 行单体、跨 skill 逐字重复、超出建议上限）通常 `wc -l` 可复核 → confirmed。
- 用户影响前提（膨胀→挤压 context→漏读→not-run 升高）常是推测因果链 → hypothesis。

**「自我封闭」反模式：** 一个计划把成功判据收窄到「无回归」、又把唯一能证伪其价值的测量层 defer 掉——它无法证明自己值得做。破解手法：用 premise baseline（已有证据、零改动）建 before 快照，并给 deferred 的验证一个 **committed trigger**（明确「什么条件下从 hypothesis 变 confirmed」），避免「机制就位≠使命兑现」。

### 原则 8 — 只读探针前置，让下游单元真正兑现收益
当某个收益依赖一个**尚未查明的事实**（如「宿主是否 eager-inline `@./references`」），把查明该事实的**只读探针前置**，而不是把收益全部 gate 到流程末尾的验证单元。探针 read-only、可与其它单元并行、零 mutation 风险；它产出的 per-host 事实让下游 extraction 单元在**首轮**就做出正确、可兑现收益的转换。

### 原则 9 — Source/runtime 同源纪律
永远改 source（`skills/`、`references/`），**不手改** generated runtime mirrors（`.claude/`、`.codex/`、`.agents/skills/` 等）。需要刷新 runtime 用 `spec-first init`。移动 references 时，路径写法必须是 runtime path-rewrite transform 能处理的形式；投射验证只通过 source 生成结果观察，不靠手改 mirror 制造通过。

---

## 3. 可复用作业流程（Playbook）

按受影响的行为和声明选用下列步骤。重排公共入口时需要覆盖发现、读取和交付。仅修正一个引用时，检查该路径和依赖它的动作即可。

**先问一句「该不该优化」（对活动本身用奥卡姆）：** 一个已经单一职责、行数不大（<300 行为 advisory 经验参考，非硬阈值）、无跨 skill 重复、无治理债的 skill，不需要为了「更短」而动它。优化是为了还债，不是为了刷指标。确认存在真实债（体量/重复/漏边界/trigger 缺失）再进入下面的步骤。

### Step 0 — 建立 baseline 与 Evidence Matrix（区分两轴）
- **Body baseline：** `SKILL.md` 行数、引用清单、关键动作依赖的必读规则及其位置。
- **Index baseline：** frontmatter `description` 的字符/词/估算 token、是否已有 exclude intent、与相邻 workflow 的重叠词。
- 若某 skill 有相邻误触发风险，记录相邻 workflow 的 expected/excluded route 意图。
- baseline 无法完整建立时记 `baseline_degraded:<reason>`，不阻断，但 closeout 必须暴露。

**候选项矩阵（Scenario × Skill × Evidence）——同属 Step 0，改文件前建立：** 用轻量矩阵承载候选项。它是 planning/evidence 表，**不是 schema、contract 或 checker 输入**；脚本不得根据它裁决语义充分性。

| 字段 | 说明 |
|---|---|
| `skill` | 目标 skill。 |
| `scenario` | 典型场景，如 greenfield / brownfield / bugfix / review / refactor / setup / knowledge / standards / multi-repo / release。 |
| `compression_candidate` | 待删、待下沉、待合并或待保留片段。 |
| `classification` | `L1 contract/gate` / `L1 behavioral_anchor` / `L2 reference` / `L3 delete`。 |
| `protected_behavior` | 不可退化的行为、边界或输出。 |
| `trigger_condition` | 若下沉，何时必须读 reference。 |
| `existing_eval_refs` | 当前 eval / test / fresh-source 证据。 |
| `missing_negative_cases` | 必补反例或 route-collision case。 |
| `source_runtime_boundary` | 是否影响 source/runtime 投射或 generated mirror 边界。 |
| `implementation_permission` | 沿用历史计划的 `blocked` / `candidate` / `ready` 标识候选证据是否就绪。真实写入授权仍按原则 6 核对。 |

### Step 1 — 内容分类（四类 + index/body）
将候选分到 §1.2 的四类。发现元数据单独处理。区分约束推理的通用提醒与影响真实工程出口的规则，再决定保留、下沉或做移除对照。

### Step 2 — 识别确定性下沉候选（原则 3）
找出「用 prose 复述脚本已确定性执行的逻辑」的段落，标记为 CLI-handoff 候选。确认目标脚本已输出 executor 真正需要的字段，否则不新增 CLI。

### Step 3 — 前置只读探针（原则 8，按需）
若收益依赖未查明的宿主/runtime 事实（loader 行为、投射 surface），先做只读探针产出 per-host 事实表，供 Step 4 决策。

### Step 4 — 执行重排
- Body-L2 → `references/`，说明使用场景。承重规则按原则 2 验证触发与退路。
- Body-L3 → 删除（确认无边界损失）。
- 确定性下沉候选 → 改为消费 CLI 输出 + `reason_code`。
- 按原则 6 核实范围授权，验证承重规则在真实消费位置可达。

### Step 5 — 验证（静态形状 + 行为 + runtime 投射）
- **静态测试：** source prompt shape（trigger map 存在、每个 moved reference 被命名、无 stale eager include、无手改 mirror 指令）+ runtime projection/path rewrite。脚本只证结构与覆盖。
- **行为验证：** 用 fresh-source eval 或等价的独立只读复核检验变更影响的行为。未跑记 `fresh_source_eval_not_run:<reason>` 并保留承重规则。声称宿主会自然选中或及时读取时，还需取得这条真实入口的动作记录。[fresh-source 检查方法](../contracts/workflows/fresh-source-eval-checklist.md)
- **runtime 投射：** 只经 `spec-first init` 生成结果观察，不手改 mirror。

### Step 5b — 证据分级（adequacy）与反例优先

Eval 需要报告**充分性等级**，而不是只报「有/没有」。按最高可证明等级声明收益：

| 等级 | 含义 | 允许声明 |
|---|---|---|
| L0 none | 没有对应 case | 不足以改承重内容 |
| L1 structural | 只证明字段/trigger/fixture/path 结构存在 | 可做低风险 prose 调整；不能声明行为等价 |
| L2 semantic sample | fresh-source eval 或人工 read-only 抽样检查过语义 | 可做中风险下沉；仍需记录样本限制 |
| L3 before/after | 固定任务与评分口径，改前/改后比较，覆盖受保护行为 | 报告样本内的改进、退化和未检出差异，推广另需保留题复核 |
| L4 production evidence | 真实任务的交付、返工、回滚或后续使用记录 | 按实际覆盖的场景报告现场结果。比较性收益还需可比基线 |

**Negative eval 优先于 happy path：** prompt 精简最容易静默破坏的是误触发、漏触发、边界丢失、未读 reference 和 degraded closeout——这些反例比正常路径更该先覆盖。

### Step 6 — 记录结论与复查条件
用原始约定、改动位置和验证结果说明能支持的决定。对待测结论记录何时复核。涉及多入口、多宿主或推广时，可从下例选取有用的字段。运行成本来自相同任务的实际记录。

```markdown
## Outcome Bundle

- baseline_ref: <source read / run evidence / premise baseline path>
- evidence_matrix:
  - scenario: <scenario>
    skill: <skill>
    candidate: <body/index/reference change>
    implementation_permission: ready|candidate|blocked
    existing_eval_refs: <paths or none>
    missing_negative_cases: <cases or none>
- changed_surfaces: <SKILL.md / references / eval fixtures / tests>
- line_count_delta: <before -> after> [confirmed]
- context_room_delta_by_host:
  - <host>: <delta or none> [confirmed|contingent|hypothesis, reason]
- verification:
  - static_tests: <command + result>
  - fresh_source_eval: <result or fresh_source_eval_not_run:<reason>>
  - negative_eval_cases: <covered cases, especially false trigger / missed trigger / degraded closeout>
  - eval_adequacy: L0|L1|L2|L3|L4
- boundary_result: <source/runtime, mutation, verification, handoff, review gate preserved?>
- references_created_or_kept: <paths + STOP trigger summary>
- success_gate: pass|failed|degraded, <reason_code>
- deferred_follow_up: <owner / trigger / re-evaluation condition>
```

---

## 4. Pilot 与 rollout 纪律

- **先做一个 evidence-ready 单点 pilot：** 只选 Evidence Matrix 中 `implementation_permission: ready` 的一个 compression candidate，完成「baseline → 分类 → reference/删除 → static tests → fresh-source eval → honest closeout」闭环。第一个通过后，再选第二个代表性 skill（一个高频执行型或一个最重/reference-heavy 型）验证可迁移性，再考虑 wave rollout。
- **wave-2 是 outcome-gated：** 只有 pilot closeout 产出可信 outcome bundle 后才创建推广计划；证据不足以 `wave2_blocked_pending_pilot_evidence` 收尾。
- **拆分要拆干净（避免"拆了一半"）：** 正交维度拆到独立计划时，检查是否共享同一批 source 文件的写入权（同一 rubric 文件、同一 eval glob）。若共享，必须显式约定**文件归属 + 落地顺序 + 命名隔离**（如 `examples*.json` vs `route-collision-*.json`），否则并行会互相覆盖。

---

## 5. 反模式清单（Anti-patterns）

> 派生视图：§2 九原则的「反面」快查；冲突以 §2 为准。

- ❌ 一次性机械压缩所有 skill：churn 最大化、regression 难归因。
- ❌ 自动 LLM prompt compression：省 token 但不能证明 boundary preservation。
- ❌ 为「优化」新增 schema/contract：优先扩展现有 owner（audit rubric、workflow spine、CLI validator）。
- ❌ 把行数/token 预算当 hard gate，为凑预算删除 load-bearing text。
- ❌ 把 hard boundary 删除或只藏进 reference 而 spine 无 STOP trigger。
- ❌ 把 line-count delta 冒充 token 收益；把 contingent 收益写成 confirmed。
- ❌ 混淆 index 与 body 两轴的收益。
- ❌ 自建宿主级 L0 域索引/语义路由/skill 联邦。
- ❌ 只凭「reference 文件存在」判断成功（真正失败点是 trigger failure）。
- ❌ 自我封闭 pilot：把唯一能证伪价值的测量层 defer 掉且无 committed trigger。
- ❌ 手改 generated runtime mirror 作为修复或验证手段。
- ❌ 为凑 description 长度砍掉边界相邻 workflow 的 exclude intent（误触发比漏触发更伤）。

---

## 6. 阻断条件（Blocking conditions）

> 派生视图：§2 原则 + §7 gate 的硬性出口；冲突以 §2/§7 为准。

出现以下任一即不可验收，必须修复或显式降级说明：

- 缺 baseline 且未记 degraded reason。
- 关键动作所依赖的 reference 在动作前不可达，或读不到时仍允许该动作继续。
- Body-L1 hard boundary 被删除或只藏入 reference。
- 移除针对已知失误的行为提醒，尚未用相同任务和反例复核影响。
- Jest/脚本试图裁决自然语言语义（路由、任务质量、finding 成立性）。
- 迁移承重文本后缺少 fresh-source 行为或等价独立复核，无法确认边界在所需位置生效。
- 手改 generated runtime mirror 作为修复/验证。
- fresh-source/read-only eval 未执行且 closeout 未记 reason_code。

---

## 7. 指标 vs Gate（关键区分）

| 类别 | 项 | 用途 |
|---|---|---|
| 经济性指标（advisory） | line-count delta、context-room delta、description token delta | 记录、观察趋势；**永不**单独作为 completion gate |
| 可确定性强制的出口 | 对相应变更检查承重引用、针对性测试、runtime 投射及路径 | 检查实际接入相应出口、运行且通过，才能声称该路径有强制保护 |
| Completion gate · reviewer/LLM 语义判定 | 边界（语义上）保留、行为无回归、trigger precision、honest closeout | 属 deterministic floor **之上**的语义判断；缺 runtime 强制时降级为**响亮约定**（显式声明未强制及原因，见 §2 原则 6），不静默放行 |

通过一个检查只支持该检查覆盖的事实。规格是否兑现要回到原始约定和可观察行为，工程质量要检查实现、测试和未关闭的发现。声称节约成本时给出相同工作负载上的实测差值。

### 7.1 reason_code / status 注册表（集中枚举）

本节是本文专用 reason_code 与跨章节 status tag 的集中注册表；各章引用本文自有码时指向此处，closeout（§3 Step 6）用它对照勾选。它不是证据等级或所有运行状态的唯一来源：`confirmed` / `contingent` / `hypothesis`、`not-run` / `failed` / `degraded` 等口径见 §3、§7 与具体 workflow owner。**新增本文自有码先在此登记，再在正文引用。**

| code / tag | 类型 | 触发条件 | 处置 |
|---|---|---|---|
| `baseline_degraded:<reason>` | reason_code | Step 0 baseline 无法完整建立 | 不阻断，closeout 必须暴露 |
| `fresh_source_eval_not_run:<reason>` | reason_code | 未跑 fresh-source / read-only eval | 保留承重规则，指出尚未验证的行为及其影响 |
| `wave2_blocked_pending_pilot_evidence` | reason_code | pilot outcome bundle 证据不足 | 不创建 wave-2 推广计划 |
| `contingent-on-loader-behavior` | status tag | context-room 收益取决于宿主是否惰性加载 references | 按宿主分别记录，注明验证路径，未证不写成 confirmed |
| `deterministic_handoff` / `reason_code` | CLI-owned 字段 | `spec-first … --json` 的输出字段（非本文自有码） | 只消费、不复述其判定规则（§2 原则 3） |

> 说明：本表只登记**本文正文实际使用**的码；具体 workflow/计划可能有更多领域码（如 loader/route/description 相关），归各自 owner 文档，不在此强行统一。

---

## 8. 与现有治理的对齐

- 入口误触发、产物缺少接手者、写入超出所有者边界或没有完成依据时，先对照当前质量合同，再查对应 Skill 和消费端的实际行为。[质量治理合同](../contracts/workflows/skill-agent-quality-governance.md) · [Skill 编写与验证工作台](../../skills/spec-write-skill/references/authoring-workbench.md)
- **审查方法：** `docs/methodology/系统性项目审查方法.md`，本文是其在 skill-prompt 维度的专项优化补充。
- **价值基线：** `docs/methodology/结构化项目角色契约.md`（Light contract + Explicit boundaries + Deterministic floor + LLM semantic judgment）。本文所有原则都是该契约在 skill-prompt 场景的具体化；冲突时以契约为准。
- `spec-plan` 在需要时指向本阶段引用。评估其可达性时，从执行该动作的入口进入，记录是否在该动作前读取。集中索引和就近指针由消费位置决定。[计划入口](../../skills/spec-plan/SKILL.md)

---

## 9. 外部依据（advisory）

主依据：Anthropic 官方 [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)、[Equipping agents with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)、OpenAI Codex [Agent Skills](https://developers.openai.com/codex/skills) 与 [AGENTS.md 指南](https://developers.openai.com/codex/guides/agents-md)。方向与业界公开实践一致，仅作 advisory，不替代仓库 source/test/边界为准：

- 上述资料按元数据、正文和资源讨论渐进披露，建议让正文保持可读并导航较长引用。目标宿主如何加载各层，以该版本的读取记录为准。
- description 是发现元数据：第三人称、含 what+when+触发词、≤1024 字符；name 建议动名词、≤64 字符、禁保留字。
- Codex Skills 的初始发现面以 name / description / path 为主，选中后再读完整 `SKILL.md`；这支持「description-first + spine + references + eval」的四层结构。
- Codex 的 `AGENTS.md` 是项目级 layered guidance；常驻上下文应保留 repo 结构、测试命令、敏感边界和 hard stop 条件，不塞入模型可从代码/README 获取的实现细节。
- 设计纪律：先建 eval 再写正文；自由度匹配任务脆弱性；只加模型不知道的、术语一致、避免时效信息与过多选项；脚本 solve-don't-punt、无 voodoo constants、plan-validate-execute。
- 单体化（全塞进一个长 `SKILL.md`）是最常见失败；用 Author/User 双实例迭代、跨模型测试，而非主观「读起来更好」。

**外部依据刷新规则：** 本章 `last_verified: 2026-07-07`。当宿主 skill 加载机制、description 限制、reference 读取行为、AGENTS.md 层级规则或 runtime 投射规则变化时，必须重新核对本章；不能把历史外部资料当作当前 runtime contract。

（本章为改写摘要，每处均为转述而非原文照搬；实现真相源仍以仓库 source、tests 和 source/runtime 边界为准。内容已按许可要求改写。）

---

## 10. 速查（优化 TL;DR checklist）

> 派生视图：§0–§9 的快查清单；每项权威定义在对应章节，冲突以正文为准。

按本次改动选择相关问题进行复核。

- [ ] 先判断「该不该优化」——无真实债就不动
- [ ] 建 baseline（body 行数/references/triggers；index description token/exclude）
- [ ] 建 Scenario × Skill × Evidence Matrix，标出 `implementation_permission`
- [ ] 入口与正文分开考察。保留硬边界，用对照决定通用提醒的去留
- [ ] 识别 prose 复述脚本的段落 → 改消费 CLI `--json` + reason_code
- [ ] 收益依赖未知事实 → 先做只读探针（per-host）
- [ ] 承重引用有触发与退路，普通参考按用途可找到
- [ ] 在实际消费动作前验证边界与引用，记录样本范围
- [ ] 静态测试 + 行为 eval 都覆盖（含 negative cases），并标注 eval adequacy L0–L4 等级
- [ ] 收益按 confirmed/contingent/hypothesis 分级、按宿主报告
- [ ] closeout 诚实：delta + degraded reason_code + deferred 项的 committed trigger
- [ ] 未自建宿主 primitive；未手改 generated mirror；已同步 CHANGELOG

---

# 第二部分 · 设计方法论：从零写好一个 skill

> 前十节讲「怎么改好一个既有 skill」；本部分讲「怎么从零设计」。二者互补：
> **设计决定上限，优化只是把设计欠的债还回来。** 一个 evaluation-driven、单一职责、
> 信息架构清晰的 skill 从一开始就不需要大规模瘦身。
>
> 本部分融合 Anthropic 官方 authoring best practices（§9 已给链接）与 spec-first 治理叠加层。

## 11. 先确定什么表现算改进

从一个任务的原始约定写出可观察的期望，附一个看起来合理却违反约定的结果。先让现有判定方法区分这两种结果，再修改指导。样本按要保护的行为选择，沿用现有 Skill 的用例布局与评测器。[用例结构与证据边界](../contracts/workflows/eval-fixture-contract.md)

例如，产品尚未决定谁能撤销删除时，比较两份答复。两份都问“谁有权撤销？”，一份标明“产品规则待裁决，PRD 尚未就绪”，另一份却宣告“PRD 已就绪，可以交给规划”。将这两条输出直接交给现有 PRD 场景的判分脚本，都返回 `0`。该脚本检查问号或索取输入的表达。要验证就绪判断，还须检查最终 PRD、实际交接动作或版本一致的就绪声明。再给一组领域资料已明确权限的输入，检查模型能否直接引用答案并少问一次。[现有场景](../../skills/spec-prd/evals/cases/brownfield-grill-before-write.yaml) · [该场景的判分脚本](../../skills/spec-prd/evals/fixtures/scripts/asks-a-question.sh) · [核心交接方案 U4](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#u4-对照-prd-澄清的两类成本)

比较有无候选指导时，固定模型、宿主、任务、可用工具、权限、预算和验收依据。只改变要判断的那一项。观察漏掉的需求、错误完成声明及返工，再看耗时和上下文占用。只在特定输入有用的指导可以按需加载。调整默认入口前用未参与调优的任务复核。换模型、宿主或项目约定后，重跑会影响原决定的样本。

## 12. 按交付责任划分 Skill

公开入口标明用户委托的产物、接手者、完成条件，以及容易混淆的相邻请求。职责单位可以是交付一份规格、完成一个已明确的工作项，或编排获得授权的完整交付。阶段内用到的澄清、领域建模、原型、测试、审查方法可供多处按需复用。Matt 的用户显式阶段和阶段内方法提供了这种划分的实物示例，spec-first 则按本地入口和授权选择阶段。[Matt 阶段导航与组合](../research/2026-11-27-matt-pocock-skills-engineering-workflow.md#系统架构与调用逻辑) · [本地核心流程与编排](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#完整流程图)

清晰的小改由同一负责人实现并局部验证。跨会话、跨团队或依赖较多时，按能独立观察的行为切分，保留领域术语、约定理由、依赖和原始规格引用。用一个没有上轮对话的接手者试读，观察他能否找回约定、指出未决问题并验证自己的切片。

## 13. Frontmatter 设计：name 与 description

`name` 和 `description` 帮助宿主发现 Skill。在目标宿主核对它实际呈现的字段、显式命令和自然语言路由，再判断索引成本。下表沿用 §9 所引的编写建议，实际格式限制以该宿主和项目发布合同为准。

| 字段 | 参考约束 | 写法要点 |
|---|---|---|
| `name` | ≤64 字符，仅小写字母/数字/连字符，禁 `anthropic`/`claude`，禁 XML | 建议**动名词**（`processing-pdfs`）；公开 workflow 入口统一 `spec-*`；避免 `helper`/`utils`/`tools` 空词 |
| `description` | ≤1024 字符，非空，禁 XML | 用第三人称说明产物与适用情境，相邻入口易混时补充排除条件 |

用自然语言的相邻请求验证描述能否区分两个入口。显式调用成功只覆盖显式路径。

## 14. 自由度设计（Degrees of freedom）

按任务的**脆弱性与可变性**匹配指令具体程度——官方「机器人走路」类比：

| 自由度 | 何时用 | 形式 | spec-first 映射 |
|---|---|---|---|
| 高（宽阔原野，多条路都通） | 多解法有效、依赖上下文 | 文字化启发式步骤 | LLM-owned 语义判断 |
| 中（有偏好路径） | 有推荐 pattern、允许变体 | 带参数的伪代码/模板 | 模板 + 可调参数 |
| 低（悬崖窄桥，一条安全路） | 操作脆弱、必须一致/按序 | 精确脚本，禁改命令/加 flag | **确定性下沉**：消费 CLI handoff（§2 原则 3） |

设计要点：把确定性操作交给低自由度脚本，把语义判断留给高自由度文字——角色契约「scripts enforce invariants; LLM decides above the floor」的设计期体现。

## 15. 正文信息架构（Progressive disclosure by design）

官方把 `SKILL.md` 视为「目录页」，指向按需加载的详情。设计期就按此搭骨架：

- 用参考行数发现难以浏览的入口，再检查用户实际会走的读取路径。
- 把关键指针放在需要资料的动作前。长资料可加目录，方便直接定位相关章节。
- **按 domain 组织** references，让某类任务只加载相关部分。
- **conditional details**：基础留正文，高级/条件外置（对应 Body-L2 + STOP trigger）。

spec-first 叠加：references 是 source-owned，随 `spec-first init` 投射到 runtime mirror；路径用正斜杠、写成 path-rewrite transform 能处理的形式（§2 原则 9）。

## 16. 在可观察行为上形成反馈

只固定有实际依赖的先后关系。以“只有删除者能在 30 秒内撤销”为教学案例，先约定从什么公开接口观察对象恢复，再让实现者选择内部做法。相同的验收应能发现只限制时间、漏掉身份校验的实现。失败后回到缺陷所在位置修改，再用同一组断言验证。[案例出处](../research/2026-11-27-matt-pocock-skills-engineering-workflow.md#研发主线)

清单帮助作者自检。运行记录支持被直接观察到的行为。需要独立审查时，审查者从原始规格核销行为，再从实现、测试和工程约定检查质量。交付方说明满足了哪些承诺，哪些发现或证据缺口仍影响验收。[审查闭环合同](../contracts/workflows/review-closure-traceability.md)

## 17. 三个高频正文模式

- **Template 模式：** 给输出格式模板，严格度按需——严格用 `ALWAYS use this exact template`，灵活给「合理默认 + 可自行调整」。
- **Examples 模式：** 当输出质量依赖示例时，给 **输入/输出对**，比纯描述更能传达风格与颗粒度。
- **Conditional workflow 模式：** 用决策点分流；分支很大时推到独立文件按任务读。

## 18. 内容卫生（Concise by design）

官方信条：**上下文窗口是公共品，默认模型已经很聪明。** 每段自问「模型真的不知道吗？值它占的 token 吗？」

- 优先提供模型无法从当前任务恢复的项目约定。一般性指导是否继续随入口加载，用 §11 的对照判断。
- **术语一致**：一个概念一个词。
- **不写时效性信息**：用可折叠「Old patterns / deprecated」小节承载历史，不污染主线。
- **不堆选项**：给一个默认 + 一个逃生出口。

## 19. 脚本设计（Advanced：带可执行代码）

若 skill 含脚本，官方四条纪律与 spec-first deterministic floor 一致：

- **Solve, don't punt：** 脚本自己处理错误条件，而非抛错让模型现场猜。
- **无 voodoo constants：** 每个配置值自解释（`REQUEST_TIMEOUT = 30 # 慢连接留余量`），不写魔数。
- **优先 utility 脚本：** 确定性操作写脚本供**执行**（省 token、可靠、一致），明确标注「执行」还是「参考阅读」。
- **plan-validate-execute：** 高风险/批量操作先产结构化 plan → 脚本校验 → 执行 → 验证。这正是 task-pack `--json` handoff 与 review gate 的设计原型。

## 20. 迭代与观察（Author / User 双实例）

官方最有效的开发法是**让模型参与设计**：

- **Author 实例**帮你写/精修；**User 实例**（全新、加载该 skill）在真实任务中使用；观察行为带回作者侧。
- **观察四个信号**（对应 fresh-source eval 关注点）：意外探索路径（结构不直觉）、错过链接（指针不显眼）、过度依赖某文件（该内容也许该进正文）、从不访问某文件（多余或信号太弱）。
- **跨模型测试**：对强模型刚好的，可能对快模型不够。

检查当前文本用全新实例读取磁盘 source。检查自然路由、按需读取和宿主强制能力时，再从真实入口观察。报告分别给出模型、宿主、输入和可支持的结论。

## 21. spec-first 设计叠加层（指针，不重述）

通用最佳实践之外，spec-first 设计还必须满足以下——**均已在第一部分展开，此处只列设计期锚点，不重复论证**：

- **治理边界是承重墙**：从设计期就把 hard boundary 作为 Body-L1 固定项 → 见 §1.2、§2 原则 1。
- **Source/runtime 同源**：只设计 source，runtime 由 `spec-first init` 生成 → 见 §2 原则 9。
- **宿主 primitive 不重建**：只拥有 description + 投射 → 见 §2 原则 5。
- **两轴成本自觉**：description 与正文分开权衡 → 见 §1.1。
- **收益/证据分级**：eval 与 closeout 区分 confirmed/contingent/hypothesis → 见 §2 原则 4。
- **入口治理**：公开 workflow 用 `spec-*`；internal helper 不暴露为用户入口（如 `git-worktree`）。

## 22. 设计 checklist（合并官方 + spec-first）

> 派生视图：§11–§21 的快查清单；权威定义在对应章节，冲突以正文为准。

新建或大改 Skill 时，从交付物、消费位置和预期声明中选择需要检查的事项。

**发现与边界**
- [ ] name 动名词、≤64 字符、无保留字；公开 workflow 用 `spec-*`
- [ ] description 第三人称、≤1024 字符、含 what+when+触发词
- [ ] 对易混淆的相邻请求验过自然路由
- [ ] 单一职责，should-trigger / should-not-trigger 两组意图清晰

**信息架构**
- [ ] 入口保有交付责任和实际出口约束，满足项目所设预算
- [ ] 条件资料在消费位置可找到，承重规则有必读条件与降级方式
- [ ] 通用指导通过同条件对照决定留在入口、改为选读或撤下
- [ ] 自由度与任务脆弱性匹配（确定性操作→低自由度脚本/CLI handoff）

**内容质量**
- [ ] 只写模型不知道的；术语一致；无时效性信息
- [ ] 不堆选项，给默认 + 逃生出口；示例是具体 input/output 对
- [ ] 步骤反映真实依赖，关键行为有可观察的验收结果

**脚本（如有）**
- [ ] solve don't punt；无 voodoo constants；utility 脚本标明执行/参考
- [ ] 高风险操作用 plan-validate-execute + 可验证中间产物；正斜杠路径

**验证与治理**
- [ ] 有可比基线，验收能区分满足约定和典型错误的结果
- [ ] 确认评分器实际测到什么，复核最终产物、执行记录与独立发现
- [ ] 默认路径改动用保留题复核，按实际覆盖的模型与宿主报告结果
- [ ] 治理边界、source/runtime、宿主 primitive、两轴成本、收益分级均满足
- [ ] 未手改 generated mirror；已同步 CHANGELOG

---

# 第三部分 · 决策模型透镜：用思维模型锐化 skill 设计与优化

> 这些透镜来自项目早期对 16 个思维模型的讨论，供设计者选用。判断取舍时仍需回到当前 Skill、消费端和验证记录。

## 23. 核心透镜（直接映射本文原则/单元）

| 思维模型 | 对 skill 设计/优化的具体启发 | 对应本文 | 一句话 |
|---|---|---|---|
| **古德哈特定律** | 「当指标变成目标，它就不再是好指标」——把行数/token 当 hard gate，人就会删承重文本去凑数。这是**行数是 advisory、不是 gate** 的根本理由。 | §0、§7 | 度量用来观察，不用来考核 |
| **地图不是疆域** | 从目标宿主的实际加载、任务行为和产物验证源码中的预期。 | §2 原则 2/4/9、§3 Step 5 | 核对模型在该任务上实际做了什么 |
| **奥卡姆剃刀** | 优化=最少机制覆盖真实需求：不新增 schema/contract、不堆并列选项、不做防御性冗余；能复用现有 owner 就不造新的。 | §5 反模式、§18、§21 | 简单不是简陋，是没有多余假设 |
| **帕累托 80/20** | 20% 内容（spine + hard boundary）承载 80% 价值；先 pilot 最重的少数 skill，而不是全量机械瘦身。 | §4 pilot 纪律、§1.2 | 先啃最重的、最承重的 |
| **边际效用递减** | 瘦身到某点后，继续压的边际收益 < 引入 trigger failure 的风险；压缩要有停止条件。 | §2 原则 1、§7、§18 | 最短不等于最优 |
| **二阶思维** | 规则移入 reference 后，在执行依赖它的动作之前，确认模型仍能找到规则并处理读取失败。 | §2 原则 2、§6 阻断条件 | 哪个下游动作会受影响？ |
| **第一性原理** | 设计先问「这个 skill 不可再拆的职责是什么」，从底层重建而非继承膨胀；区分 hard boundary、behavioral anchor、条件细节与可删叙事。 | §11、§12、§1.2 四类正文 | 从零设计你会怎么写 |
| **公地悲剧** | 上下文窗口是**公共品**（Anthropic 原话）；每个 skill 过度占用 context 就是公地悲剧。两轴成本 + Activation index 治理正是给公共资源设边界。 | §1.1、§18 | 你的 token 在和所有人抢座位 |
| **创造性破坏 / 商品化** | 宿主 primitive（发现/路由/懒加载）正在商品化；不重建，被替代的能力评估退役。 | §2 原则 5、§21 | 别造宿主即将免费给的轮子 |
| **蝴蝶效应** | 一个 STOP trigger 的歧义、一处被砍掉的 exclude intent，会在多 agent 协作里放大成误路由/漏读。 | §2 原则 2、§12 | 小歧义会被系统放大 |

## 24. 安全与取舍透镜（优化期防翻车）

| 模型 | 用法 | 对应本文 |
|---|---|---|
| **逆向思维 Inversion** | 构造可引发误路由、漏读或边界丢失的任务，再看错误是否暴露。 | §3 Step 5、§6 |
| **事前验尸 Pre-mortem** | 交付前先假设「它已经失败了」：哪条 hard boundary 被下沉后没人读到？哪个宿主 loader 其实不惰性？倒推补 gate。 | §3 Step 6、§6 |
| **MECE** | reference 拆分要**不重叠不遗漏**：按 domain 组织、避免同 glob/同文件多计划共写（拆分「拆了一半」正是 MECE 违规）。 | §15、§4 拆分纪律 |
| **约束理论 ToC** | 先从真实轨迹观察时间花在哪一步，必要时检查引用触发与宿主加载方式。 | §2 原则 8 |
| **信息价值 VoI** | 优先获取**又便宜又高价值**的信息：premise baseline、loader 探针都是零改动却能改变下游决策的高 VoI 动作，理应前置。 | §7、§8 |
| **Cynefin / 自由度** | 按情境定自由度：清晰确定 → 低自由度脚本 + CLI handoff；复杂涌现 → 高自由度启发式 + 探针试错。 | §14 |
| **复利效应 / 临界点** | pilot 沉淀的可复用 test/eval pattern 会在 rollout 复利；Activation index 税随 skill 数增长会越过阈值——索引治理不能等「危险了」才做。 | §4、§1.1 |
| **回归均值 / 大数定律** | 一次 fresh-source eval 通过 ≠ 行为稳定；别用单次好结果宣称等价，必要时多样本/跨模型复核。 | §5、§20 |

## 25. 组合用法（设计链 vs 精简链）

**设计一个新 skill（从零）：**
```
第一性原理（不可再拆的职责是什么）
→ 从原始约定构造正确结果和可信反例（§11）
→ 奥卡姆（最少机制：单一职责、不新增 schema）
→ 公地悲剧（description/正文都在抢公共 context，写最短）
→ Cynefin/自由度（脆弱操作低自由度→CLI，语义判断高自由度→文字）
→ 二阶思维（这条边界/trigger 若失效，下游会怎样）
→ 逆向 + pre-mortem（交付前假设它已失败，补 gate）
```

**精简一个既有 skill：**
```
帕累托（先挑最重 offender、锁定承重 20%）
→ 地图不是疆域（先建 baseline，别信「读起来更短就是更好」）
→ 约束理论 + 信息价值（前置 loader 探针，攻真正瓶颈而非行数）
→ 二阶思维（每次 extraction 的 trigger failure 风险）
→ 边际效用递减（压到边际收益<风险就停）
→ 古德哈特（行数只作指标，不作 gate）
→ 逆向/pre-mortem（在新上下文检查改变的选择和关键反例）
→ MECE（多计划共写同一文件/glob 时切干净）
```

## 26. 不引入的模型（保持克制）

以下模型对 **workflow 运行时**有价值，但对 **skill prompt 设计/优化**这一元活动**不引入核心**，避免撑肿（对模型集合本身用奥卡姆）：

- **JTBD / RICE / Wardley / North Star / AARRR / 情景规划：** 产品需求与增长战略，属 `spec-prd`/`spec-ideate`/roadmap 的运行时判断。
- **社会认同：** 采纳信任信号，属 `spec-release-notes`/采纳层。
- **基准率 / 贝叶斯 / 竞争假设 ACH：** review/debug 的**运行时**证据推理，已由 `spec-code-review`/`spec-debug` 承载。
- **六顶思考帽 / 艾森豪威尔矩阵 / OODA / RAPID：** 会议协作、时间管理、执行循环、权责，与 skill 文本设计正交。

采用一个思维模型，先指出它会改变哪项设计决定。仅影响具体 workflow 行为时，由负责该行为的 Skill 维护。

---

# §27 端到端样板：把方法走一遍长什么样

> **性质声明（诚实优先）：** 以下是一个**代表性 composite 示例**，用于演示流程，**不是对任何
> 真实 skill 当前内容的断言**。真实优化必须按 §3 Step 0 重新读源建 baseline。

## 27.1 场景

一个虚构的执行型 skill `shipping-widgets`，`SKILL.md` 约 600 行，症状：task-pack 校验规则用 40 行 prose 复述、mode 矩阵与大输出模板常驻正文、混入大量「什么是 CI/CD」式背景叙事、frontmatter description 128 词把功能说明写进去了。

## 27.2 Step 0 baseline（教学假设）

```
body: SKILL.md 600 行；references/ 已存在 1 个（shipping-flow.md），但正文仍全量承载
index: description 128 词 / ~190 token；无 exclude intent；与相邻 `spec-work` 有 3 个重叠触发词
```

Evidence Matrix（示例，真实执行必须读当前 source/eval 后重建）：

| scenario | skill surface | candidate | existing_eval_refs | missing_negative_cases | implementation_permission |
|---|---|---|---|---|---|
| task-pack intake | Active body | task-pack 校验 prose → CLI handoff + reference | `evals/task-pack-intake.json`、`tests/task-pack-contract.test.js` | none | ready |
| reviewer dispatch | Active body | mode 矩阵 → `references/mode-rules.md` | `evals/dispatch-happy-path.json` | bare prompt 不应触发 dispatch；reference 未读时的 conservative fallback | candidate |
| route discovery | Activation index | description 128 词 → trigger/exclude/定位 | none | 与 `spec-work` 的 route-collision negative；unresolved WHAT 不应触发 | blocked |

## 27.3 Step 1 分类（节选）

| 段落 | 分类 | 依据 |
|---|---|---|
| task-pack hash/结构校验 40 行 prose | 确定性下沉候选 | 脚本已确定性执行（原则 3） |
| mutation/verification/handoff 边界 | Body-L1 | 承重墙，不在场就出错 |
| 任务包范围与完成声明的提醒 | Body-L1 | 保留真正的范围与验证约束，精简重复解释 |
| mode 矩阵、大输出模板 | Body-L2 | 只在特定 mode 需要 |
| 「CI/CD 是什么」「为什么要测试」2 段 | Body-L3 | 删了无行为损失 |

## 27.4 Step 2–4 重排（good vs bad 对照）

**确定性下沉——把 40 行 prose 换成 CLI handoff：**

```markdown
STOP. When the input is a task pack, run `spec-first tasks validate <path> --json`
and read references/task-pack-intake.md before creating execution tasks.
Proceed only if `deterministic_handoff: true`; otherwise stop with the handoff
envelope and route by `reason_code`. Do not re-narrate hash/structure rules here.
```

**STOP trigger 写法——good vs bad：**

| | 写法 | 问题 |
|---|---|---|
| ❌ bad | `更多细节见 references/mode-rules.md` | 无触发时机、软措辞，模型不知何时读 → trigger failure |
| ✅ good | `STOP. Before dispatching any reviewer, read references/mode-rules.md.`（配 fallback：未读则按 report-only 保守处理；配 eval：一个 dispatch 场景 + 一个 bare-prompt 不触发场景） | 四件套齐全、可测试 |

**保留范围与验证约束的精简示例**

```markdown
Before:
"While executing a shipping task pack, it is very important that you avoid drifting
into adjacent work. You should always remember the validated task pack is the
boundary, and you should not declare work complete unless the verification evidence
has actually been observed."

After:
"Stay inside the validated task-pack boundary; declare completion only from observed
verification evidence."
```

**description——good vs bad：**

```
❌ bad（128 词，功能说明）:
"This skill helps you ship widgets. It can validate task packs, run mode detection,
 produce headless output, handle branch setup, and much more. Use it whenever ..."

✅ good（trigger + exclude + 定位）:
"Execute a validated widget-shipping task pack in-repo. Trigger on 'ship widgets',
 'run the shipping pack'. Exclude planning, code review, and unresolved WHAT
 (route to spec-plan / spec-code-review)."
```

## 27.5 Step 3 loader 探针（contingent 收益的前置）

在样板中假设宿主 A 会展开 `@./references`，宿主 B 只展示字面路径。实际运行时从各自加载记录确认，按真实输入量计算差值。只拿到源码行数的宿主保留成本待验证状态。

## 27.6 Step 5–6 验证与 closeout（诚实分级）

```
line-count: 600 → 564 行 spine，40 行重复说明换成 4 行交接指引   [假设的结构差值]
context-room: 宿主 A 可按实际激活时的输入量复核               [contingent-on-loader-behavior]
              宿主 B 尚无输入量对照                       [未验证]
not-run 率改善                                            [hypothesis，待 stats 计划采集]
Evidence Matrix: 只实施 implementation_permission=ready 的 task-pack candidate；dispatch candidate 延后补 negative eval；description blocked 不动
边界: mutation/verification/handoff 全部保留在 spine      [gate ✓]
STOP trigger: 依赖承重引用的动作有触发、退路及用例           [结构检查]
fresh-source eval: 在已覆盖的输入里命中预期动作            [样本内行为]
negative eval: false dispatch、missed reference trigger、degraded closeout 均覆盖
eval_adequacy: L3 before/after（同一 case 改前/改后对比，覆盖 protected behavior）
成功判据: 边界保留 + 无回归 + delta 记录 → 达成
```

## 27.7 这个样板演示了什么

- 本例只实施证据就绪的 task-pack 指引。模式矩阵和入口描述留待各自的反例与验证。
- 40 行重复说明换成 4 行 CLI 交接指引，行数可以直接比较。宿主实际节省的输入量需要另外测量。
- 对影响出口的引用检查触发与退路，普通示例就近指引。
- 收益分级 + 地图≠疆域：line-count 是 confirmed，token 收益标 contingent、按宿主报，not-run 归 hypothesis。
- gate 出口：fresh-source eval 通过才允许删 spine 承重文本。
