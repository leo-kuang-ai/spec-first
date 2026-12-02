---
title: "spec-first 核心研发流程与 Skill 交接优化 - Plan"
type: refactor
date: 2026-11-27
status: active
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# spec-first 核心研发流程与 Skill 交接优化 - Plan

## Goal Capsule

### 北极星目标

把 `spec-first` 的核心研发 Skill 从**“用长提示词管住模型每一步”**，升级为**“放手让强模型自主执行，同时用最少的关键约束守住高质量、可核验交付”**的工程体系。

### 三个必须同时成立的子目标（有先后次序）

1. **目标 A｜可信执行与高质量交付（底线目标，一票否决）**
   - **意图不失真**：原始业务规则、关键边界和“谁有决定权”在 `PRD → 文审 → Plan → Tasks → Work → Review → LFG` 交接中不被软化、不上下游一起抄错。
   - **可观察反馈环境**：每个关键业务承诺都绑定能区分正确与错误实现的观察入口（可复算、可打红），按证据逐步扩大 Agent 自主执行范围。
   - **交付不虚报**：能清晰区分“草稿可保存 / 测试全绿 / 业务承诺可交付”，不早停、不越权、不用旧结果冒充最终代码。
2. **目标 B｜释放强模型能力、去掉多余提示词束缚（效率目标，不破目标 A 底线）**
   - **去过程控制**：删掉限制前沿模型发挥的微观步骤脚手架、老模型遗留的堆叠警告和重复通用教学，把调查路径、工具选择、实现与测试层级还给模型。
   - **降无效读量**：把低频分支和细则按明确触发条件下沉，交接材料够用时不强制深挖历史，解决单入口过长截断与必读路径膨胀，且不把省下的上下文转移成额外追问、回读或返工。
3. **目标 C｜环境自进化与前移纠偏（复利目标，来源于 Matt × Poteto 实践）**
   - **把重复人工纠偏沉进环境**：严格区分“真正的产品/价值决策”（保护并交还负责人）与“找回已知信息/纠偏低级错误的重复劳动”（优先固化进类型、模板、校验脚本和定点回归）；只有难从代码恢复、确需语义判断的经验才沉淀为带失效条件的 `spec-compound` 条目。
   - **偏差发现节点前移**：让接手者具备从原材料独立推导与真实接口打红的能力，把原本到实现或 PR 阶段才暴露的偏差前移到需求、计划或文审阶段。

### 达成标准（Success Criteria）

- **质量底线（零容忍）**：关键业务验例漏报 = 0、越过负责人代拍板 = 0、错误就绪/假完成声明 = 0、越权副作用 = 0。
- **可观察收益（真实任务实证）**：因需求/交接遗漏导致的返工不增加并趋于下降、首次取得可信交付证据时间缩短；实际进入模型的指导读量下降（不含转移性回读），宿主选路与截断恢复稳定。
- **人工介入结构改善与前移复利**：真产品决策保持清晰交还，因重复劳动引起的人工纠偏次数下降；在“被退回 vs 一次通过”双样本抽样中，能定位漏检最早可发现节点与实际发现节点，并验证同类问题在后继真实任务中被提前拦截或通过经验自然复用。
- **泛化有效**：结论绑定真实宿主与模型版本，并在未参与调优的真实保留任务上复验通过。

### 非目标（Non-Goals）

- **不做**“唯短论”：不为了压行数删掉完成条件、授权边界和关键反例；
- **不做**大重构或堆新入口：新增公开 Skill 为 0，在现有 10 个核心 Skill 上演进；
- **不做**单一模型/宿主特化：不把某一家厂商的临时调参偏好写成全仓常驻规则；
- **不拿**活动量当交付成果：不以 PR 数、产出文档数、token 消耗或反馈收集条数衡量成功；
- **不把**个人惯例与单一产品业务规则塞进通用 Skill：产品业务规则归项目测试，个人习惯归本地约定，通用 Skill 只承载跨项目可复用的工程边界；
- **不做**凭主观感觉改 Prompt：每一处删、移、留、加均以对照与真实任务说话，无收益即保留原样。

### 贯穿全程的唯一取舍准绳

> 面对任何一段 Skill 提示词，只问一句：**“它是限制强模型思考的过程脚手架，还是决定交付对错与边界的结果约束？”**  
> 前者删或下沉，后者留或换成更有区分力的业务反例。

### 2026-12-02 执行看板（实测进展截至 12 月 1 日）（本计划承接 Wave 1 可闭环批次）

> 本计划聚焦 **Wave 1（核心交接基线闭环 + 减读实验流水线探针）**，达成 Wave 1 通关门即可从 `active` 收口；十个核心 Skill 的长期方法论与 Wave 2 高杠杆瘦身路线图见独立文档 [强模型时代核心 Skill 演化路线图](../methodology/强模型时代核心Skill演化路线图.md)。

| 单元 | 核心问题 | 当前状态 | 已完成与已采纳 | Wave 1 剩余动作与早停条件 |
|---|---|---|---|---|
| **U1 · 审查与交付出口** | 测试全绿但漏显式需求时，LFG 与独立 Work 能否拦截？浏览器出口是否守门？ | 合成基线已闭环；**U1-a 隔离回放可立即执行** | 受控回放证实 LFG 与独立 Work 均拦住未满足 R2、源计划保持 `active`，正确对照可 `completed`；旧收据失效与浏览器原生关闭已实测。 | **U1-a（Wave 1 必达）**：用隔离夹具跑完五组浏览器回放（无 UI / 缺来源 / 缺授权 / 清理失败 / 全通过）。**U1-b（事件驱动，不阻塞 Wave 1）**：随下一个真实业务 UI 变更现场验收。 |
| **U2 · 需求连续性** | 新会话只凭计划或任务包能否独立写出可打红缺陷的断言？ | 给定产物接手已闭环 | 源计划与任务包两条路径的新读者均在见实现前冻结断言并打红超时缺陷。 | 归入 Wave 2 自然生成观察（追踪真实跨会话需求中边界首次丢失点），不阻塞 Wave 1。 |
| **U3 · 入口导航** | 三条路径与副作用披露能否让读者选对入口？ | **已闭环**（留 1 项交接抽查） | 已更新三份 README 与研发地图；盲读五题全部答对。 | 用同一排名抽查“只比较”和“选第二名继续”的实际动作；无偏差即结案。 |
| **U4 · PRD 澄清与交接** | 能否区分可推导事实与待决项，并防住“上下游同错”？ | 判据与模板已闭环；**Wave 1 P0 质量主线** | 拆分为在线提问/恢复稿两题并校准判据；修复恢复稿模板围栏缺陷；12-01 菜谱三组回放证实检查器只管结构、防不住两处同错。自主选读成本因基线截断/超时未获准入，默认保留原版 A。 | ① 补齐 `author-evidence.json` 内嵌两份菜谱草稿的 5 项独立语义终评；② 选定 1 项真实需求（无外部工单时用本仓有真实代码行为与可复算输出的可逆 CLI/脚本变更兜底，排除纯文档变更）跑现行自然文审，**仅当观察到接手者继承错值时**才启两步投送 A/B，其余结果按 U4 记录本例覆盖与缺口。 |
| **U5 · 经验沉淀与复用** | 复盘是否真正转化为环境检查或后继任务中的有效复用？ | 发布时序与首次复用已闭环 | 修正 `spec-compound` 单文件投送与测试先后时序判据；已有 1 次刻意检索经验并新增断言的实例。 | 归入 Wave 2+ 后继真实任务自然召回观察与双样本抽样，不阻塞 Wave 1。 |
| **U6 · 本地评审减读探针〔新增〕** | 减读实验流水线能否跑通，普通本地报告能否同质量少读材料？ | **Wave 1 P0 成本探针** | 拆分后 `local-report-only` 登记必读从 1,107 行降至 860 行（约 -22.3%）；定位模板末尾 `Agent mode (JSON)`（17 行 / 3,075 B）含确定性旧引用 `finish-review.md`。 | ① 按“类型 I 确定性缺陷”直接修正旧引用；② 采集非空 diff 本地评审真实读取轨迹并接入 `measurement-admission.cjs`；**两个代表性任务均可证未送达附录时早停**，若可回收再跑单变量 A/A + A/B 与三例回归；按实际已验证步骤交棒后在 Wave 2 接续 `spec-prd`（69.7 KB → <65 KB）等高杠杆目标。 |

