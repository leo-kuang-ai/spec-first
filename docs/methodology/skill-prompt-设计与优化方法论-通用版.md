# Skill Prompt 设计与优化方法论 · 通用版（host / 项目中立）

> **这是什么：** 一套**不依赖任何具体项目/CLI**的 Agent Skill 设计与优化方法论。它只假设
> Agent Skills 标准本身：一个 skill = `SKILL.md`（frontmatter `name`+`description`）+ 可选
> `references/` 与 `scripts/`；**宿主拥有发现与路由**，正文与 references 支持渐进披露。
> 任何用 Claude Code / Codex / 兼容宿主的 skill 体系都可直接套用。
>
> 本文提取可跨项目复用的设计方法。用于自己的项目时，在 §8、§21 核对宿主约束、项目授权与验收依据。在 spec-first 项目中，入口、投射和执行合同以项目版为准。[spec-first 的 Skill 设计与优化方法论](./skill-prompt-设计与优化方法论-v2.md)
>
> **覆盖三件事：** 第一部分（§0–§10）优化既有 skill；第二部分（§11–§22）从零设计 skill；
> 第三部分（§23–§26）决策模型透镜；§27 端到端样板。
>
> **阅读导引：** 新写 skill → 先读第二部分再回第一部分核对边界；精简既有 skill → 读第一部分；
> 想看「照着做一遍」→ 跳 §27。

---

## 术语锚点（先读）

| 术语 | 含义 |
|---|---|
| **两轴成本** | 发现入口时实际呈现的索引，与执行任务时实际读取的正文和引用。两者均按目标宿主取证，见 §1.1。 |
| **四类正文模型** | 正文可分为工程边界、默认行为提醒、条件参考和冗余内容，见 §1.2。证据充分程度另按 §3 Step 5b 判断。 |
| **behavioral anchor** | 用来纠正特定错误路径的简短提醒。模型或任务变化时，根据同条件对照决定保留、改为选读或移除。 |
| **STOP trigger 四件套** | 当某个动作或声明依赖外置规则时，明确触发时机、必读内容、读取失败时的退路和验证用例，见 §2 原则 2。 |
| **fresh eval** | 在新上下文中提供当前版本的 Skill，观察给定输入下的行为。宿主能否自然命中入口、按需读取引用和完成现场任务，各有相应取证途径。 |
| **确定性下沉** | 把可确定性判定的校验（hash/结构/路径）交给工具（脚本/CLI/linter），prompt 只消费其结构化输出（如 `--json` + `reason_code`），不用 prose 复述规则。见 §2 原则 3。 |
| **loader 探针** | 只读查明「本宿主如何加载 references（eager-inline / lazy / 字面文本）」的前置调查，决定哪些下沉真省 token。见 §8/§2 原则 8。 |
| **premise baseline** | 优化前用**已有**证据（历史运行日志/指标）建的一次性只读 before 快照，用于破解「无法自证价值」。见 §2 原则 7。 |
| **reason_code 注册表** | 本文提供示例码；落项目时由项目适配层指定最终 registry owner。证据等级（confirmed/contingent/hypothesis）与 outcome 状态不要混成 reason_code。见 §7.1/§8。 |

---

## 0. 一句话结论

好的 Skill 在相关决策发生时提供执行者所需的项目约定、权限和验收依据。判断是否值得保留一段指导，先看它能否减少关键行为漏检、错误完成声明或返工，再看上下文和维护成本。

---

## 1. 两个心智模型

### 1.1 两轴成本模型：Activation index vs Active body

| | Activation index（description 轴） | Active body（正文轴） |
|---|---|---|
| 载体 | 宿主呈现的名称、描述、路径或显式入口 | 实际读取的 `SKILL.md` 正文与引用 |
| 计量时机 | 观察目标宿主何时提供发现信息、提供了哪些字段 | 观察任务何时读取正文、展开或跳过了哪些引用 |
| 影响 | 占用相应上下文，影响入口能否被找到 | 影响留给代码、证据和用户材料的空间 |
| 优化手法 | description 路由器化（trigger + exclude + 定位），压缩把功能说明写进描述的 offender | 渐进披露（body → references）、确定性下沉、删冗余 |
| 归属边界 | 项目维护发现信息，宿主控制呈现和路由 | 项目维护正文与引用，实际加载由宿主与调用路径决定 |

**教训：** 两轴触及的范围、影响面、验证方式都不同。塞进同一次优化会让收益无法分开报告、失败难归因。**正交维度应拆成独立单元/独立批次。**

### 1.2 四类正文判断模型

对正文每一段先分类再决定去留：

- **L1 contract/gate（spine，保留）：** workflow contract 摘要、热路径步骤骨架、Reference Trigger Map、**hard boundaries**（写删/验证/交接/不可逆动作纪律、脚本安全/信任边界）。每次触发都必须在场。
- **L1 behavioral anchor** 针对已观察到的错误，先试一句能改变行为的提醒。按 §11 比较有无指导的结果，再决定是否随入口加载。
- **L2（条件参考）** 将只在某种任务下使用的方法、例子或模板放在适用位置。动作依赖的规则按 §2 原则 2 设置触发与退路。
- **L3（删）：** 背景叙事、通用建议、重复原则、过期细节、冗余例子。删后不得造成步骤/契约/边界缺失。

分类拿不准时，先找受影响的动作和可能漏掉的检查。关键规则暂留原位，一般提醒可通过有无指导的同条件对照检验。

---

## 2. 九条可迁移原则

> **本节是本方法论的 single source of truth（SSOT）。** §5/§6/§7/§10/§22 都是它面向不同消费者的**派生视图**；冲突以本节为准。改规则先改这里，再更新派生视图。