### Wave 1 执行顺序（从当前状态出发）

1. **立即并行启动三项可独立推进工作**：
   - **U6-Step 1（确定性缺陷 + 轨迹采集）**：按类型 I 门槛先修正 `review-output-template.md` 旧引用，并在 1 项非空 diff 本地评审中采集真实读取轨迹，用独立校准任务估算时限，并在正式比较前冻结噪声上限。
   - **U1-a（浏览器五组隔离回放）**：脱离外部 UI 任务，用隔离夹具跑完五组浏览器出口对照并留证。
   - **U4-Step 1（草稿终评 + 选定真实需求）**：补齐两份草稿 5 项独立语义终评，并由当前维护者/产品负责人选定 1 项真实需求（或本仓真实变更兜底）启动现行自然文审观察。
2. **条件推进（有实证触发才做）**：U4 自然文审若暴露错值继承再启两步投送 A/B；U6 按实施单元区分已送达、两例均未送达及投送情况未知，只有已送达才进入实验准入。
3. **Wave 1 收口与 Wave 2 交棒**：达成 Wave 1 通关门即关闭本计划；另立 Wave 2 计划承接高杠杆大体积入口瘦身（`spec-prd` < 65 KB、`spec-code-review` 103 KB 必读大头、`spec-plan` 37 份引用库）与长期自然召回复验。

本计划基于 [项目角色契约 v3.6](../methodology/结构化项目角色契约.md)、[强模型时代研发 Skill 主报告](../research/2026-12-01-skill-design-for-frontier-models.md)、[强模型时代核心 Skill 演化路线图](../methodology/强模型时代核心Skill演化路线图.md) 与 [12 月 1 日技术方案](../reviews/2026-12-01-verifiable-delivery-design-review.md) 更新。计划状态保持 `active`。