### 原则 1 — 边界保全优先于体量下降
让执行者在相关动作前取得授权、验证声明、交接及脚本安全规则。项目含生成投射或长期知识时，同样守住来源与晋级边界。默认提醒的取舍按 §1.2 与 §11 判断。行数用于观察维护成本，出口的证据义务见 §7。

### 原则 2 — STOP trigger 是承重契约文本，不是普通指针
普通示例和方法参考写清适用情景即可。若外置规则关系到某个动作或声明能否继续，正文应让执行者及时读到规则。用以下四项确定该依赖。

- `trigger_condition`：具体到可测试的触发时机（`STOP. Before X, read references/Y.md`）。
- `must_read`：强指令，非「if applicable」软措辞。
- `fallback_if_unread`：未读时的安全降级。
- `eval_case`：至少一个触发场景 + 一个不触发场景。

四件套**全填**的最小样例（勿只写字段名）：

```
trigger_condition: STOP. Before dispatching any reviewer, read references/mode-rules.md.
must_read:          dispatch 前必须读（非 "if applicable"）。
fallback_if_unread: 未读到 mode-rules 时暂停委派，继续可独立完成的已授权取证。
eval_case:          触发=「review this PR」应读；不触发=「解释这段代码」不应读。
```

静态检查确认入口与引用可达。注入当前材料的 fresh eval 观察模型在材料可见时如何选择。要验证自然读取，用目标入口发起任务，查看相应读取记录、后续动作和产物。

### 原则 3 — 确定性下沉：消费工具输出，而不是用 prose 复述
若 prompt 用自然语言重述一段**工具已确定性执行**的逻辑（hash/结构/路径校验），这是把工具职责写回 prompt。正确做法：让 prompt 运行你的校验工具（`<validator> --json`），只在其「通过」信号为真时进入语义判断，失败按 `reason_code` 停止并交还结果。**工具强制确定性不变量、准备事实；LLM 判断这层地板之上的语义充分性。** 红线：不让工具裁决语义，不让 prompt 伪造确定性。

### 原则 4 — 收益可信度分级：confirmed / contingent / hypothesis
- **confirmed**（`wc -l` 行数、结构 delta）→ 直接作为经济性指标。
- **contingent**（activation-token 节省，取决于宿主是否惰性加载 references）→ 标 `contingent-on-loader-behavior`，**按宿主分别记录**，注明验证路径。
- **hypothesis**（质量/成功率改善）→ 标待验证、给采集路径、**不计入本轮验收**。

反模式：把 line-count delta 冒充 token 收益；把 contingent 写成 confirmed；用单一数字掩盖 per-host 差异。

### 原则 5 — 宿主 primitive 不重建
skill 发现、域索引、语义路由、懒加载、skill 联邦——都是**宿主拥有**的 primitive，正在商品化。你只拥有 description 文本、body、references（及可选的 runtime 投射）。**明确拒绝**自建这些能力；价值上移到宿主不拥有的层：证据/验证闭环、source 纪律、治理外显。

### 原则 6 — Gate 出口，不 gate 思考
执行改动前按当前委托核对目标、写入位置和重要后果。只读委托可交付发现和预览。新增引用、移动规则、修改生成器都属于写入。可逆性关系到试验与回退成本。在已有授权内推进，新增副作用只核对新增部分。

迁移承重规则前，验证依赖它的动作在原位置移除后仍能及时取得边界。证据不足时保留现行规则，交付候选和验证缺口。声明完成按实际验收证据限定范围。宿主缺少阻断机制时，注明哪些验证或交接要求依靠执行者遵约及原因。

### 原则 7 — 证据先行，警惕「自我封闭」
区分**已证实前提**（体量/重复/超上限，可复核 → confirmed）与**待验证前提**（膨胀→质量下降的因果链，常是推测 → hypothesis）。**自我封闭反模式**：把成功判据收窄到「无回归」、又把唯一能证伪价值的测量层 defer 掉——它无法证明自己值得做。破解：用已有证据建 premise baseline（零改动 before 快照），并给 deferred 验证一个 **committed trigger**（明确「什么条件下从 hypothesis 变 confirmed」）。

### 原则 8 — 只读探针前置
若收益取决于尚未查明的加载方式，先用授权范围内的只读记录或探针核实该宿主实际呈现的输入。受限读取和外发各自按现有授权检查。取不到相应记录时，将成本结论保留为有条件推断。

### 原则 9 — Source 纪律（若有 runtime 投射，则条件适用）
**若**你的 skill 从 source 编译/投射到 runtime mirror（多宿主生成目录），则：永远改 source，不手改 generated mirror；需要刷新用你项目的再生成命令；移动 references 时用再生成器能处理的路径形式；投射验证只观察生成结果，不手改 mirror 制造通过。**若**你的 skill 只有单一 source、无投射层，本原则退化为「就地编辑 + 版本控制」，无需 mirror 纪律。

---

## 3. 可复用作业流程（Playbook）

按要改变的行为和需要验证的结论选用相应步骤。影响公共入口时需要覆盖发现与消费过程。修正单个路径时先检查该链接及依赖它的动作。

**先问「该不该优化」（对活动本身用奥卡姆）：** 一个已单一职责、行数不大（<300 行为 advisory 经验参考，非硬阈值）、无跨 skill 重复、无治理债的 skill，不必为「更短」而动它。优化是还债，不是刷指标。

### Step 0 — 建立 baseline 与 Evidence Matrix
- **Body baseline** 记录 `SKILL.md` 体量、引用清单，以及关键动作依赖哪些规则、从何处读取。
- **Index baseline：** `description` 字符/词/估算 token、是否有 exclude intent、与相邻 skill 的重叠词。
- baseline 无法完整建立时记 `baseline_degraded:<reason>`，不阻断，但 closeout 必须暴露。
- 候选较多时，按场景记录改动位置、保护的行为、现有证据与缺失反例。示例字段 `implementation_permission（blocked|candidate|ready）` 只记录证据就绪度。编辑权限依原则 6 回源核对。

### Step 1 — 内容分类
按 §1.2 给候选段落分类。保留与关键动作相关的规则，单独标出需要比较效果的行为提醒。发现入口的文案单列。

### Step 2 — 识别确定性下沉候选（原则 3）
找出「用 prose 复述工具已确定性执行的逻辑」的段落，标为工具-handoff 候选。确认工具已输出执行者真正需要的字段，否则不新增工具。

### Step 3 — 前置只读探针（原则 8，按需）
若收益依赖未查明的宿主/runtime 事实（loader 行为、投射面），先做只读探针产出 per-host 事实表，供 Step 4 决策。

### Step 4 — 执行重排
- 将 L2 放到 `references/`，给出适用场景。影响出口的引用按原则 2 验证触发与退路。
- L3 → 删除（确认无边界损失）。
- 确定性下沉候选 → 改为消费工具输出 + `reason_code`。
- 迁移承重文本时，依原则 6 核对授权和新位置的可达性。

### Step 5 — 验证（静态形状 + 行为 + 投射）
- **静态测试：** prompt shape（trigger map 存在、每个 moved reference 被命名、无 stale eager include、无手改 mirror 指令）+（若有投射）path rewrite。脚本只证结构与覆盖。
- 改变指导时，用 fresh eval 观察受影响的任务行为，或用独立只读审查核对语义。分别记录执行方式、范围与缺口。声称宿主会自然选中入口、读到规则时，还需该执行路径的记录。验证缺失时保留承重规则。
- **投射验证（若有）：** 只经再生成命令观察，不手改 mirror。

### Step 5b — 证据分级（adequacy）与反例优先
按最高可证明等级声明收益：

| 等级 | 含义 | 允许声明 |
|---|---|---|
| L0 none | 无对应 case | 不足以改承重内容 |
| L1 structural | 只证结构（字段/trigger/path）存在 | 低风险 prose 调整；不能声明行为等价 |
| L2 semantic sample | 在指定输入中观察模型行为，或对来源做人工语义复核，写明实际方法 | 只支持相应样本与方法覆盖的判断 |
| L3 before/after | 同一 case 改前后对比、覆盖 protected behavior | 声明该样本范围内未退化 |
| L4 production evidence | 有具名真实任务和实际运行结果 | 在对应范围判断现场结果，比较收益还需可比基线 |

**Negative eval 优先于 happy path：** 精简最容易静默破坏的是误触发、漏触发、边界丢失、未读 reference——这些反例比正常路径更该先覆盖。

### Step 6 — 诚实 closeout
报告：exact line-count delta（confirmed）·按宿主的 context-room delta（contingent）·trigger/eval/static-test 结果·fresh eval / 投射 smoke 结果或 degraded reason·created references 清单 + 有意保留的 load-bearing text·before baseline 引用·成功判据（边界保留 + 无回归 + delta 记录）·deferred 项及 committed trigger·全部 reason_code。

可复制模板如下。它是 Markdown outcome bundle，不是新 schema；若项目已有 closeout/validation owner，复用那个 owner：

```markdown
## Outcome Bundle

- baseline_ref: <source read / existing run evidence / premise baseline path>
- evidence_matrix:
  - scenario: <scenario>
    skill: <skill>
    candidate: <body/index/reference/script change>
    implementation_permission: ready|candidate|blocked
    existing_eval_refs: <paths or none>
    missing_negative_cases: <cases or none>
- changed_surfaces: <SKILL.md / references / scripts / eval fixtures / tests>
- line_count_delta: <before -> after> [confirmed]
- context_room_delta_by_host:
  - <host>: <delta or none> [confirmed|contingent|hypothesis, reason]
- verification:
  - static_tests: <command + result>
  - fresh_eval: <result or eval_not_run:<reason>>
  - negative_eval_cases: <false trigger / missed trigger / unread reference / degraded closeout / script safety>
  - eval_adequacy: L0|L1|L2|L3|L4
- boundary_result: <write/delete, verification, handoff, irreversible action, script safety preserved?>
- references_created_or_kept: <paths + usage, required triggers where applicable>
- scripts_changed: <paths + safety posture, or none>
- success_gate: pass|failed|degraded, <reason_code>
- deferred_follow_up: <owner / trigger / re-evaluation condition>
```

---

## 4. Pilot 与 rollout 纪律

- **先做一个 evidence-ready 单点 pilot：** 只选矩阵中 `implementation_permission: ready` 的一个候选，跑通完整闭环；通过后再选第二个代表性 skill 验证可迁移，再考虑批量 rollout。
- **批量 rollout 是 outcome-gated：** 只有 pilot closeout 产出可信 outcome 后才推广；证据不足以 `rollout_blocked_pending_evidence` 收尾。
- **拆分要拆干净：** 正交维度拆到独立批次时，检查是否共享同一批文件写入权（同一 rubric、同一 eval glob）。若共享，显式约定文件归属 + 落地顺序 + 命名隔离，否则并行会互相覆盖。

---

## 5. 反模式清单

> 派生视图：§2 的「反面」快查，冲突以 §2 为准。