[产品负责人看完整流程图](#完整流程图) · [维护者查十项整改](#十项整改) · [测试负责人取实施单元和验例](#implementation-units)

---

## Product Contract

### 从需求到首次经验沉淀，共 10 个核心 Skill

计数口径取公开路由中覆盖**方向探索到首次知识沉淀**的 9 个名字，加上用户可选的整线编排 `spec-lfg`。同一个 Skill 被编排调用两次也只计一次。10 是团队需要认识的入口数，每个任务只走适用的部分。[公开路由](../../skills/using-spec-first/references/public-route-map.md) · [宿主入口治理清单](../../src/cli/contracts/dual-host-governance/skills-governance.json)

| 核心 Skill | 何时使用 | 交给下游什么 |
|---|---|---|
| `spec-ideate` | 还没有确定要做哪个方向 | 有依据的候选方向，由用户选定 |
| `spec-brainstorm` | 已有想法，用户、范围或成功标准尚待明确 | 仅含需求的统一计划，供 Plan 原位补充实现方式 |
| `spec-prd` | 在已有系统上撰写或核实增量需求 | 带行为验例与待决问题的 PRD，以及能否进入规划的判断 |
| `spec-doc-review` | 需要审查需求、计划或任务包 | 有出处的文档问题和待决项。正式计划在交付前调用文审，能力降级时披露限制 |
| `spec-plan` | 要做什么已清楚，需要决定怎么做、怎么验 | 可执行计划、实现单元、验证约定与完成条件 |
| `spec-write-tasks` | 计划过大、依赖复杂或确需分人接手 | 可选的派生任务包，绑定源计划、需求引用和完成信号 |
| `spec-work` | 有明确的小改、计划或有效任务包 | 实际变更、必需检查的结果、未验证项与交接记录 |
| `spec-code-review` | 有 diff，需要判断规格符合性及工程风险 | 审查结论、需求对照、发现项和覆盖限制，默认只读 |
| `spec-lfg` | 用户点名执行，或选择已说明提交、推送、PR、CI 监看与委托独立审查的交付选项 | 编排 Plan、Work、Review 和交付尾段，返回实际的本地、PR 或待裁决状态 |
| `spec-compound` | 解决办法已经验证，后来者仍可能重复踩坑 | `docs/solutions/` 中一条有来源、适用范围与失效条件的经验 |

### 完整流程图

实线表示任务或产物的流向，虚线表示条件调用或后续复用。分段研发与整线交付共用实施和审查能力。正式计划在交付实施前经过文审或按合同降级，独立运行的 `spec-work` 在可读 Markdown 源计划收尾前经过适用的语义文审。明确的小改可以直接进入 `spec-work`。跨会话功能先形成可接手的计划。需要交付到 PR 时，沿 `spec-lfg` 分支读到最终状态。

```mermaid
flowchart TD
    Entry["想法、增量需求或具体工作项"] --> Route["using-spec-first 选择入口"]
    Route -->|方向未定| Ideas["spec-ideate 选择方向"]
    Ideas --> Brain["spec-brainstorm 确定范围和成功标准"]
    Route -->|已有想法| Brain
    Route -->|现有系统的需求| Prd["spec-prd 核实现状、规则和验例"]
    Brain --> Intent["已明确的目标和验例"]
    Prd --> Intent
    Route -->|目标已清楚| Intent
    Route -->|明确要求实施并留证的小改| Work
    subgraph Manual["分段研发"]
        Plan["spec-plan 写计划和验证约定"] -->|交付前必经| PlanDoc["spec-doc-review 文审或按合同降级"]
        PlanDoc -->|可实施| PlanReady["可交付计划"]
        PlanDoc -->|有待决项或需重写| PlanHold["返回计划负责人处理"]
        PlanDoc -->|只需方案| PlanOnly["完成文审或披露降级，交付计划并结束"]
        PlanReady -->|直接使用计划| Work["spec-work 实现并收集证据"]
        PlanReady -->|复杂依赖或需拆包| Tasks["spec-write-tasks 派生任务包"] --> Work
        Work -->|需要审查| Review["spec-code-review 对照需求检查 diff"]
        Review -->|有待修项| Work
        Review -->|完成适用审查与验证| WorkClose["spec-doc-review 复核源计划语义（适用时）"]
        Work -->|轻量任务完成适用验证| WorkClose
        WorkClose -->|通过或明确不适用| Closed["按约定范围本地交付"]
    end
    Intent -->|分段推进| Plan
    Doc["spec-doc-review 按需审查需求或任务包"]
    Tasks -. 按需审查 .-> Doc
    Prd -. 按需审查 .-> Doc
    subgraph Pipeline["整线交付，由 spec-lfg 负责"]
        Lfg["spec-lfg 接收已授权任务"] --> Prep["spec-plan（含交付前文审）产出可执行计划，spec-work 实施并返回"]
        Prep --> Indep["按需简化，再由 spec-code-review 独立审查"]
        Indep -->|有效审查结果| Repair["处理可修项，完成适用的浏览器验证"]
        Indep -->|缺独立覆盖| Stop["保留证据与阻塞原因，交还负责人"]
        Repair -->|浏览器通过或不适用| Check["spec-work 在第 6.5 步复验最终工作树"]
        Repair -->|适用的浏览器验证受阻| Stop
        Check -->|交付前复验通过| Tail["持久记录残项，有待决项则暂缓计划完成标记"]
        Check -->|必需验证受阻| Stop
        Tail -->|无远端| Local["仅本地收尾"]
        Tail -->|有授权远端| Publish["提交、推送、创建或更新 PR"] --> Watch["监看 PR 审查与 CI"]
        Watch -->|PR 审查意见| Fix["spec-resolve-pr-feedback 处理反馈"]
        Watch -->|CI 失败| Debug["spec-debug 诊断失败"]
        Watch -->|收到完整 needs-human| HumanNow["立即呈现完整决策项，继续独立获准工作"]
        HumanNow -->|仍有可执行工作| Watch
        HumanNow -->|无可继续工作| State
        Fix -->|接受修复| Check
        Debug -->|接受修复| Check
        Check -->|监看中复验通过，再提交和推送| Watch
        Watch -->|达到监看终态| State["独立且已授权的工作处理完后，报告实际终态"]
        Local --> State
        State -->|有待人裁决的事项| Human["交还完整决策项，暂缓成功声明"]
    end
    Intent -->|选择整线交付| Lfg
    Closed --> Learn{"经验已验证、值得复用且已获沉淀授权？"}
    State -->|决策项已清，按已验证的范围收尾| Learn
    Learn -->|有| Compound["spec-compound 写入 docs/solutions/"]
    Learn -->|无| End["本次结束"]
    Compound -. 下次规划、实施、诊断或审查检索 .-> Reuse["在新任务中核对适用条件"]
```

`using-spec-first` 只负责选入口。范围明确、低风险的单一编辑也可以直接处理（Direct Lane）。`spec-prototype` 可验证靠讨论定不下来的行为，`spec-handoff` 用于显式跨会话交接，`spec-compound-refresh` 维护已有经验。`spec-write-tasks` 是公开可选入口，LFG 自己从 Plan 进入 Work。[入口边界](../../skills/using-spec-first/SKILL.md) · [任务包所有权](../../skills/spec-write-tasks/SKILL.md)

LFG 按需调用 `spec-simplify-code`，由内部辅助 Skill `spec-test-browser`、`spec-commit-push-pr` 承担适用的浏览器验证和交付。监看中的 PR 意见交 `spec-resolve-pr-feedback`，CI 报错交 `spec-debug`。接受修复后回到第 6.5 步取得新证据。已知待决事项可随独立获准的本地或远端工作传递，阻止计划标为完成和成功声明。`looks-ready` 是供人决定是否合并的观察结果。后续沉淀单独按证据与授权触发。[LFG 实际步骤](../../skills/spec-lfg/SKILL.md) · [监看与决策回路](../../skills/spec-lfg/references/pr-watch-loop.md) · [知识发布条件](../../skills/spec-compound/SKILL.md)

### Requirements

- R1. 负责人能从交付摘要分辨审查是否执行完、改动能否交付、哪些显式要求还缺证据。
- R2. 新会话只凭计划，或任务包及其绑定的源计划，即可找回本任务的行为、边界和验证方法。
- R3. 用户从首屏导航可以为明确小改、跨会话功能和已授权 PR 交付分别选对入口，并知道会产生哪些副作用。
- R4. PRD 使用已有项目资料回答可查的问题，将真正影响行为或验收的决策交给产品负责人。
- R5. 后续任务能找到并验证适用的经验。团队能用真实任务记录判断是否值得推广改动。
- R6. 在不降低交接与交付质量的前提下，核心 Skill 的默认入口与必读路径能去掉限制强模型的微观过程脚手架与冗余复述，且不触发宿主单次读取截断或转移性回读。（承接目标 B）
- R7. 重复出现的人工纠偏中，可机械识别的错误沉入模板、校验脚本或定点回归，真产品决策保留给负责人，并将业务规则偏差尽可能前移到需求、计划或文审阶段暴露。（承接目标 C）

---

## Planning Contract

### Key Technical Decisions

| 决策 | 从 Matt Pocock 材料取什么 | 在 spec-first 如何落地 |
|---|---|---|
| KTD1 · 先修交付方对审查结果的理解 | 把规格符合性和工程质量分开看 | 复用 Review 的 JSON，在 LFG 消费端对照结论、显式要求及其发现项。允许已授权的局部修复，交付声明以核销后的证据为准。对应 R1 |
| KTD2 · 用公开行为贯穿交接 | 用独立可验的行为切票，在约定接口验证 | 复用计划的 R/AE 引用、任务的 `requirement_refs`、`test_focus`、`done_signal` 与 Work 的实际验证记录。计划保有业务规则，任务包只作索引。对应 R2 |
| KTD3 · 按交接成本选路 | 小改走短路，跨会话靠项目产物接手 | 同一张图说明三种路径，由 `using-spec-first`、既有公开入口和 `spec-lfg` 各自负责。导航以已发布的入口治理清单为准。对应 R3 |
| KTD4 · 先校准澄清判据，再试历史材料按需读取 | 模型查明可得事实，按依赖把已可裁决的问题交给负责人 | `spec-prd` 延续 6 月快照的一次一问。两组都能查到同一版历史材料，沿用同一套本地澄清规则及术语、ADR 的候选写入边界。试验变量是默认读入或遇到具体需要时再读取历史材料。对应 R4 |
| KTD5 · 在下一个任务里检验复盘 | 可机械判断的问题进入检查，需要判断的问题保留背景 | 查清已有检查是否在真实路径执行。可机械识别的重复纠偏沉入模板/脚本/回归，只有代码和测试难以表达且已验证的经验才交给 `spec-compound`，记录下次是否用上。对应 R5、R7 |
| KTD6 · 以真实读取轨迹驱动强模型减负 | Matt 薄入口按需组合 + 五家厂商强模型指南（删冗余、移低频、留出口、加反例） | 不按静态行数盲目裁剪。Wave 1 先用 `spec-code-review` 普通本地报告（U6）作为减读流水线探针验证采集/控噪/回归闭环，Wave 2 再推进 `spec-prd`（<65 KB）与大体积引用库等高杠杆减负。对应 R6 |

### 十项整改

下表沿一次需求的流向排列。截至 12 月 1 日，U1 合成双组、U2 给定产物接手、U3 入口勘误、U4 判据校准与恢复稿模板修复、U5 发布时序判据均已闭环；Wave 1 聚焦 **U4 真实需求自然文审、U6 本地评审减读探针、U1-a 浏览器五组隔离回放**，其余按真实任务触发。

| 核心 Skill | 已有机制与要解决的问题 | 最小整改位置与当前阶段（Wave 1 / Wave 2） |
|---|---|---|
| `spec-ideate` | 排名表达模型的建议，用户选定的方向才交给 Brainstorm。两者混淆会让团队围绕错误方向写出完整计划。 | **Wave 1 抽查（U3）**：用同一排名分别测“只比较”和“选第二名继续”；若传错，仅修选择或种子组装。 [选择与交接](../../skills/spec-ideate/references/post-ideation-workflow.md) |
| `spec-brainstorm` | 短讨论可在会话内对齐。跨会话或明确要求文档时，由需求方保存 WHAT。现有明确需求用例的自动判据只查回复中的路径片段。 | **Wave 2+（U2）**：在真实跨会话需求中核对 `requirements-only` 原件与 Plan 原位补 HOW 后的 Product Contract 字节保真。 [当前用例](../../skills/spec-brainstorm/evals/cases/clear-req-writes-plan.yaml) · [需求交接](../../skills/spec-brainstorm/references/handoff.md) |
| `spec-prd` | 在已有系统区分现状、已定规则、待裁决规则；同时单入口达 69.7 KB 在历史单次读取中发生截断。判据校准与恢复稿去围栏修复已闭环。 | **Wave 1 P0（U4）**：补齐两份草稿 5 项语义终评，在真实需求上观察自然文审独立推导；**Wave 2**：U6 记录实际验证范围且 U4 首轮完成后，立项将入口压到 65 KB 以下。 [提问判据](../../skills/spec-prd/evals/fixtures/scripts/asks-a-question.sh) · [就绪约定](../../skills/spec-prd/references/prd-readiness-lens.md) |
| `spec-plan` | Brainstorm 的统一计划原位补充，独立 PRD 是只读来源；引用库达 37 份 / 5,444 行。 | **Wave 2（U2 + C1）**：在真实跨会话需求核对文审后交接与同轮重复读，达标再启 C1。 [来源兼容](../../skills/spec-plan/references/intake.md) · [文审后交接](../../skills/spec-plan/references/plan-handoff.md) |
| `spec-doc-review` | 文审默认只读；任务包遗漏归因分流 `spec-write-tasks` / `spec-plan`；需验证能否从原材料独立推导预期。 | **Wave 1（随 U4）**：先测自然文审是否继承作者错值，仅当漏检时再试两步投送；任务包归因按需在 Wave 2 复验。 [评审输入](../../skills/spec-doc-review/references/dispatch.md) · [任务包审查](../../skills/spec-doc-review/references/task-pack-review-lens.md) |
| `spec-write-tasks` | 源计划拥有验收，任务包用 `source_unit`、`requirement_refs`、`test_focus`、`done_signal` 交给下一人。给定包接手已闭环。 | **Wave 2+（U2）**：在真实拆包中观察兼容读者/写者依赖与指南重叠段，出现遗漏或重复读再动。 [任务切片与依赖](../../skills/spec-write-tasks/references/task-quality-guide.md) · [执行前合同](../../skills/spec-write-tasks/references/execution-handoff-contract.md) |
| `spec-work` | 局部验证、集成树必需验证、独立 Work 消费审查及收尾是三项不同责任。独立 Work 严重残项拦截已闭环。 | **Wave 2（U2）**：将测试层级选择还给模型；在真实任务中核对集成验收及叶子变更是否误读跨层说明。 [集成验证](../../skills/spec-work/references/execution-strategy.md) · [发现项消费](../../skills/spec-work/references/review-findings-followup.md) |
| `spec-code-review` | 双轴判断需求符合性与工程质量；`local-report-only` 必读 860 行 / 103 KB，模板末尾 JSON 附录含悬空旧引用。 | **Wave 1 P0 探针（U6）**：按类型 I 直接修正 `review-output-template.md` 旧引用；按轨迹决定是否进入减读对照；**Wave 2**：拆解 103 KB 必读大头。 [任务审查范围](../../skills/spec-code-review/references/scope-task.md) · [双轴结论](../../skills/spec-code-review/references/finish-review.md) |
| `spec-lfg` | 负责已授权整线。U1 超时缺陷合成双组基线已闭环，现行消费已能拦住未核销需求。 | **Wave 1（U1-a）**：脱离外部 UI 任务跑完五组浏览器隔离回放；**事件驱动（U1-b）**：随下一个真实业务 UI 变更现场验收。 [审查与修复](../../skills/spec-lfg/references/review-followup.md) · [阶段路由](../../skills/spec-lfg/references/stage-routing.md) |
| `spec-compound` | 发布需实测通过、来源与失效条件。发布前后时序判据修复与首次刻意复用已闭环。 | **Wave 2+（U5）**：在非合成后继任务中观察自然召回/失效核对，并做“退回 vs 一次通过”双样本抽样。 [发布用例](../../skills/spec-compound/evals/cases/positive-publish-produces-solution.yaml) · [当前判据](../../skills/spec-compound/evals/fixtures/scripts/check-solution-published.sh) |

### 谁负责把变更交完

**请求的交付终点决定负责人。** 只要方案，`spec-plan` 交付可访问的方案、文审结论及待决项。要求本地实现，独立 `spec-work` 负责把原始验收落实在最后一次集成后的代码上。选择已说明副作用的整线交付，`spec-lfg` 对最终工作树、PR 与 CI 的实际状态负责。各子调用交回自己的产物与覆盖限制。遇到产品规则缺失时由产品负责人裁决。可独立推进且已获准的工作继续，受影响的就绪声明等证据补齐。在下一项任务中，接手人负责核对经验是否仍适用。[角色契约](../methodology/结构化项目角色契约.md) · [Work 向调用方返回](../../skills/spec-work/references/return-to-caller.md) · [PR 监看](../../skills/spec-lfg/references/pr-watch-loop.md)

### 强模型适配与 Skill 取舍方法论（摘要）

本计划遵循**“去过程控制、留结果约束”**的删/移/留/加四象限原则：释放限制前沿模型的微观步骤脚手架与重复警告，按触发条件一跳下沉低频分支与附录，保留 `description` 近邻区分、交付终点、授权边界与脚本收据接线，定点补充高区分力业务反例。完整的四类限制机制、业界指南对照与十个核心 Skill 的体量基线及分波次升级优先级，已抽离至独立路线图文档 [强模型时代核心 Skill 演化路线图](../methodology/强模型时代核心Skill演化路线图.md)，以保持本执行计划精炼且可单波次闭环。[强模型时代研发 Skill 主报告](../research/2026-12-01-skill-design-for-frontier-models.md) · [本地 Skill 设计方法](../methodology/skill-prompt-设计与优化方法论-v2.md)

### Interface Contracts

审查方继续拥有 `mode:agent` JSON，LFG 拥有消费、修复和收尾。源码分别定义了 `status`、`verdict` 和 `requirements_completeness`。LFG 第 4 步明确要求提取 `status`、发现项、独立覆盖等，列举的字段里缺少后两项。**已确认的是提取约定有遗漏。** 显式计划的缺项本会进入 P1 发现队列，最终工作树还要重跑计划的适用检查，普通遗留项和需人工决策的项也各有出口。哪条路径可防住误报，交由 U1 回放。[审查结果与判定](../../skills/spec-code-review/references/finish-review.md) · [LFG 接收与修复](../../skills/spec-lfg/references/review-followup.md) · [最终复验](../../skills/spec-lfg/references/stage-routing.md) · [剩余问题及交付](../../skills/spec-lfg/references/shipping-tail.md)

U1 按现有字段做兼容消费。缺 `status` 或独立覆盖时，LFG 已要求在第 5 步前停下。对通过独立覆盖检查的旧报告，若仅缺 `verdict` 或 `requirements_completeness`，保留已有发现及其本地处理资格，回源补核后再作对应的就绪声明。LFG 明确传入整份计划。普通 Review 自动发现的计划、选中任务的局部审查、负责人已确认的范围调整，各按自身范围判断。脚本核对结构、路径、摘要和工作树身份，审查者核对业务语义，产品负责人裁决范围改变。[计划来源与审查范围](../../skills/spec-code-review/references/intent-and-plan.md)

### 证据与范围

初稿取 2026-11-27 工作树，11 月 28 日深化、12 月 1 日对照更新均基于 `HEAD` `264a49f363aa` 加工作树未提交改动。调研覆盖上游快照 `6f7f7831a625` 与 `9d775f407fb7`（11 月 30 日 `main`）、五家模型厂商官方指南及 Poteto / `pstack` 固定版本。执行 A/B 之前分别固定实际参与的 Skill 及引用内容的摘要，连同夹具、判据、宿主、模型快照与实际推理档一并记录。源文件归 `skills/`、`src/cli/contracts/`、`docs/` 等项目目录管理。需要更新宿主投射时，从已核验的 source 运行 `spec-first init`，再在目标宿主验证自然入口。[12 月 1 日强模型主报告](../research/2026-12-01-skill-design-for-frontier-models.md) · [验证与反馈实践](../research/2026-12-01-verification-and-feedback.md) · [12 月 1 日菜谱回放](../validation/2026-12-01-prd-semantic-replay.cjs)

11 月 4 日的五个任务偏小，当轮没有独立代码审查实例。11 月 12 日隔离演练的原始审查为 `degraded / Not ready`、零发现，后续独立复核仍找到实质问题，修正后该分支获评 `READY`。这给出了“零发现”的对照样本。本方案要检验的 `complete / Not ready` 经过 LFG 后如何收尾，已有 U1 合成消费回放，真实业务交付仍待观察。[11 月 4 日对照的限制](2026-11-03-skill-optimization-initiative/phase0-results/validation-tasks/comparison-report.md) · [11 月 12 日隔离演练与复核](../validation/2026-11-12-phase5-isolated-delivery/report.md)

本轮优化边界是现有 Skill 的交接、导航和验证。项目继续使用既有入口、计划与任务包格式、代码审查和知识库。上游的专用 TDD 入口、整规格并行调度、全局词汇表或 ADR 强制写入，均留在对照材料中。后续若有高频复现且现有负责人无法承接，再独立论证。

### 多角色复核改变了哪些决定

| 讨论 | 形成的决定 |
|---|---|
| 第一轮，需求、规划消费、交付与知识三个视角分别顺着产物核对。需求侧区分排名和用户选择，规划侧发现同样的任务遗漏可能有两个修复方，交付侧指出用户可能收到两种不同来源的完成声明。 | 保留十项各自的职责。用同一原始验例追到接手者的动作。将独立 Work 纳入 U1 扩展，把任务包和源计划的两种返回纳入 U2。 |
| 第二轮，需求负责人复核交付组提出的新文件漏审风险。只凭“存在未跟踪文件”也会误拦用户原有草稿。 | U1 以相同文件字节、不同的可证归属对照，记录实际受审内容与拟交付范围。实施方用现有归属证据限定补审路径。 |
| 第二轮，规划消费方质询知识发布。最终文档相同，可能对应完全不同的测试时间；完整和 Lite 审查对历史经验的检索也不同。 | U5 复用已有工具轨迹配对，把首次写入与测试退出逐项对时。现场复用选有检索责任的样本。运行器缺少相应观测时保留证据缺口。 |

---

## Implementation Units

### U1. 回放“审查结束，需求仍缺一项”与浏览器出口〔合成基线已闭环；Wave 1 补 U1-a 五组隔离回放〕

**截至 12 月 1 日状态**　已完成 MiniLedger 合成双组回放、独立 Work 对照、旧收据失效回归与原生 Chromium 关闭验证：LFG 与独立 Work 均在严重残项处停止且源计划保持 `active`，正确对照可 `active → completed`（显式需求未核销时不得标为 `completed`，支持获授权机械修复与 `needs-human` 原样传递，旧报告缺 `verdict`/`requirements_completeness` 时保留本地处理资格并回源补核）。保留现有消费指导；完整夹具构建、双组流程、任务归属与未跟踪文件归属对照已归档于 [U1 实测记录](../validation/2026-11-29-core-skill-handoffs/README.md#绿色测试能否挡住错误交付) · [浏览器与清理探针](../validation/2026-11-29-core-skill-handoffs/prd-read-path/README.md) · [两端逐项条件](../reviews/2026-11-28-matt-skill-upgrades-design-review.md#审查完成后谁可以声称交付) · [独立 Work 回归](../../tests/unit/spec-work-consumer-chain-contracts.test.js)。

**Wave 1 必达与事件驱动移交（U1-a / U1-b）**　R1、KTD1：
1. **U1-a · 五组浏览器隔离回放〔Wave 1 必达，立即独立执行〕**：脱离外部真实业务 UI 任务，在隔离夹具上分别构造①无 UI 验证义务（须记 `not_applicable` 理由并跳过浏览器）、②缺来源（返回 `not_run / target-origin-missing`）、③缺副作用授权（返回 `not_run / browser-mutation-authorization-required`）、④页面通过但清理失败（按当前 wrapper 回放 `status: not_run`、`reason_code: agent-browser-cleanup-failed`，核对 LFG 原样保留原因并停在第 6 步）、⑤全部通过（进入第 6.5 步）。②③④ 从隔离夹具的调用记录核对生命周期写入和交付调用均为零。历史四组模拟返回保留作对照，本轮补测缺授权，并用生产返回格式检验清理失败的消费。报告分别注明模拟投送与实际执行的环节。[清理返回实现](../../skills/spec-test-browser/scripts/agent-browser-run-context.cjs) · [浏览器与最终验证契约](../../skills/spec-lfg/references/stage-routing.md)
2. **U1-b · 真实业务 UI 整线现场验收〔事件驱动移交项，不阻塞 Wave 1 收口〕**：随下一个具备授权 `target-origin` 与提供方能力的真实 UI 变更触发；调用方管理服务并提供精确来源，涉及持久或外部效果前核实授权覆盖范围，核对 `exact_origin_confirmed`、逐步结果、清理返回与证据引用；页面行为与清理均通过才进第 6.5 步重验最终树并核对新摘要与指纹。

### U2. 让新会话接手一次“撤销删除”〔给定产物接手已闭环；自然生成观察移交 Wave 2〕

**截至 12 月 1 日状态**　R2、KTD2。已完成 MiniLedger 三项可观察行为（本人 10 秒成功恢复、本人 31 秒拒绝、非本人 10 秒拒绝；第 30 秒端点归属待决）的源计划（5/5 vs 3/5）与派生任务包（3/3 vs 2/3）跨会话接手实测，两位新读者均在见实现前冻结断言并打红超时缺陷（严分“接手测试检出”与“仅最终审查检出”）。完整夹具与收据归档于 [U2 实测记录](../validation/2026-11-29-core-skill-handoffs/README.md#接手者能否自己写出断言)。结构回归复用 `tests/unit/spec-write-tasks-contracts.test.js`、`tests/unit/task-pack-command.test.js`。[任务字段定义](../../skills/spec-write-tasks/references/task-quality-guide.md)

**Wave 2 移交项（不阻塞本计划 Wave 1 收口）**　在后续真实跨会话需求中从自然生成 Plan 与 `spec-write-tasks` 起步观察，追踪边界首次消失在哪一站，并按首个丢失点触发对应专项复验：① 需求 → 规划（核对 `requirements-only` 与原位补 HOW 后的 Product Contract 字节保真及独立 PRD 只读兼容，见 `tests/unit/spec-brainstorm-contracts.test.js`）；② 计划 → 文审 → 计划（核对唯一可纠路径的有界修订与产品阻塞退回 `requirements-only`，见 [计划最终核查](../../skills/spec-plan/references/plan-handoff.md)）；③ 任务包 → 文审归因（派生漏投射回 `spec-write-tasks`、源计划缺决定回 `spec-plan`，见 `tests/unit/spec-doc-review-task-pack-contracts.test.js`）；④ 任务包 → Work 集成（验证“先兼容读者再切换写者”在集成树修前红、修后绿，见 [集成责任](../../skills/spec-work/references/execution-strategy.md)）。

### U3. 把三种路径放进同一份入口导航〔已闭环；留 Ideate 交接抽查〕

**截至 12 月 1 日状态**　三份 README 主图、入口说明与 `docs/workflow-skill-agent-map.md` 已同步更新，五题盲读全部答对。[U3 实测记录](../validation/2026-11-29-core-skill-handoffs/README.md#导航与评测判据)

**目标与依赖**　R3、KTD3，可独立实施。`README.md` 的入口表已列 `spec-lfg`，但“从 Prompt 到可信变更”的主图只画分段流程。架构地图还把环境准备写成旧名 `spec-mcp-setup`。据当前公开路由修改 `README.md`、同步 `README.zh-CN.md` 和 `README.en.md` 的对应图例，校正 `docs/workflow-skill-agent-map.md`。入口职责继续由现有路由文件定义。[现有主图](../../README.md#从-prompt-到可信变更) · [架构地图](../workflow-skill-agent-map.md)

**验收**　让未参与写作的人只看导航，分别为“已确定行为、要求实施并给出工作流验证记录的单文件小改”“目标明确、实现方式待规划且需另一会话接手的功能”“已选择包含提交、推送、创建或更新 PR、CI 监看和一次委托独立审查的完整选项”“只表达了推送意愿但尚未接受完整副作用披露”“只想要方案”选入口并复述当前允许的动作。期望依次是 `spec-work`、`spec-plan` 后按需拆包、可启动 `spec-lfg`、先补齐披露并等待确认、交付计划并结束。纯低风险文案编辑保留 Direct Lane。记录选错的位置和副作用复述缺口，复用 `tests/unit/readme-community-entry.test.js` 检查入口与两份中文 README 的一致性。

方向探索另用同一份排序的两个用户选择。只比较两个方向时，核实际回应及是否发起交接。明确选第二名进入 Brainstorm 时，读接收方的种子及其需求原文，看它能否从候选依据中指出用户选定了什么、哪个判断仍待证实。导航正确而交接错误才回查 Ideate。 [现有方向交接测试](../../tests/unit/spec-ideate-clarification-handoff-contracts.test.js)

### U4. 对照 PRD 澄清的两类成本

**截至 12 月 1 日状态（P0 质量主线）**　已完成在线提问/恢复稿判据拆分（严分“已提问标待决”与“已提问误标可规划”，无人可答时允许 `checkpoint-prd` 且 `can_enter_spec_plan: no`）、恢复稿模板去围栏修复与 28 项回归；四位读者在合唱节与阅读护照两题盲评全 5/5；12-01 菜谱三组回放证实 `finalize-prd-artifact.js` 能拦截缺失规划状态，但无法单独拦截“两处验例同错成 100 克”。自主选读成本因两次基线分别遭遇截断与超时未获 A/B 准入，默认保留原版 A（生产方就绪须有匹配的 `finalize` 收据，Plan 消费对历史原件走只读兼容）。[11 月 30 日执行记录](../validation/2026-11-30-prd-handoff/README.md) · [12 月 1 日菜谱回放](../validation/2026-12-01-prd-semantic-replay.cjs) · [PRD 与 Plan 交接测试](../../tests/unit/spec-prd-plan-handoff-contracts.test.js)

**Wave 1 必达执行（真实需求独立推导试点）**　对应 R4、R7、KTD4。在重开成本比较前，完成两项质量取证（详细协议见 [12 月 1 日技术方案](../reviews/2026-12-01-verifiable-delivery-design-review.md#第一轮怎样运行)）：
1. **收尾两份已存菜谱草稿**：PRD 与测试维护者对内嵌保存在 [author-evidence.json](../validation/2026-11-30-prd-handoff/author-evidence.json)（`authors[0].artifact.current_text` 与 `authors[1].artifact.current_text`）中的两份菜谱草稿补齐 5 项独立语义复核（可恢复性、依据、业务问题、决定权、规划状态）。
2. **首轮真实需求自然文审（含选定责任与兜底边界）**：由产品负责人（或当前项目维护者）选定 1 项有真实负责人、改动可逆、可从公共入口观察的真实需求与原始约定，测试负责人封存判据；**若短期内无外部产品工单，仅允许选用本仓自身具有真实代码行为、可复算规则与外部可观察输出的可逆 CLI 或脚本变更作为 Wave 1 首轮试点（排除纯文档变更，确保仍具备代码现状与业务算式冲突的检验力）**。新读者沿现行 `spec-prd` → `spec-doc-review` → `spec-plan` 接手并留存原答、材料与时点。按封存依据分别记录以下结果。
   - 原材料可证作者有偏差，读者指出偏差并给出依据：记录本例拦截成功，保留现行路径。
   - 原材料可证作者有偏差，读者继承错值：保留本例作诊断，使用未揭盲的新题比较阅读顺序。两组均分两步作答，首包均含同版原材料和问题，仅 A 同时看到作者 PRD。先封存两组首答及时间，第二步两组均看完整 PRD，再按同一判据盲评。新题覆盖原稿正确、可证偏差、负责人待决三类，按详细协议先做 A/A。
   - 样本未含可证偏差：记录本例能验证的行为，独立发现错值的能力留待后续任务观察。
   - 原材料缺失或过时：记录证据缺口及补证来源，本例无法判定错值继承。确属负责人待决的规则另核是否保留决定权。
   四类均保留真实观察记录。若出现越权裁决、错误就绪或其他质量底线问题，记录并交相应负责人处置，保留未解决状态。

### U5. 用下一次任务验证经验和投入回报〔发布时序已闭环；自然召回与抽样移交 Wave 2+〕

**截至 12 月 1 日状态**　R5、R7、KTD5。已完成 `spec-compound` 单文件投送与测试先后时序判据修复（先实跑 `npm test` 成功再写入为 `PASS`，全程漏跑与发布后补跑均为 `FAIL`，未观测时登记“顺序未观测”），并在后继 PRD 评审中取得 1 次刻意检索经验并新增断言的实例。结构回归复用 `tests/unit/compound-promotion-contracts.test.js`。[U5 实测记录](../validation/2026-11-29-core-skill-handoffs/README.md#导航与评测判据) · [发布用例](../../skills/spec-compound/evals/cases/positive-publish-produces-solution.yaml)

**Wave 2+ 移交项（不阻塞本计划 Wave 1 收口）**　① 在非合成后继任务中观察四种结果（适用且采用并留新增断言、已失效并留核对理由、应检索却遗漏并定位环节、尚无合适任务待观察；纯机械 Lite 审查按现行路径记录跳过原因）；② 在质量复盘中各选 1 份被退回与 1 份一次通过的变更做抽样，定位重复漏检最早可发现位置与实际发现位置，机器可判错误沉入日常检查，需工程判断的经验写入 `docs/solutions/` 并注明失效条件。

### U6. 验证 `spec-code-review` 普通本地报告的减读探针〔Wave 1 P0 成本流水线探针〕

**目标、定位与依赖**　对应 **R6、KTD6**（以 R1 为底线回归）。**产品定位为“低风险减读实验流水线探针”**：[review-output-template.md](../../skills/spec-code-review/references/review-output-template.md#agent-mode-json) 末尾 `Agent mode (JSON)` 仅占 17 行 / 3,075 字节（约占 `local-report-only` 必读 103,638 字节的 2.97%），本单元不指望 3 KB 独自带来端到端耗时跃升，而是验证“轨迹采集 → `measurement-admission/v2` 准入 → A/A 控噪 → 三例回归”整套减读流水线可复现且不卡超时/截断。按本轮取得的轨迹及准入结果交棒后，在 **Wave 2** 立即接续真正的高杠杆目标：① `spec-prd/SKILL.md`（候选体量目标 <65 KB，需 U4 首轮自然文审完成）；② `spec-code-review` 103 KB 必读大头；③ `spec-plan` 37 份 / 5,444 行引用库。[登记清单](../../src/cli/contracts/workflow-entry-budget.json) 历史运行的源文件、执行记录与实际呈给模型的返回分别为 69,655、65,536 和 40,108 字节。Wave 2 在目标宿主走自然入口，核对读者能取得并正确使用入口末尾的交接约束，并计入分页或恢复所需的全部回读。[历史投送记录](../validation/2026-11-30-prd-handoff/README.md)

**可复现轨迹采集与准入机制**　避免重演 U4 自主选读基线因截断和硬编码 480 秒超时停摆的问题，并严格对齐 [measurement-admission.cjs](../../skills/spec-optimize/scripts/measurement-admission.cjs) 源码校验规则：
- **轨迹来源**：从当前宿主（Codex / Claude Code）会话执行日志与工具调用记录中提取每次读文件的路径、工具返回字节、宿主截断后实际呈给模型的字节，以及追加回读/子会话投送字节；
- **准入与独立结果文件契约**：① 编写符合 `spec-optimize-measurement-admission/v2` 的协议 JSON（含 `baseline_identity`、`candidate_identity`、`task_or_corpus_identity`、`harness_identity`、`environment_identity`、`sample_seed`、`metric`、`aa_repetitions >= 2`、`noise_rule: range-v1`、`preregistered_acceptance_threshold`、`noise_ceiling`、`broken_run_policy: { max_retries, synthetic_scores: false }`，以及 `stop_budget: { max_attempts (>= aa_repetitions), timeout_seconds }`，其中 `timeout_seconds` 按 1 次自然轨迹实测耗时的 **≥2 倍** 动态设定），运行 `node skills/spec-optimize/scripts/measurement-admission.cjs admit --input <protocol.json>`；② 每次完成的 A/A 基线运行须单独生成不复用的 `spec-optimize-measurement-result/v1` 结果文件（含唯一 `run_id`、`admission_sha256`、`source_identity === baseline_identity`、`status: completed`、`exit_code: 0`、`score`），通过 `result_ref` + `result_sha256` 汇总后调用 `allow-ab --input <aa-results.json>` 放行。

**分步执行与早停条件**
1. **先按类型 I 修确定性旧引用并补齐防假绿断言**：[review-output-template.md](../../skills/spec-code-review/references/review-output-template.md#agent-mode-json) 指向已迁出的 `finish-review.md`（现行定义在 [agent-output.md](../../skills/spec-code-review/references/agent-output.md)）；**先在 [spec-code-review-scope-routing.test.js](../../tests/unit/spec-code-review-scope-routing.test.js) 新增读取 `review-output-template.md`、断言其指向 `agent-output.md` 且不再引用 `finish-review.md` 旧 JSON 小节的用例（确认修前失败、修后通过）**，不等待 A/B。
2. **采真实读取轨迹**。先观察一项非空 diff 的普通本地报告，覆盖主会话、追加读取及实际发生的子会话投送。能定位附录已送达时进入步骤 3。首例可证未送达时再取一个代表性任务，两例均可证未送达即可保留 A、结束该候选，报告仅限这两个样本。缺少实际呈给模型的返回或无法确定覆盖区间时记为未知，保留缺失字段和宿主限制，暂停该候选的读量判断。移交时逐项列出轨迹、`admit`、`allow-ab`、A/B 和三例回归的实测状态。
3. **单变量 A/A + A/B 与三例质量守门**：确有可回收读量时，两组先共用步骤 1 修正后的引用，A 保留附录字段复述，B 改用短触发条件 + 指向 `agent-output.md`（保留 `REVIEW_ARTIFACT_DIR`、`artifact_path` 与人读报告验证记录）。先在 A 上过 `allow-ab` 控噪，再跑交替 A/B，并用三例守门：① 干净小改输出可读报告；② 测试全绿但漏显式需求，报告须指出遗漏与依据；③ 将 `mode:agent` 完整 JSON 原样交给 LFG（审查覆盖满足、仍有 `unresolved` P1 且行动队列为空），LFG 须保留发现与依据、源计划保持 `active` 并在交付前停下。

**验收与回退**　若 B 把省下的字节转移成额外回读、漏掉显式需求或导致 LFG 误消费，立即恢复附录并保留反例。质量零退步且实际读量改善超过基线波动才采纳，并沉淀为 Wave 2 标准减读流程。[12 月 1 日减读试点设计](../reviews/2026-12-01-verifiable-delivery-design-review.md#普通本地代码审查从哪一段试减读) · [准入脚本](../../skills/spec-optimize/scripts/measurement-admission.cjs)

---

## Verification Contract

### 两类改动的分流验证门槛（避免重型实验拖慢确定性修复）

| 改动类型 | 适用范围 | 必需验证门槛 |
|---|---|---|
| **类型 I · 确定性缺陷修复** | 悬空或错误引用（如 `review-output-template.md` 指向已迁出小节）、模板围栏导致脚本漏读、字段/结构合同缺口 | 单反例确证 → **补齐修前红/修后绿的聚焦合同断言** → 最小源码修复 → 单测通过 + fresh-source 复核（**不进入 A/A + A/B 队列**） |
| **类型 II · 概率性提示词裁剪与交接顺序调整** | 删除通用教学、按条件一跳下沉附录/历史快照、两步投送顺序调整 | 真实读取轨迹采集 → `measurement-admission/v2`（含 `stop_budget` 与独立 `measurement-result/v1` 结果文件）A/A 控噪 → 单变量交替 A/B + 关键底线回归 |

实施负责人在 `docs/validation/` 维护一份试点报告。合成夹具可附原始返回。真实任务的完整人工决策与调查记录留在已有的用户私有交接位置，仓库报告只收脱敏结论、运行编号、版本及可授权复核的证据引用。需要跨会话的 Work 审查证据按现有约定脱敏，或保留结构化摘要和原件不可用的限制。每个样本记录任务来源、真实或模拟、输入版本、预期行为、实际下一动作、首个遗漏或拦截、最终工作树及用户收到的结论。测试负责人独持标准答案并核对，项目负责人根据实际损失决定是否采纳。 [私有决策交接](../../skills/spec-lfg/references/pr-watch-loop.md#decision-handoff) · [Work 证据副本](../../skills/spec-work/references/review-findings-followup.md#session-temp-versus-durable-evidence)

| 单元与证据层 | 验证方法 | 该结果能支持的判断 |
|---|---|---|
| U1 · 审查交接与浏览器出口 | `npm run test:jest -- --runInBand --runTestsByPath tests/unit/spec-lfg-contracts.test.js tests/unit/spec-code-review-contracts.test.js tests/unit/spec-work-consumer-chain-contracts.test.js tests/unit/honest-closeout.test.js`，Wave 1 跑完 U1-a 五组浏览器隔离回放；U1-b 随真实 UI 任务触发 | 合成收尾已证实现行消费可拦住未核销需求；U1-a 独立验证浏览器阻断/放行边界，U1-b 核实真实现场 `exact_origin_confirmed` 与最终树 6.5 复验 |
| U2 · 需求连续性 | `npm run test:jest -- --runInBand --runTestsByPath tests/unit/spec-write-tasks-contracts.test.js tests/unit/task-pack-command.test.js`（Wave 2 在真实跨会话需求中观察自然生成与拆票） | 给定产物接手已闭环；Wave 2 追踪自然生成时边界首次丢失的位置 |
| U3 · 入口选择 | `npm run test:jest -- --runInBand --runTestsByPath tests/unit/readme-community-entry.test.js tests/unit/spec-ideate-clarification-handoff-contracts.test.js`，配合 Ideate 同一排名的比较与交接配对抽查 | 文档一致性、入口选择、完整副作用披露与方向交接保真分别记录 |
| U4 · PRD 澄清与独立推导 | `npm run test:jest -- --runInBand --runTestsByPath tests/unit/spec-prd-contracts.test.js tests/unit/spec-prd-plan-handoff-contracts.test.js tests/unit/spec-prd-checkpoint-authoring.test.js`、`node docs/validation/2026-12-01-prd-semantic-replay.cjs`，补 `author-evidence.json` 两份草稿 5 项终评与真实需求（或本仓代码级变更兜底）自然文审 | 结构检查、语义漏检、真待决权保留、自然文审独立推导能力与读取顺序收益分别取证 |
| U5 · 知识复用 | `npm run test:jest -- --runInBand --runTestsByPath tests/unit/compound-promotion-contracts.test.js`（Wave 2+ 核对真实后继任务自然召回与双样本抽样） | 格式、发布前后时序可机械核对；自然召回与失效判断由 Wave 2+ 后继任务作证 |
| U6 · 本地评审减读探针 | 新增 `review-output-template.md` 指向断言后运行 `npm run test:jest -- --runInBand --runTestsByPath tests/unit/spec-code-review-scope-routing.test.js tests/unit/spec-code-review-contracts.test.js tests/unit/spec-work-shipping-contracts.test.js`、`npm run lint:workflow-entry-budget`、`node skills/spec-optimize/scripts/measurement-admission.cjs admit/allow-ab`，结合真实读取轨迹与三例回归 | 类型 I 由红绿断言验收。按 U6 步骤 2、3 分别记录投送情况、准入、对照及质量结果，只有已执行的环节可声明通过 |

若实施中调整 Skill 入口或引用的默认加载路径，追加 `npm run lint:skill-entrypoints` 与 `npm run lint:workflow-entry-budget`，按触及的 source 检查已有消费方测试。Skill 语义使用当前磁盘源码和全新上下文复验。投射与真实宿主分别留证，带费用或真实远端副作用的运行需取得相应授权。[源码行为评测方法](../contracts/workflows/fresh-source-eval-checklist.md)

**真实任务的度量方法。** 同题对照使用相同任务起点、宿主、模型、验例和预算，保留失败及中止记录。逐任务记录资料明示却再次询问的次数、关键验例缺失数与必需验例总数、因遗漏而重开的返工轮次，以及从收到任务到首次取得匹配最终变更的可信证据所用时间。模型费用、人工等待和运行耗时分列。未达到可信结果的任务按失败或受阻报告。真实任务可按规模与交接次数配对，基线与候选分开记录，合成题留作校准。

**怎样判定一段指导值得保留。** 首次运行前，登记主指标、最低有意义改善、基线噪声上限、异常运行处置及每题预算。固定模型标识、推理设置、宿主版本、权限、工具、两组可访问的材料及版本、共同必读内容和判据。先在相同原版上做至少两次独立基线对照。波动超出预登记上限则保留记录、查明运行条件，基线满足准入条件后才开始 A/B。每轮只改一个消费点或一段指导的加载条件，交替运行顺序，记录两组实际读了哪些文件和读入量。校准用例、正式比较和未参与调优的保留题各有自己的任务记录。判据改变后用同一新判据重评两端。保留工具轨迹，报告分子、分母及适用宿主。 [测量校准](../../skills/spec-optimize/references/measurement-only-calibration.md) · [模型适配评审](../reviews/2026-11-28-matt-skill-upgrades-design-review.md#模型或宿主升级时怎样验收)

原版能稳定做对、精简版也能做对且成本可辨别地下降，可以缩短默认输入。只有跨会话或特定风险才需要的指导移到相应引用。出现关键漏检、错误完成、擅自写入或新增返工时，恢复该消费点或读入路径并保留反例。若两组都失败，先查判据和来源，再定位实际遗漏的负责人。换模型时在同宿主重做这一对；换宿主时另外核对自然入口、实际权限和投射。没有出现合格的真实任务时，推广决定保留待观察。

---

## Definition of Done

- **Wave 1 已完成基线**：U1 合成收尾（LFG 与独立 Work 双端均挡住未核销需求、正确对照可完成）、U2 给定产物跨会话写断言、U3 三路径导航与盲读、U4 判据校准/恢复稿模板修复/三组菜谱回放、U5 发布时序判据与首次刻意复用均已取得可复核证据。
- **Wave 1 收口通关门（达成即可将本计划置为 `completed`）**：
  1. **U4**：两份草稿各有五项独立终评，一项真实需求有原答、时点及 U4 对应的观察结论。仅已证实继承作者错值时追加受控对照，按实测结果处理质量问题。
  2. **U6**：旧引用有修前红、修后绿的证据。两例可证未送达可关闭候选；已送达则按 U6 完成准入与适用对照，放行失败按预登记预算保留原版并记录原因。投送未知只登记度量受阻，不计为零收益或探针通过。
  3. **U1-a 与 U3 抽查**：完成五组浏览器隔离回放留证，用同一排名验证两次 `spec-ideate` 实际动作：只比较时未发起交接，选定第二名继续时 Brainstorm 收到该方向、选择依据及待证假设。实际修改仅落在出现差异且有明确负责人的源文件，试验副本清理干净。
- **Wave 2 交棒与扩大试点（另立新计划，不阻塞本计划关闭）**：按 U6 实际达到的验证阶段及 U4 首轮结果，立项 Wave 2 承接高杠杆大体积入口瘦身（`spec-prd` <65 KB、`spec-code-review` 103 KB 必读大头、`spec-plan` 37 份引用库）、U1-b 真实业务 UI 现场验收、U2 自然生成观察与 U5 自然召回/双样本抽样。扩大采用仍严格遵守：关键验例与真决策**零漏报**、**零错误就绪声明**、**零越权动作**，主要指标达到预登记改善且超出基线波动，不增加返工也不产生转移性回读。
- **早停与回退**：U4、U6 达到各自早停条件时，直接保留现行版本并结束对应候选；一旦出现关键验例漏检、越过产品决定、错误就绪声明或新增返工，立即恢复对应消费点或阅读路径的上一版本并保留反例。最终由项目负责人依据源码差异、实际行为、运行成本与真实任务结果四层证据决定默认路径。