- ❌ 一次性机械压缩所有 skill（churn 最大化、regression 难归因）。
- ❌ 自动 LLM 压缩（省 token 但不能证明边界保全）。
- ❌ 为「优化」新增 schema/contract（优先扩展现有 owner）。
- ❌ 把行数/token 当 hard gate，为凑预算删 load-bearing text。
- ❌ 把 hard boundary 删除或只藏进 reference 而 spine 无 trigger。
- ❌ 把 line-count 冒充 token 收益；把 contingent 写成 confirmed。
- ❌ 混淆 index 与 body 两轴收益。
- ❌ 自建宿主级发现/路由/联邦。
- ❌ 只凭「reference 存在」判断成功（真失败点是 trigger failure）。
- ❌ 自我封闭 pilot（把唯一能证伪的测量 defer 掉且无 committed trigger）。
- ❌ 手改 generated mirror 作为修复/验证。
- ❌ 为凑 description 长度砍掉相邻 skill 的 exclude intent（误触发比漏触发更伤）。

---

## 6. 阻断条件

> 派生视图：§2 + §7 的硬性出口，冲突以 §2/§7 为准。

- 缺 baseline 且未记 degraded reason。
- 依赖外置规则的动作在执行前无法找到或读取该规则。
- hard boundary 被删或只藏入 reference。
- 撤下仍保护目标行为的默认提醒，却缺少能识别该错误的对照。
- 脚本试图裁决自然语言语义（路由/质量/finding 成立性）。
- 承重文本的新位置尚未验证，或任务未授权相应写入。
- 脚本会写删、联网、处理 secret/PII 或调用外部命令，但无最小权限、preview/confirm、dry-run/validate 或失败降级说明。
- 手改 generated mirror 作为修复/验证。
- 缺少所声称的行为验证，或收口遗漏尚未执行的必要检查及原因。

---

## 7. 指标 vs Gate

| 类别 | 项 | 用途 |
|---|---|---|
| 经济性指标（advisory） | line-count / context-room / description token delta | 记录、观察趋势；**永不**单独作为 gate |
| 可机械验证的条件 | 关键引用可达、聚焦测试结果、适用宿主的投射及路径处理 | 工具提供事实。只有能证实失败会阻断相应出口时才记为硬门禁 |
| 语义验收 | 承诺的行为是否实现，工程质量是否满足项目要求，未验证项是否影响交付 | 审查者依据规格、实际动作与产物作出判断，注明覆盖范围 |

成本改善需要对应测量。质量结论只覆盖实际验证的行为、宿主和任务。

### 7.1 reason_code / status 注册表（示例，按项目补全）

本节只给本文示例 reason_code 与 status tag；落项目时，§8 必须指定最终 registry owner，并说明项目内其他 workflow / CLI / checker 的码是否归同一 owner。证据等级（`confirmed` / `contingent` / `hypothesis`）和 outcome 状态（`not-run` / `failed` / `degraded`）不属于本表，除非项目 owner 明确把它们注册为状态枚举。

| code / tag | 类型 | 触发条件 | 处置 |
|---|---|---|---|
| `baseline_degraded:<reason>` | reason_code | baseline 无法完整建立 | 不阻断，closeout 暴露 |
| `eval_not_run:<reason>` | reason_code | 缺少所需的行为验证 | 记录缺口并保留依赖它的承重规则。其他动作按现有授权与证据判断 |
| `loader_unverified:<host>` | reason_code | 某宿主 loader 行为无法只读证明 | 该宿主对应 entry 保持显式 |
| `rollout_blocked_pending_evidence` | reason_code | pilot 证据不足 | 不进入批量推广 |
| `contingent-on-loader-behavior` | status tag | 收益取决于宿主惰性加载 | 按宿主分别记录，未证不写 confirmed |

---

## 8. 项目适配层（落地时替换为你项目的等价机制）

本方法论的通用内核（§0–§7、第二/三部分）项目中立。以下几点**依赖你项目**，需替换填充：

- **确定性工具（原则 3）：** 你的校验 CLI/脚本/linter 及其 `--json` 输出契约（对应「`<validator> --json` + `reason_code`」）。
- **host 约束来源：** 目标宿主的 skill `name` / `description` / reference / scripts 约束、官方文档链接与 `last_verified`；与本文示例冲突时，以目标宿主当前文档为准。
- **reason_code owner：** 项目内降级/阻断码的最终 registry 文档，及它与 evidence status、workflow outcome status 的边界。
- **脚本安全边界：** scripts 是否允许写删、联网、读 secret/PII、安装依赖或调用外部命令；需要的 preview、confirm、sandbox、dry-run、日志脱敏与失败降级规则。
- **runtime 投射（原则 9）：** 你的 skill 是否 source→runtime 投射；若是，填你的再生成命令与 mirror 路径纪律；若否，忽略 mirror 相关条目。
- 行为验证可选新实例注入或宿主自然入口，按要证明的结论选择。人工只读复核另行标注所用材料与结论范围。
- **质量/审查对齐：** 你项目已有的 skill 质量 rubric、审查方法、价值/风格基线（若有），本方法论是其「怎么改」的补充。
- **入口/命名治理：** 你的 skill 命名与公开入口规范、internal helper 是否暴露。

（spec-first 项目的这些适配已在 `skill-prompt-设计与优化方法论-v2.md` 填好，可作填充范例。）

---

## 9. 外部依据（advisory）

主依据：Anthropic 官方 [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)、[Equipping agents with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)、OpenAI Codex [Agent Skills](https://developers.openai.com/codex/skills) 与 [AGENTS.md 指南](https://developers.openai.com/codex/guides/agents-md)。仅作 advisory：

- 资料提供了 metadata、正文、按需资源三层的组织建议。实际呈现方式由目标宿主与调用路径决定。正文篇幅、引用深度、长文目录可按读者寻路和维护成本调整。
- description 是发现元数据：第三人称、含 what+when+触发词、主流宿主常见上限为 1024 字符；name 常见建议为动名词、≤64 字符、禁保留字。具体限制以目标宿主最新文档为准。
- 设计纪律：先建 eval 再写正文；自由度匹配任务脆弱性；只加模型不知道的、术语一致、避免时效信息与过多选项；脚本 solve-don't-punt、无 voodoo constants、plan-validate-execute。
- 单体化（全塞进一个长 `SKILL.md`）是最常见失败；用 Author/User 双实例迭代、跨模型测试，而非主观「读起来更好」。

**刷新规则：** `last_verified: 2026-07-07`。宿主加载机制/description 限制/reference 读取行为变化时须重新核对，不把历史外部资料当作当前 runtime contract。（本章为改写摘要，已按许可要求改写。）

---

## 10. 速查（优化 TL;DR checklist）

> 派生视图：§0–§9 的快查；权威定义在对应章节。

- [ ] 先判断「该不该优化」——无真实债就不动
- [ ] 建 baseline（body 行数/references/triggers；index description token/exclude）+ Evidence Matrix（标 `implementation_permission`）
- [ ] 将工程边界、默认提醒、选读资料和可删内容分开，分别观察发现与执行成本
- [ ] prose 复述工具的段落 → 改消费工具 `--json` + reason_code
- [ ] 收益依赖未知事实 → 先做只读探针（per-host）
- [ ] 关键动作能及时取得所依赖的规则，普通参考标清适用情景（§2 原则 2）
- [ ] 迁移规则已核实写入授权、新位置的触发与读取失败时的退路
- [ ] 按声称的结果给出静态、行为或现场证据，标注覆盖的反例与限制
- [ ] 收益按 confirmed/contingent/hypothesis 分级、按宿主报告
- [ ] closeout 诚实：delta + degraded reason_code + deferred 项的 committed trigger
- [ ] 项目适配层已声明 host 约束来源、reason_code owner 与脚本安全边界
- [ ] 未自建宿主 primitive；（若有投射）未手改 mirror；已记录变更

---

# 第二部分 · 设计方法论：从零写好一个 skill

> 前十节讲「改好既有 skill」；本部分讲「从零设计」。二者互补：**设计决定上限，优化只是把设计欠的债还回来。** 一个 evaluation-driven、单一职责、信息架构清晰的 skill 从一开始就不需要大规模瘦身。本部分基于 Anthropic/Codex 官方 authoring best practices。

## 11. Evaluation-driven：先写 eval，再写正文
先从已确认的任务约定提取接收方能观察到的结果，再给出一个表面合理却违反约定的结果。检查评分方法能否区分两者。例如，遇到未决的访问规则时，两份答复都向负责人提问。若其中一份已把规格交给实现，仅数问号就会漏掉这次过早交接。应检查最终规格状态和实际交接动作，再用规则已经明确的输入检查是否多问了一次。

比较有无某段指导时，保持模型、宿主、任务、工具、权限、资源预算和验收依据一致。样本选择取决于受保护行为和已知反例。先比较漏检、错误完成声明、返工，再看时间与上下文成本。只有部分场景获益的指导可以按需读取。拟改为默认时，用未参与调优的代表性任务复核。模型、宿主或任务约定变化时，重验受影响的判断。

## 12. 单一职责 + 紧扉边界（trigger / non-trigger）
以用户委托的产物定义入口，说明谁来接收、怎样算完成、与哪个相邻请求容易混淆。交付一项变更和编排多项变更都可以构成清晰的职责。澄清、领域建模、测试、审查等方法可以由多个阶段复用。按消费者选择短提示、条件引用或独立入口。

需要分工或跨会话时，按能独立检查的行为划分工作。让新接手者从项目规格或任务中找到领域术语、已定行为及理由、阻塞依赖、未决项和验收依据。

## 13. Frontmatter 设计：name 与 description
`name` 和 `description` 为入口发现提供线索。核对目标宿主实际展示的字段、显式命令和自然语言路由，判断哪些文案能改变入口选择。

下表是 Claude/Codex 兼容 skill 生态中的主流约束摘要，**不是跨所有宿主的永久硬规范**。落项目时按 §8 填 `host_constraints_ref` 与 `last_verified`；若目标宿主最新文档不同，以目标宿主为准。

| 字段 | 主流宿主约束 | 写法要点 |
|---|---|---|
| `name` | ≤64 字符，仅小写字母/数字/连字符，禁保留字，禁 XML | 建议**动名词**（`processing-pdfs`）；避免 `helper`/`utils`/`tools` 空词 |
| `description` | 常见上限为 1024 字符，具体约束按目标宿主核对 | 说明产物、适用场景及易混淆请求，采用宿主建议的人称 |

**description 是路由器，不是说明书：** 收敛为「trigger + exclude + 一句定位」三段各自最短，功能说明/案例留给正文；不为凑长度砍掉相邻 skill 的 exclude intent。

## 14. 自由度设计（Degrees of freedom）
按任务的**脆弱性与可变性**匹配指令具体程度：

| 自由度 | 何时用 | 形式 |
|---|---|---|
| 高（多路都通） | 多解法有效、依赖上下文 | 文字化启发式步骤 |
| 中（有偏好路径） | 有推荐 pattern、允许变体 | 带参数的伪代码/模板 |
| 低（悬崖窄桥） | 操作脆弱、必须一致/按序 | 精确脚本，禁改命令/加 flag → **确定性下沉**（§2 原则 3） |

要点：把确定性操作交给低自由度脚本，把语义判断留给高自由度文字。

## 15. 正文信息架构（Progressive disclosure by design）
把 `SKILL.md` 当「目录页」，指向按需加载的详情：
- 正文接近宿主或项目的建议篇幅时，检查哪些内容只在少数任务里需要。
- 关键引用优先从决策位置直达。较长的参考资料使用短目录或小节锚点，便于接手者查找。
- **按 domain 组织** references，让某类任务只加载相关部分。
- 按使用场景外置条件细节。规则关系到具体出口时按 §2 原则 2 确保可达。

## 16. Workflow、feedback loop 与 checklist 模式
有先后依赖的工作标明前提。作者可用清单自检，检查实现是否满足约定时应从使用者或下游能观察到的结果取证，覆盖能揭露错误实现的边界输入。

独立审查分别回答两件事。承诺的行为是否兑现？实现是否满足安全、测试、可维护性等工程要求？用两项结论和实际运行结果说明已满足的部分及剩余缺口。

## 17. 三个高频正文模式
- **Template：** 给输出格式模板，严格度按需（严格用 `ALWAYS use this exact template`，灵活给「默认 + 可调」）。
- **Examples：** 输出质量依赖示例时，给**输入/输出对**，比纯描述更能传达风格与颗粒度。
- **Conditional workflow：** 用决策点分流；分支大时推到独立文件按任务读。

## 18. 内容卫生（Concise by design）
信条：**上下文窗口是公共品，默认模型已经很聪明。** 每段自问「模型真不知道吗？值它占的 token 吗？」
- 优先补充影响决策的领域术语、项目规则及案例。通用提醒是否值得占用入口，由 §11 的对照判断。
- **术语一致**：一个概念一个词。
- **不写时效性信息**：用可折叠「Old patterns / deprecated」承载历史。
- **不堆选项**：给一个默认 + 一个逃生出口。

## 19. 脚本设计（若 skill 含可执行代码）
- **Solve, don't punt：** 脚本自己处理错误，而非抛错让模型现场猜。
- **无 voodoo constants：** 每个配置值自解释（`REQUEST_TIMEOUT = 30 # 慢连接留余量`）。
- **优先 utility 脚本**供**执行**（省 token、可靠、一致），明确标「执行」还是「参考阅读」。
- **plan-validate-execute：** 高风险/批量操作先产结构化 plan → 校验 → 执行 → 验证（可验证中间产物）。

### 19.1 脚本安全边界（scripts 是能力也是信任边界）
只要 skill 带 scripts，就把脚本安全当 L1 gate，而不是实现细节：

- **来源与依赖：** 脚本应随 skill/source 版本控制；外部依赖要固定来源和版本，避免运行时随意安装或下载。
- **权限与副作用：** 写删文件、联网、执行外部命令、读取 secret/PII、修改宿主 runtime 都必须显式声明触发条件、preview/dry-run、确认点与失败降级。
- **输入与输出：** 校验输入路径/格式，拒绝越界路径；输出结构化事实与 reason_code，不把语义判断硬编码进脚本。
- **日志与脱敏：** 错误信息要可诊断，但默认不打印 token、密钥、个人信息或完整敏感路径。
- **可恢复性：** 高风险脚本优先 plan → validate → execute；失败时返回可恢复状态，不让模型靠猜测继续。

## 20. 迭代与观察（Author / User 双实例）
- 作者迭代文本，新的执行上下文在指定任务上试用，记录它实际做了什么。
- **观察四个信号**：意外探索路径（结构不直觉）、错过链接（指针不显眼）、过度依赖某文件（该内容也许该进正文）、从不访问某文件（多余或信号太弱）。
- **跨模型测试**：对强模型刚好的，可能对快模型不够。
- 验证文本变化时绑定当前 source 版本。验证入口发现与条件读取时，另用自然入口的读取和动作记录。

## 21. 项目适配层锚点（指针）
设计期还需满足你项目的治理约束——这些**依赖项目**，见 **§8 项目适配层**：host 约束来源、reason_code owner、确定性工具契约、脚本安全边界、runtime 投射纪律（若有）、fresh eval 手段、质量/审查对齐、入口/命名治理。通用内核（§1–§7、§11–§20）不依赖它们。

## 22. 设计 checklist

> 派生视图：§11–§21 的快查，权威定义在对应章节。

**发现与边界**
- [ ] `name` 和 `description` 满足目标宿主及项目的格式规范，记录适用版本
- [ ] 描述给出交付物、触发场景和容易混淆的相邻请求
- [ ] 单一职责，should-trigger / should-not-trigger 清晰

**信息架构**
- [ ] 正文满足适用预算，从使用位置能找到相关参考与长文小节
- [ ] 工程边界在生效前可达，默认提醒有对照依据，条件参考按实际用途引导读取
- [ ] 自由度与任务脆弱性匹配

**内容质量**
- [ ] 提供做决定所需的项目约定，统一术语，标清时效性来源
- [ ] 不堆选项，给默认 + 逃生出口；示例是具体 input/output 对
- [ ] 标明真实依赖，关键行为有可观察的验收及反例

**脚本（如有）**
- [ ] solve don't punt；无 voodoo constants；utility 脚本标明执行/参考；plan-validate-execute
- [ ] 脚本安全边界明确：依赖固定、输入校验、最小权限、preview/dry-run、日志脱敏、失败可恢复

**验证与治理**
- [ ] 评测能区分符合约定和违反约定的结果，覆盖关键风险，记录比较基线与证据范围
- [ ] 改默认指导前用预留任务复核，按所声称的模型、宿主和调用路径取证
- [ ] 项目适配层（§8）约束满足；（若有投射）未手改 mirror；已记录变更

---

# 第三部分 · 决策模型透镜

> 只取能锐化 **skill prompt 设计/优化**这一元活动的模型；选哪些进来本身就是对模型集合用**奥卡姆 + 帕累托**，不堆砌。

## 23. 核心透镜

| 思维模型 | 对 skill 设计/优化的启发 | 对应本文 | 一句话 |
|---|---|---|---|
| **古德哈特定律** | 指标一旦变目标就不再是好指标——把行数/token 当 hard gate，人就删承重文本去凑数。这是「行数是 advisory 非 gate」的根本理由。 | §0、§7 | 度量用来观察，不用来考核 |
| **地图不是疆域** | source ≠ 运行行为；结构测试通过 ≠ 行为等价；line-count ≠ token 收益。结构正确都要用现实校准。 | §2 原则 2/4、§5b | 别把 prompt 当成模型真实行为 |
| **奥卡姆剃刀** | 最少机制覆盖真实需求：不新增 schema、不堆选项、不做防御性冗余；能复用现有 owner 就不造新的。 | §5、§18、§21 | 简单不是简陋，是没有多余假设 |
| **帕累托 80/20** | 20% 内容（spine + hard boundary）承载 80% 价值；先 pilot 最重的少数 skill，不做全量机械瘦身。 | §4、§1.2 | 先啃最重、最承重的 |
| **边际效用递减** | 压到某点后，继续压的边际收益 < 引入 trigger failure 的风险；压缩要有停止条件。 | §2 原则 1、§7 | 最短不等于最优 |
| **二阶思维** | 如果某个动作依赖移出的规则，要验证执行者能在动作前读到它，读不到时能妥善停止该动作。 | §2 原则 2、§6 | 谁会受这次迁移影响？ |
| **第一性原理** | 设计先问「这个 skill 不可再拆的职责是什么」，从底层重建而非继承膨胀；区分 gate/anchor/条件细节/可删叙事。 | §11、§12、§1.2 | 从零设计你会怎么写 |
| **公地悲剧** | 上下文窗口是**公共品**；每个 skill 过度占用 context 就是公地悲剧。两轴成本 + index 治理是给公共资源设边界。 | §1.1、§18 | 你的 token 在和所有人抢座位 |
| **创造性破坏 / 商品化** | 宿主 primitive（发现/路由/懒加载）正在商品化；不重建，被替代的能力评估退役。 | §2 原则 5 | 别造宿主即将免费给的轮子 |
| **蝴蝶效应** | 一个 STOP trigger 的歧义、一处被砍的 exclude intent，会在多 agent 协作里放大成误路由/漏读。 | §2 原则 2、§12 | 小歧义会被系统放大 |

## 24. 安全与取舍透镜（防翻车）

| 模型 | 用法 | 对应本文 |
|---|---|---|
| **逆向 Inversion** | 不问「怎么让瘦身更好」，问「这次瘦身会怎样**静默搞坏**它」——主动构造失败场景。 | §5b、§6 |
| **事前验尸 Pre-mortem** | 交付前假设「它已失败」：哪条 hard boundary 下沉后没人读？哪个宿主 loader 其实不惰性？倒推补 gate。 | §3 Step 6、§6 |
| **MECE** | reference 拆分要**不重叠不遗漏**：按 domain 组织、避免同 glob/同文件多批次共写。 | §15、§4 |
| **约束理论 ToC** | 找真瓶颈：约束往往不是行数，而是 **trigger 可靠性 / 宿主 loader 行为**；优化瓶颈比压行数更有效。 | §2 原则 8 |
| **信息价值 VoI** | 优先获取又便宜又高价值的信息：premise baseline、loader 探针都是零改动却改变下游决策的高 VoI 动作，理应前置。 | §2 原则 7/8 |
| **Cynefin / 自由度** | 清晰确定 → 低自由度脚本；复杂涌现 → 高自由度启发式 + 探针试错。 | §14 |
| **复利 / 临界点** | pilot 沉淀的可复用 test/eval pattern 在 rollout 复利；index 税随 skill 数增长会越阈值，治理不能等「危险了」才做。 | §4、§1.1 |
| **回归均值 / 大数定律** | 一次 fresh eval 通过 ≠ 行为稳定；别用单次好结果宣称等价，必要时多样本/跨模型复核。 | §5b、§20 |

## 25. 组合用法

设计新 Skill 时，从要交给用户的产物和可能发生的错误出发。先做能辨别这个错误的检查，再比较模型在有无方法指导时如何完成任务。

精简既有 Skill 时，优先调查有误路由、漏读或返工记录的入口。把候选改动放回原始任务和容易出错的相邻任务中，看它影响了哪项决定、成本和边界。

## 26. 不引入的模型（保持克制）
对 **workflow 运行时**有价值、但对 **skill prompt 设计/优化**这一元活动不引入核心（对模型集合本身用奥卡姆）：
- **JTBD / RICE / Wardley / North Star / AARRR / 情景规划：** 产品需求与增长战略，属产品/roadmap 层。
- **社会认同：** 采纳信任信号，属发布/采纳层。
- **基准率 / 贝叶斯 / 竞争假设 ACH：** review/debug 的**运行时**证据推理，属那些 workflow。
- **六顶思考帽 / 艾森豪威尔 / OODA / RAPID：** 会议协作、时间管理、执行循环、权责，与 skill 文本设计正交。

判据：一个模型是否进本方法论，只看它是否直接锐化 **skill 的发现/边界/信息架构/自由度/收益分级/验证** 之一。

---

# §27 端到端样板：把方法走一遍长什么样

> **性质声明：** 以下是**代表性 composite 示例**，演示流程，**不是对任何真实 skill 的断言**。真实优化必须按 §3 Step 0 重新读源建 baseline。

## 27.1 场景
虚构执行型 skill `shipping-widgets`，`SKILL.md` 约 600 行：校验规则用 40 行 prose 复述、mode 矩阵与大输出模板常驻正文、混入「什么是 CI/CD」式背景叙事、description 128 词把功能说明写进去了。

## 27.2 Step 0 baseline（confirmed）
```
body: 600 行；references/ 已存在 1 个，但正文仍全量承载
index: description 128 词 / ~190 token；无 exclude intent；与相邻 skill 有 3 个重叠触发词
```

Evidence Matrix（示例，真实执行必须读当前 source/eval 后重建）：

| scenario | skill surface | candidate | existing_eval_refs | missing_negative_cases | implementation_permission |
|---|---|---|---|---|---|
| intake validation | Active body | 校验 prose → `<your-validator> --json` handoff + reference | 假设已有正常、校验失败及未读规则的用例，并有 `tests/validator-contract.test.*` | 本次保护的行为已有相应反例 | ready |
| reviewer dispatch | Active body | mode 矩阵 → `references/mode-rules.md` | `evals/dispatch-happy-path.json` | 普通解释请求不应触发 dispatch；reference 未读时不得产生副作用 | candidate |
| route discovery | Activation index | description 128 词 → trigger/exclude/定位 | none | 与相邻 skill 误触发；规划/审查意图不应触发执行 skill | blocked |

## 27.3 Step 1 分类（节选）
| 段落 | 分类 | 依据 |
|---|---|---|
| 校验规则 40 行 prose | 确定性下沉候选 | 工具已确定性执行（原则 3） |
| 写删/验证/交接边界 | L1 gate | 承重墙 |
| "Stay inside the validated input boundary; finish only from observed verification." | L1 behavioral anchor | 非 hard gate，但删除后更容易扩大 scope 或伪造完成；压短保留 |
| mode 矩阵、大输出模板 | L2 | 只在特定 mode 需要 |
| 「CI/CD 是什么」等 2 段 | L3 | 删了无行为损失 |

## 27.4 Step 2–4 重排（good vs bad）

**确定性下沉——40 行 prose 换成工具 handoff：**
```
STOP. When input is a task pack, run `<your-validator> validate <path> --json`
before creating tasks. Proceed only if it passes; else stop and route by reason_code.
Do not re-narrate the hash/structure rules here.
```

**STOP trigger good vs bad：**
| | 写法 | 问题 |
|---|---|---|
| ❌ bad | `更多细节见 references/mode-rules.md` | 无触发时机、软措辞 → trigger failure |
| ✅ good | `STOP. Before dispatching any reviewer, read references/mode-rules.md.` 读不到时暂停委派，继续已授权的独立分析 | 委派请求应在动作前读取，代码解释请求可直接作答 |

**Body-L1 behavioral anchor 压短但不删除：**

```markdown
Before:
"When executing from a validated input, avoid drifting into adjacent work. Do not
declare completion until the relevant verification evidence has actually been
observed."

After:
"Stay inside the validated input boundary; finish only from observed verification."
```

**description good vs bad：**
```
❌ bad（功能说明）: "This skill helps you ship widgets. It can validate, detect modes,
   produce output, handle branches, and much more. Use whenever ..."
✅ good（trigger+exclude+定位）: "Execute a validated widget-shipping task pack in-repo.
   Trigger on 'ship widgets'. Exclude planning and code review (route elsewhere)."
```

## 27.5 Step 3 loader 探针（contingent 收益前置）
假设宿主 A 会展开引用，宿主 B 只显示字面路径。若要判断两者各省了多少输入，需要比较各自在相同任务中实际收到的内容。仅有静态体量时，保留成本待验证状态。

## 27.6 Step 5–6 验证与 closeout（诚实分级）
```
line-count: 假设本次只把 40 行校验说明改为 4 行，正文 600 → 564 行
context-room: 宿主 A / B 仅有加载方式示例，未测量 token 差值 [contingent]
质量/成功率改善                                          [hypothesis，待运行证据]
Evidence Matrix: 只实施 implementation_permission=ready 的 validation candidate；dispatch candidate 延后补 negative eval；description blocked 不动
边界: 写删、验证、交接规则在主入口可达                    [结构检查]
引用: 输入校验前有必读规则，读取失败时停止创建任务         [结构检查]
fresh eval: 在给定输入里观察到接受有效输入或停在失败出口    [样本内行为]
反例: 校验失败或缺必读规则时均未创建任务。委派入口另行评估
eval_adequacy: L3 before/after（同一 case 改前/改后对比，覆盖 protected behavior）
样例结论: 在所测输入中保留了校验行为，自然入口命中和现场收益待验证
```

## 27.7 演示了什么
- 本轮样例只重写证据就绪的校验说明，另保留模式矩阵和入口描述的取证缺口。
- 确定性下沉：40 行 → 4 行 handoff。
- 输入校验依赖的规则在创建任务前可达，普通示例按阅读需要定位。
- 收益分级 + 地图≠疆域：line-count 是 confirmed，token 收益标 contingent、按宿主报，质量归 hypothesis。
- 在任务授权范围内迁移规则，使用对应消费路径的验证判断能否移除原位置的文本。
