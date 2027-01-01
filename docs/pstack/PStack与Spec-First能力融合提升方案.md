# PStack 与 Spec-First 能力融合提升方案

2026-12-08 研发交付质量设计稿。历史技术基线为 Spec-First `095165b5c` 和 PStack 镜像 `backnotprop/pstack@bbbb41f`（0.15.51）。当前 PStack checkout 验证基线为 `b5c32a3cc6cf2cefbaf1e5c35b933d614635ad5f`，版本仍为 0.15.51。历史源码链接保留用于解释当时的设计来源，当前实现状态以本仓库源码、测试和 2027-01-01 计划为准。读者为研发负责人、工作流维护者和验证负责人。上游能力与历史候选分别见[架构盘点](pstack架构与能力深度盘点.md)和[长任务候选清单](长任务执行体系融合方案.md)。

## 当前实施状态（2027-01-01）

第一批源码集成已经落在 Spec-First source-of-truth 中。`spec-work` 获得 run-local、CAS 保护、链式 SHA-256 的 `decisions.jsonl` 和内部 CLI 入口，`spec-lfg` 获得只准备事实的 `patch-equivalence.cjs`，在 rebase 或 stack move 后区分 `equivalent`、`needs-recheck` 和 `invalidated`。探针的 `patch_identity_match` 只表示 patch 身份证据，不能替代当前检查、reviewer 判断或完成收口。

本批复用了既有 run artifact、state snapshot、handoff、worktree fingerprint、PR watch 和验证收据，没有复制 PStack 的 `/tmp` 恢复笔记、第二套执行状态机或宿主专有模型配置。39 项候选能力仍未逐项闭包，真实宿主缓存、Forge API、外部模型收益、现场返工/成本变化和跨宿主自然入口均保留为未验证项。

第二批源码集成（2027-01-01）补齐并行交付的只读事实面，详见 `docs/plans/2027-01-01-002-feat-pstack-parallel-delivery-facts-plan.md`：`spec-lfg` 新增只读 PR 队列观察脚本 `pr-queue-watch.cjs`（`single`/`stack`/`queued-stack`，队列摘要只聚合、不替代单 PR CAS 判定）；`spec-worktree` 新增只读清理审计 `worktree-audit.cjs`（经 `worktree-manager.sh audit` 暴露，分桶建议不是删除权限，不扫描会话、默认不联网）；`spec-handoff` 补齐安全边界与在途副作用的记录/恢复约束。两份改编脚本附 MIT NOTICE 与本地差异；真实 GitHub 现场、真实多 PR 队列时序与 Windows 路径未验证。

第三批（2027-01-01）补齐会话接管对账，详见 `docs/plans/2027-01-01-003-feat-pstack-recovery-reconciliation-plan.md`：新增只读 `spec-first internal spec-work-recovery reconcile` 汇总最新 state、当前 worktree identity、decision ledger 完整性与逐 unit 证据新鲜度，输出 `complete`/`reverify`/`resume`/`reconcile-before-retry` 建议；`spec-work` 与 `spec-handoff` 的恢复路径接入该调用，并统一 `worktree_identity` 由 `working-tree-fingerprint.cjs` 计算的公式。只读对账不改写状态、不重试副作用；真实宿主刷新、外部 Forge 与现场收益仍未验证。

## 一、决策摘要

**追求百倍交付质量的首选路线，是用 Spec-First 的 Harness 贯通研发流程，把 PStack 的工程方法放进关键节点，让一个执行者也能把当下的判断做深。** Spec-First 负责把已确认的产品意图、待决项、验收依据和验证结果交到下一位负责人手中。PStack 提供具体做法，例如从调用者的处境找遗漏，用两种设计检验状态归属，从公开入口构造能推翻实现的反例。二者接合在同一份工作产物上。需求作者发现的差别应改变计划要求的证明，工程师取得的反证也应能使计划得到修订。

**把“100 倍”作为可被现场结果推翻的目标。** 建议以严重交付质量损失率衡量。目标是在任务构成、观察期和验收标准相当时，将每项需求变更发生严重返工、错误交付或回滚等事件的概率降到基线的 1/100，同时守住完成率、交付时长和成本。需求质量是首个切入点。研发和测试能否从同一份需求独立得出同一预期，属于早期信号。按现行合同，当前执行对话用户确认产品预期，源码和运行记录帮助核实现状。[项目角色契约](../methodology/结构化项目角色契约.md) · [需求澄清合同](../contracts/workflows/requirements-clarification.md)

**首个试点从需求中的一个差别走到真实入口。** 用 `agy` 的历史任务校准“同一条配置由谁创建，会怎样改变清理结果”，再用未参与设计的业务变更复核。第一份交付物记录节点首次识别了什么、接手者据此做了什么、最终拦住哪种错误，以及为此付出的工时。第六节给出区分节点贡献、交接贡献和组合收益的对照方法。中断恢复与多 PR 监护按各自的实际损失排期。[原始需求与审查时点](../validation/2026-12-02-core-handoffs/prd.md) · [历史交接及对照缺口](../validation/2026-12-02-core-handoffs-wave2/field.md)

**首轮新增公共原则入口数建议为 0。** 63 个上游 Skill 的处置和 24 条原则的调用点见第四节。先用工作流按需引用接入小范围方法。若多个项目反复需要独立委托“建立或修复一份项目验证资产”，再评估把这项任务做成公共 Skill。当前已有源码映射与历史任务材料，融合方案的现场基线、对照和效果尚待取得。

## 二、分析依据与现状差距

采用四种方法。① 从两个仓库固定版本取得清单，按可调用 Skill 去重；子流程、工具和 Agent 单独处理。② 沿使用者→调用点→执行者→结果回读逆向追踪，对已有能力先做反证。③ 用具体失败场景比较现状、按需组合、最小扩展和整体引入四种选择。④ 对能改变决策的增量预先写下对照、失败条件和撤回方法。表内的处置均为设计判断，运行成效须另取证。

### 先查哪类失误值得投入

由研发负责人从同一交付范围连续取样，同时纳入正常完成、返工、回滚和未完成的变更。对每次严重损失查原始委托、首次独立审查、最终验收和后续修复，登记首次可发现环节、实际发现环节、现有检查为何放过及修复工时。一项任务发生多处遗漏时，主指标只计一次。资料缺失单列。按损失任务数、后果及可由本项目改变的比例决定下一笔投入。

| 已有记录 | 支持的决定 | 证据的上限 |
|---|---|---|
| `agy` 的 74 行需求首稿保留了两项 MCP 服务的实调要求，首次文审另发现共存写入、项目证据有效范围、清理时保护用户改值三处遗漏。 | 用清理场景校准需求方法，并保留原稿已经答对的实调条件作为对照。首稿来自 `spec-brainstorm`，从该入口回放。 | 已知案例可定位遗漏。历史文审已经拦住问题，不能把它计作现场逃逸或融合收益。 [首稿与退回记录](../validation/2026-12-02-core-handoffs/prd.md) |
| `agy` 修订稿随后由 Plan 交给 Work，并留下指定版本的一次性项目实机验收。该记录里没有独立任务包，合格的交付对照为 0 组。 | 检查同一行为能否从原始约定追至最终观察。缺少 Tasks 时直接追计划，不强加中间步骤。 | 实机记录只覆盖当时版本、环境和所观察的行为。该组材料无法估算总体缺陷率。 [交接记录](../validation/2026-12-02-core-handoffs-wave2/field.md) · [实机验收](../validation/agy-host-activation/2026-12-02-agy-1.5.20.md) |
| `spec-first update` 已有“安装命令成功但仍为旧版”的单测，断言退出失败、刷新次数为零。另有真实 npm、本地 registry 和隔离安装位置的集成测试。 | 把该路径作为**已有防护的对照**。融合若仅重复现有断言，关闭该项增量。 | 单测中的故障注入与集成测试所走的真实场景分别取证。本方案只核对了测试源码。 [故障用例](../../tests/unit/update-command-spawn.test.js) · [安装生命周期](../../tests/integration/install-lifecycle.integration.test.js) |

**投入上限也可以估算。** 假设在相同任务构成下，本批方法即使完全有效也只能消除基线严重损失任务的 80%，其余风险保持原水平，那么总体改善上限是 `1 ÷ (1 − 0.80) = 5` 倍。追求 100 倍意味着可消除的损失必须至少覆盖约 99%。这里给出的是算例。按真实任务检验这一比例，可以决定下一步该改善需求、实现、验证，还是将超出 Harness 职责的原因交给相应负责人。

| 能力与现有证据 | 对融合的影响 |
|---|---|
| [工作恢复](../../skills/spec-work/references/parallel-and-recovery-details.md)已有不可变 `run.json`、按代追加的快照、CAS、单写者和断链处理 | 对照 PStack 日志验证的是决策理由能否找回。首轮复用已有记录的证据引用。另建 TSV 会产生两份进度与并发写入问题。 |
| [交接入口](../../skills/spec-handoff/SKILL.md)区分本次会话继续、显式跨会话、恢复上下文和实施授权 | 检验交接给新会话后的实际恢复质量。`wip:` 提交和远程备份有独立写入影响。 |
| [LFG 监护](../../skills/spec-lfg/references/pr-watch-loop.md)已有单 PR 快照、CAS、静默窗口、中断重置、失败 CI 与评论分流 | 上游最有价值的实验对象是多 PR 的成员关系和查询完整性。继续由现有观察器解释单 PR，不引入第二套 ready 状态。 |
| [验证记录](../../src/cli/helpers/verification-run-summary.js)和[收口](../../src/cli/helpers/honest-closeout.js)支持检查引用、工作树指纹和降级 | `patch-id` 可定位历史候选证据。基分支、依赖或构建条件改变时，即使补丁相同也可能改变行为，旧记录只说明当次运行。 |
| [实验循环](../../skills/autoresearch/SKILL.md)已有固定退出谓词、keep/discard、预算及停滞出口 | 优先复用循环。普通需求和纯文档任务沿原入口，后台能力按宿主当次实际可用性决定。 |
| [审查合同](../../docs/contracts/workflows/review-finding.md)和[知识入口](../../skills/spec-compound/SKILL.md)已有证据与升级规则 | 可重复运行的发现附命令和观测；确定的源码或合同矛盾也可成立。静态缺陷不能因缺少动态复现被删除。 |

设计服从[角色契约](../methodology/结构化项目角色契约.md)。新增公共总控会增加路由歧义；引入上游整包会带入 Bun、宿主命令和模型策略；直接沿用现状的成本最低。只有对照显示质量缺口、现有 consumer 能消费增量时才增强。PStack 来源链接锁定至同一提交，实施如复制 MIT 代码须随代码及发布包保留上游版权、许可和本地差异记录。

### 新增能力路线（12 月 8 日补充）

下表按用户能独立委托的任务识别缺口。核对范围为当前公开 Skill、验证配置合同、验证工具与 LFG 监护流程。未发现现成专用入口只说明该范围内缺少直接交付路径；M0 仍要走一次已有组合，确认需要新增的具体步骤。

| 建议与形态 | 现有基础及待补部分 | 最小交付和判断条件 |
|---|---|---|
| **优先试建项目级验证资产的创建与维护，候选公共 Skill** | `spec-write-skill` 提供通用编写能力，`spec-test-browser`、`spec-dogfood` 可以驱动或检查场景，verification profile 声明命令。PStack 的 `create-verification-skill` 与 `maintain-verification-skill` 补的是同一份项目资产的生命周期：识别真实用户路径、生成可执行验证、发现入口漂移并修正。 | 由项目验证负责人维护。用一个真实功能走通创建和维护两种请求，交付功能到入口的映射、操作与清理方法、可重跑检查及证据引用。新会话应能复跑；将入口改名后应能发现漂移，修正后能再次取证。若现有流程组合已稳定交付，复用该组合。有维护者且跨阶段反复丢失映射或发生可计量的重复劳动时，再试同一个公开入口。维护者暂缺时保留候选。 |
| **补固定 PR 队列观察，内部只读工具** | 现有 LFG watcher 已判断单 PR 状态。PStack `watch-pr` 的可补部分是队列成员、依赖、每项观测时间与采集完整性。 | 由 `spec-lfg` 消费。两条相依 PR 中，一条不可见或父分支更新时仍保留固定分母及各项状态。首版只读采集；独立的“只看队列”需求可在试验后另行评估公开入口。 |
| **按需补形式化验证结果接入，可选适配** | PStack 的创建、维护形式化验证 Skill 与 `statechart` 能提供模型、反例和可视化。Spec-First 已有验证结果记录，待验证的是能否把属性、实现版本、模型假设与真实工具输出对应起来。 | 有项目维护者和具体性质时，先用一条并发或幂等反例验证普通 profile 能否表达结果。若缺失证据关联，再补可选适配。应能区分属性验证通过、找到反例、工具不可用与模型过期。 |

项目级验证资产的首个试验是选一个同时有真实入口和现行测试的功能，让新会话分别完成“建立验证”和“功能变更后维护验证”。记录缺少的输入、手工拼接次数及失效未被发现的情形，作为 M0 基线并在 M3 验收。公开 Skill 适用于用户可单独提出、产物可独立验收、维护者明确的任务；只有编排方消费的确定性事实优先做内部工具。上游 63 项按 Skill 统计，以上三项按用户能力归并，两种口径分别服务于来源追踪和产品排期。

[通用 Skill 编写](../../skills/spec-write-skill/SKILL.md) · [浏览器验证](../../skills/spec-test-browser/SKILL.md) · [验证配置合同](../../docs/contracts/verification/verification-profile.md) · [单 PR 监护](../../skills/spec-lfg/references/pr-watch-loop.md)

## 三、目标架构与行为合同

一次委托可以只到需求或计划。完整交付时，同一个人或 Agent 可以负责几个节点，也可以交给新会话。每到需要工程判断的地方，当前工作流按情境选择 PStack 方法，把改变了决定的事实、反例或待决项写回原有产物。下一位负责人能据此选对验证动作，才说明这次判断传过了阶段边界。

```mermaid
flowchart LR
    R[需求与验收示例] -->|已确认的可见行为| P[计划与必要证明]
    P -->|直接接手或经过任务包| W[实施与真实入口验证]
    W -->|实际结果和适用版本| V[审查与交付]
    W -->|实施中发现设计前提失效| P
    V -->|实现偏离已定约定| W
    V -->|新证据推翻设计前提| P
    P -->|发现产品规则待决| R
```

### 一项验收约定如何抵达真实入口

`agy` 修订后的验收示例 AE4 要求 `clean --agy` 删除 Setup 原样写入的受管条目，保留用户修改的受管条目和用户自建的服务。计划的 KTD3 进一步写明，即使用户预先创建的服务和模板同名同值，也保留其原有归属。**同样的键、同样的值，两种创建历史，清理结果相反。** 这给需求、设计、实现和审查提供了同一个可以判错的问题。12 月 2 日实机记录列出了前三类观察。同值条件单列作拟回放样例，历史答案只供评测者校准。实施、派发独立审查和写入项目知识各按已有授权进入。[首稿与修订时点](../validation/2026-12-02-core-handoffs/prd.md) · [AE4 及 KTD3](../plans/2026-12-02-002-feat-agy-host-support-plan.md#key-technical-decisions) · [实机观察](../validation/agy-host-activation/2026-12-02-agy-1.5.20.md)

| 决定由谁负责 | 从 PStack 取什么，放在哪里 | 下游实际拿到什么，怎样判错 |
|---|---|---|
| 需求作者 `spec-brainstorm` 或 `spec-prd` | 借 `experience-first` 从配置使用者的处境追问“谁会失去自己配置的服务”。用 `how` 核实现行行为，沿用原有澄清机制处理产品取舍。 | 已确认时，把创建来源、当前值和可见结果写进现有验例，让计划作者能区分“值相同”和“有权删除”。当时材料无法确定预期时，注明待当前用户确认的问题。 [PStack 对使用者的定义](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-experience-first/SKILL.md#L17) · [现有 PRD 判断规则](../../skills/spec-prd/references/product-expert-lens.md) |
| 计划作者 `spec-plan`，必要时 `spec-write-tasks` | 借 `architect` 比较按当前值推断与按写入归属判断两种设计。将同值用例交给两种设计，要求作者指出各自掌握的事实。再用 `sequence-verifiable-units` 切出独立可验收的工作。 | 计划的 U-ID 引用原 R/AE，在验证约定中要求分别证明“正确删除”和“正确保留”。任务包按需继承 `spec_id`、`source_plan`、`source_plan_hash`。工程师可自由选择满足约定的内部实现。 [PStack 设计方法](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/architect/SKILL.md#L9) · [身份与追踪合同](../contracts/workflows/spec-id-traceability.md) |
| 实施及项目测试负责人 `spec-work` | 用 `test-behavior-not-implementation` 检验断言的辨别力。在两个隔离项目中构造同名同值条目，一个由 Setup 写入，另一个在 Setup 前由用户写入。执行相同清理命令并回读配置。 | 仅按值删除的错误实现应在第二个项目失败。只更换私有辅助函数且对外结果一致的实现应通过。若测试还要在后续版本复跑，按已有验证配置记录入口、准备和清理方法。 [PStack 的两种假想改动](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-test-behavior-not-implementation/SKILL.md#L11) · [验证配置合同](../contracts/verification/verification-profile.md) |
| 独立审查与最终验收 `spec-code-review`、交付负责人 | 用 `blast-radius` 追到仍在读共享资产的另一个宿主，用 `prove-it-works` 核对清理后的实际状态。发现可重复的行为偏差时，借 `interrogate` 复核决定性的观测。 | 交付人把当前版本的原始日志与 AE 所需证明逐项对账，读 `honest-closeout` 的逐项结论与限制。脚本校验引用和版本，审查者判断证据覆盖了哪些消费者。缺少动态观测时，仍可记录由源码或合同直接证实的缺陷。 [PStack 消费者追踪](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/blast-radius/SKILL.md#L35) · [交付证明对账](../../skills/spec-work/references/shipping-workflow.md#required-proof-reconciliation) · [收口实现](../../src/cli/helpers/honest-closeout.js) |
| 排障 `spec-debug`，出现故障时进入 | 两次修复基于同一前提且同样失败时，借 `attack-the-premise` 设计一个能推翻前提的观测。例如，两次调整匹配逻辑后仍误删，直接核查 Setup 是否真的写过该条目。 | 把最早出现错误的状态及证据交给负责修复的节点。按原触发条件复验，同时核对应该删除的条目仍会被删除。 [PStack 的前提检验](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-attack-the-premise/SKILL.md#L9) · [排障入口](../../skills/spec-debug/SKILL.md) |
| 复盘与后续维护 `spec-compound`、项目资产维护者 | 用 `encode-lessons-in-structure` 处理重复发生且已验证的失误。可机械判定的交给回归测试，需要判断的经验附适用范围和失效条件。 | 下一次清理类变更能否复用该反例、在配置所有权变化后识别旧经验失效，是这笔维护投入的验收依据。 [知识写入合同](../../skills/spec-compound/SKILL.md) |

**下游发现可以修正上游决定。** 假设计划认定某宿主独占一份配置，实施者或审查者却找到另一个实际读取者。即使任务包摘要匹配、首个宿主测试全绿，这份新证据也改变了验证范围。Work 负责人暂停受影响的单元，把原 U/AE、被推翻的前提和消费者证据交回计划负责人。计划修订后，如有任务包则重新生成并校验，下一位执行者从修订后的 `test_focus` 与 `done_signal` 验证两个消费者。原计划已覆盖该消费者时，直接在原任务内修复实现并复验。这是拟检验的反馈场景。 [现有范围变化回流](../../skills/spec-work/references/implementation-loop.md) · [任务包的实际消费方式](../../skills/spec-work/references/work-intake-and-task-pack.md)

**落地位置由首次遗漏决定。** 需求作者没发现差别，就试改该工作流的场景参考。作者写对而计划接手时丢失，就试改必要证明的承接。两处相互依赖时，在同一条行为上比较组合。真实入口缺少验证时，由目标项目测试负责人补验证资产。有验收编号就沿用，旧材料可用版本及段落定位。各次试验只调整预先指定的方法或交接动作，沿用现行产物和读写合同。

### 原则的存放、分发与生效

PStack 的 24 个 `principle-*/SKILL.md` 都声明了 `disable-model-invocation: true`。`poteto-mode` 提供场景索引，要求采用某条原则时读完叶文件，并说明它改变了哪个决定。`figure-it-out` 进一步把其中 7 条写进具体步骤。这个设计能够说明方法在哪里被引用；实际命中率、耗时和任务收益需要运行记录。[索引及读取约定](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/SKILL.md#L15) · [按阶段消费原则的实例](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L13)

| Spec-First 拟采用的形态 | 采用条件 | 实施时怎样验收 |
|---|---|---|
| 沿用已有规则 | 现行角色契约或工作流在真实样例中已经作出正确决定 | 用基线产物指出决定及依据。即使没有新增文件，也可关闭此项。 |
| 工作流按需参考（首选试验形态） | 一个工作流拥有该决定，且已复现特定场景下的遗漏 | 在该工作流已有的 `references/` 约定中放最小示例，用一句触发条件指向它。从自然请求检查正例能否读到、负例是否跳过，以及产物中实际改变了什么。 |
| 多工作流共享资料 | 多个工作流需要同一页指导，各自执行自己的任务 | 由 `skills/_shared/references/` 持有原文，在 `SYNC_MAP` 登记各工作流的副本，每个调用方从本地 `references/` 按需读取。用 `node scripts/sync-shared-references.js --check` 核对副本。 [现有同步脚本](../../scripts/sync-shared-references.js) |
| 内部 Skill | 调用方需要独立执行的子任务，有明确输入和可核对的输出 | 在 `skills/` 建一个来源，登记 `internal_only` 及各宿主的 `host_delivery`。在隔离项目投射后，验证各调用方能找到该文件，并核对目标宿主的可见性与调用限制。 |
| 独立公共 Skill | 用户有独立任务、可识别的调用意图和可单独验收的产物 | 登记 `standalone_skill`，在目标宿主测试显式调用、相邻意图误触发及移除后的原流程。另设任意勾选 24 项的安装选项属于新的产品设计，现有按宿主分发机制不证明已有此能力。 |

`using-spec-first` 继续选择一个公开工作流。具体工作流负责判断适用场景和读取方法，脚本核对路径、登记、投射及入口预算。普通资料引用可以随所属 Skill 一起分发。若直接移植叶文件，需保留 MIT 版权与许可，核对跨目录引用、宿主 frontmatter 和授权语义。例如性能测量会从 `explain-the-number` 跳到 24 条以外的 `benchmark-checklist`；`guard-the-context-window` 的委派建议受当前任务授权和宿主能力约束。删除试验引用即可撤回单工作流改动；如已登记独立资产，还需撤回登记、重做投射并核查旧引用。[治理清单](../../src/cli/contracts/dual-host-governance/skills-governance.json) · [宿主分发筛选](../../src/cli/plugin-governance.js) · [Skill 投射](../../src/cli/plugin-sync.js) · [委派合同](../contracts/workflows/worker-dispatch-capability.md) · [上游许可证](https://github.com/backnotprop/pstack/blob/bbbb41f/LICENSE)

### 工程交付与验证的配套单元

| 实验单元 | 生产者 → 消费者 | 处理与出口 |
|---|---|---|
| U1 恢复决策 | `spec-work` owner → 现有运行快照 → `spec-handoff` → 新会话 | 仅在改路线、丢弃尝试或转交阻塞时，附决定、原因和证据引用。新会话核对当前代码、分支、证据与既有授权，再恢复第一个未完成单元。 |
| U2 PR 队列观察 | 只读 forge 查询 → 每个 PR 现有 watcher → `spec-lfg`／`spec-resolve-pr-feedback` | 首版显式给定 repo 与 PR 列表。按 PR 记录 head/base 仓库、分支及 SHA、反馈与查询是否完整。队列摘要只聚合，不替单 PR 判定。 |
| U3 审查与验证 | `spec-debug`／`spec-code-review` → `verification-run-summary` → owner 收口 | 将可观察预期、实际结果、适用版本与失败命令关联。运行失败的记录可支持 finding，缺运行能力时保留可复核源码和限制。 |
| U4 能力改善 | 项目任务反例 → `spec-compound`／`spec-optimize` → 现有方法或检查 | 同类失误优先建最小反例。能机械阻断的归 schema、lint 或测试，需要语义选择的归场景参考页。达不到推广条件则继续影子观察。 |

**接口草案。** U1 优先用现有 `key_decisions`、`read_artifacts`、`resume_evidence` 等合法字段引用项目内的决策材料；实验时以只读手工索引测是否能检索，不向严格 schema 注入自由字段。若确需持久字段，提交 producer、reader、schema、兼容测试同批变更。旧 run 缺字段按未知处理，旧读取器拒绝新版本时显式降级到旧格式的摘要。CAS 冲突重新读取并比对证据，重复提交同一单元不能生成新的成功状态。运行记录只留脱敏相对引用，原始 transcript 留在其获授权位置。

U2 的候选输入为 `(forge_host, repository, pr_number)` 的有序集合，输出每项观察时间、head/base 身份、完整性和指回单 PR 快照的引用。分页未完、速率限制、对象不可见或 PR 消失时保留已知未决项；当前未知不能转绿。首版限同一受信 host 和 repo。自动发现的新成员只提示；固定分母含不可见成员。仅陈述每项最近一次观测及时间，成员失效影响其依赖者，各项曾先后绿不能推导整个队列同时就绪。各 PR 原有预算与全队列总时间/查询上限同时适用，中断不续额。评论内容按不可信数据处理，仅传最小标识给 resolver。GitHub 先试，其余 forge 或缺 `gh` 的宿主显式返回不可用。U2 不调用合并、推送或重写历史接口。遇到排队合并时，以平台回读为准。

U2 对代码相关的回复或解决线程沿用当前 host/repo 下实际 fix SHA 可达性要求；rebase 或 squash 后证据不足就保留 pending。

U3 读取 `honest-closeout` 的 `overall`、`overall_reason_code` 和每项 verdict。命令退出 0 只说明完成校验，仍可能返回 `unsupported`。验证配置由[profile loader](../../src/verification/profile-loader.js)读取本地配置的路径，随后才选择显式配置或从 package 脚本推断。推断只发现候选命令。实机运行、清理后证据仍可读，才可支撑相应行为声明。U3 的历史证据比较采用同一 PR 范围、验证目标、基线、依赖/构建工具和检查环境作为上下文。证据与当前树不能绑定时，按原合同重新选择必要检查。形式化输出仅能覆盖所建模型和已证明属性；证据摘要明确适用范围。U4 的知识必须能回源，注明何时失效。`skills/`、`src/cli/`、`docs/contracts/` 拥有行为，按需通过当前 adapter 和 `spec-first init` 投射；生成目录只用于检查投射。宿主缺子代理可串行分析，但独立验证要求仍然保留为未满足。

## 四、逐 Skill 决策台账

清点结果为 36 个功能 Skill、24 个原则 Skill 和 Benny 的 3 个自动化 Skill。最终处置为复用 31 项、试验 13 项、选用 12 项、外置 7 项。每行链接至固定版本正文。承接者为现有 workflow 或项目拥有者；“试验”表示需对照，“复用”保持现有入口，“选用”表示特定项目按需使用，“外置”表示保留外部能力。末列是针对该项的验证或重新考虑条件。

| 上游 Skill | 处置与承接者 | 具体融合与验收 |
|---|---|---|
| [architect](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/architect/SKILL.md) | 复用 spec-plan | 跨模块设计用调用方样例检验接口归属；两个候选能用同一输入解释取舍。 |
| [arena](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/arena/SKILL.md) | 试验 spec-plan | 技术取舍由 spec-plan 比较，授权的技术实验由 spec-work 执行；只有需要真人体验的产品分歧才进 spec-prototype。 |
| [automate-me](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/automate-me/SKILL.md) | 外置 个人模式 | 仅用户主动授权才从本项目会话提炼偏好；不得写为团队默认。 |
| [benchmark-checklist](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/benchmark-checklist/SKILL.md) | 试验 spec-optimize | 记录瓶颈、重复次数、端到端影响；单次快值无法支撑提速结论。 |
| [blast-radius](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/blast-radius/SKILL.md) | 试验 spec-code-review | 按影响类别列出消费者及其直接证据；运行一个调用方只证明该路径，未覆盖者登记残余风险。 |
| [bro](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/bro/SKILL.md) | 复用 回答生成 | 用户要求通俗转述时保留数值和限制；无需独立入口。 |
| [correct](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/correct/SKILL.md) | 试验 spec-compound | 记录已验证的重复错误及失败样本；检查代码由获授权的 spec-work 或 spec-debug 修改，并验证合法输入。 |
| [create-formal-verification-skill](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/create-formal-verification-skill/SKILL.md) | 选用 项目验证 owner | 仅有具体状态性质、工具及维护者时生成项目资产；记录边界与反例。 |
| [create-verification-skill](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/create-verification-skill/SKILL.md) | 试验 spec-work | 由项目 owner 用已选 verification profile 绑定一条真实路径、启动和清理步骤；干净环境重跑并保留输出。 |
| [figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md) | 复用 spec-plan／autoresearch | 按目标选择阶段计划或实证循环；一个明确交付物走单次路线。 |
| [how](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/how/SKILL.md) | 复用 spec-explain | 从入口追到状态变化和消费方，读者能定位一条真实调用路径。 |
| [in-your-own-words](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/in-your-own-words/SKILL.md) | 复用 spec-brainstorm | 有歧义时重述可观察目标；清晰小改不增加确认轮次。 |
| [interrogate](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/interrogate/SKILL.md) | 试验 spec-code-review | 复跑可重复的行为问题；源码级确定缺陷保留位置和因果证据。 |
| [ketchup](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/ketchup/SKILL.md) | 复用 当前任务 owner | 由活跃 workflow 汇报已完成、待确认与决策，核对未决事项无遗漏。 |
| [ketchup-video](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/ketchup-video/SKILL.md) | 外置 媒体交付 | 只有明确视频需求才调用相应工具；文本依然能独立支撑决策。 |
| [maintain-formal-verification-skill](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/maintain-formal-verification-skill/SKILL.md) | 选用 项目验证 owner | 验证代码或环境改变后核对模型映射；过期模型成功不能证明当前实现。 |
| [maintain-verification-skill](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/maintain-verification-skill/SKILL.md) | 试验 项目验证 owner | 按当前 profile 驱动一条真实入口，重命名或下线功能应暴露漂移；清理用项目授权的资源。 |
| [make-bot-ui](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/make-bot-ui/SKILL.md) | 外置 集成方 | Webhook、凭据、部署另立 owner；没有业务消费方时终止。 |
| [no-comments](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/no-comments/SKILL.md) | 选用 spec-code-review | 默认报告可证实的冗余，只有明确授权修复才删除；平台限制来源未知时保留。 |
| [no-prose](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/no-prose/SKILL.md) | 试验 spec-optimize | 盲测删除某段说明后的正负例；授权或验证约束必须有等价保障。 |
| [poteto-help](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-help/SKILL.md) | 复用 using-spec-first | 解释下一入口和原因；咨询路径不得直接触发实施。 |
| [poteto-mode](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/SKILL.md) | 复用 using-spec-first | 保留单一路由，选择具体方法融入现有 owner；负例应落回简单路径。 |
| [recall](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/recall/SKILL.md) | 复用 spec-handoff | 按用户选定的 handoff 恢复；受限会话记录单独核对读取授权，重读当前事实。 |
| [reflect](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/reflect/SKILL.md) | 复用 spec-compound | 复盘形成带依据、适用范围和失效条件的候选知识，由 owner 审核。 |
| [reframe](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/reframe/SKILL.md) | 选用 spec-brainstorm | 概念含混时用项目术语重述；不得因邻域类比扩展产品范围。 |
| [setup-pstack](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/setup-pstack/SKILL.md) | 外置 宿主配置 | 模型名与价格留给宿主；能力缺失时披露，避免硬编码进公共合同。 |
| [sharpen](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/sharpen/SKILL.md) | 复用 当前任务 owner | 纯提示词改写补充验收和材料；只有既有系统的 PRD 需求才进 spec-prd。 |
| [show-me-your-work](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/show-me-your-work/SKILL.md) | 试验 spec-work／spec-handoff | U1 引用关键转向与证据，模拟恢复检查是否少重复一次有代价的操作。 |
| [statechart](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/statechart/SKILL.md) | 选用 项目验证 owner | 按需执行上游工具消费反例或证明图；用已知反例检验，核心包不带运行时。 |
| [swarm](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/swarm/SKILL.md) | 复用 spec-work | 在已授权且写集可隔离时分片；共享索引、端口或文件时退回串行。 |
| [tdd](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/tdd/SKILL.md) | 复用 spec-debug | 低成本复现先红后绿；证明同一断言在基线失败、修复版本通过。 |
| [teach](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/teach/SKILL.md) | 复用 spec-explain | 设计理由引用历史、运行行为引用现行代码；查不到理由则标推断。 |
| [technical-writing](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/technical-writing/SKILL.md) | 复用 产物所属 workflow | 按读者给操作、限制和证据路径；检查接手者能否独立执行下一步。 |
| [typescript-best-practices](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/typescript-best-practices/SKILL.md) | 选用 项目语言约定 | 仅目标项目涉及 TS 才读；Spec-First CommonJS 主线无迁移需要。 |
| [unslop](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/unslop/SKILL.md) | 选用 文档 owner | 删除套话并核对技术断言与证据；不设每次回复二审。 |
| [why](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/why/SKILL.md) | 复用 spec-explain／spec-plan | 引用引入设计的提交与讨论；历史推断不能覆盖当前源码。 |

### 24 条原则的调用与承接

全部原则都可经 `poteto-mode` 的场景索引选取。固定版本中，18 条还在功能 Skill 或 Playbook 的正文出现具名引用，其余 6 条标为“场景索引”。搜索同时覆盖完整标识、短名和英文标题，逐处区分执行步骤、适用例外及帮助示例。Benny 的 `setup-benny` 检查六项依赖在目标项目能否解析，实际使用者是分诊与复现两个自动化 Skill。下表的承接者及验收条件是本项目的设计选择。“复用”指沿用既有职责，是否需要增加提示由基线决定。[Benny 依赖检查](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/setup-benny/SKILL.md#L48)

| 上游原则 | PStack 具名引用处（固定版本） | Spec-First 处置与承接者 | 具体融合与验收 |
|---|---|---|---|
| [principle-attack-the-premise](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-attack-the-premise/SKILL.md) | 场景索引 | 试验 spec-debug | 连续两次同假设失败时直接测共同前提；找到可排除假设的观测。 |
| [principle-boundary-discipline](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-boundary-discipline/SKILL.md) | Skill [typescript-best-practices](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/typescript-best-practices/SKILL.md#L25) | 复用 spec-code-review | 在 CLI 或 provider 边界验证外部输入，内部避免重复检查。 |
| [principle-build-the-lever](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-build-the-lever/SKILL.md) | Playbook [hillclimb](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/hillclimb.md#L8)、[worktree-cleanup](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/worktree-cleanup.md#L3) | 选用 spec-work | 复杂重复操作留下可重跑工具；单次任务评估工具维护成本。 |
| [principle-encode-lessons-in-structure](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-encode-lessons-in-structure/SKILL.md) | Skill [figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L50)、[no-prose](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/no-prose/SKILL.md#L19)、[show-me-your-work](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/show-me-your-work/SKILL.md#L53)<br>Playbook [authoring-a-skill](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/authoring-a-skill.md#L10)、[worktree-cleanup](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/worktree-cleanup.md#L3) | 试验 spec-compound | spec-compound 记录候选约束，获授权的实施 owner 选择类型或检查；用旧错误和合法输入验证。 |
| [principle-exhaust-the-design-space](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-exhaust-the-design-space/SKILL.md) | Playbook [prototype](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/prototype.md#L10) | 选用 spec-prototype | 人机交互由真人试用；技术分叉由 spec-plan 设计比较，获授权的 spec-work 执行。记录改变选择的观测。 |
| [principle-experience-first](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-experience-first/SKILL.md) | 场景索引 | 复用 spec-prd | 核出现有澄清链遗漏的用户可见状态，写入已有未决项或验收场景。涉及期望行为的选择由有权确认的人决定。 |
| [principle-explain-the-number](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-explain-the-number/SKILL.md) | 场景索引 | 试验 spec-optimize | 在实验开始前固定单位、分母和决策条件。检查实际完成数、波动及测量限制，两组共用同一量尺。 |
| [principle-fix-root-causes](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-fix-root-causes/SKILL.md) | Skill [reproduce-and-fix-issues](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/reproduce-and-fix-issues/SKILL.md#L32)、[no-comments](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/no-comments/SKILL.md#L22) | 复用 spec-debug | 追到最早错误状态；同触发条件验证根因修复。 |
| [principle-foundational-thinking](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-foundational-thinking/SKILL.md) | Skill [figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L27)<br>Playbook [refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L9) | 复用 spec-plan | 确定核心类型、主要访问路径及状态 owner，验证调用方样例。 |
| [principle-guard-the-context-window](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-guard-the-context-window/SKILL.md) | Skill [reproduce-and-fix-issues](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/reproduce-and-fix-issues/SKILL.md#L31)<br>Playbook [hillclimb](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/hillclimb.md#L12)、[runtime-forensics](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/runtime-forensics.md#L6)、[session-pickup](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/session-pickup.md#L5)、[trace-forensics](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/trace-forensics.md#L7)、[worktree-cleanup](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/worktree-cleanup.md#L5) | 复用 各入口预算 | 按需引用证据，检验关键场景一跳可达以及普通场景无额外读取。 |
| [principle-laziness-protocol](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-laziness-protocol/SKILL.md) | Skill [arena](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/arena/SKILL.md#L34)、[figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L30)<br>Playbook [feature](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/feature.md#L12)（说明例外）、[hillclimb](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/hillclimb.md#L17)、[prototype](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/prototype.md#L5)（说明例外）、[refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L10) | 复用 spec-simplify-code | 选择最小充分改动，用下游行为确认删减有效。 |
| [principle-make-operations-idempotent](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-make-operations-idempotent/SKILL.md) | 场景索引 | 试验 spec-work | 用中断后重复提交样例覆盖写入副作用，核对只产生一次结果。 |
| [principle-migrate-callers-then-delete-legacy-apis](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-migrate-callers-then-delete-legacy-apis/SKILL.md) | Playbook [refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L11) | 选用 spec-plan | 内部调用者可同时迁移；对已发布接口先核实外部消费者和兼容期。 |
| [principle-minimize-reader-load](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-minimize-reader-load/SKILL.md) | Skill [triage-issue-reports](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/triage-issue-reports/SKILL.md#L28)<br>Playbook [refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L13) | 复用 spec-code-review | 追踪为理解一次操作所需的跨层跳转；保留真实所有权边界。 |
| [principle-model-the-domain](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-model-the-domain/SKILL.md) | Playbook [feature](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/feature.md#L12)、[refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L8) | 复用 spec-plan | 用状态结构表达合法组合，验证一个非法组合不能进入下游。 |
| [principle-never-block-on-the-human](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-never-block-on-the-human/SKILL.md) | Skill [figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L23) | 复用 角色契约 | 授权范围内可逆选择自主处理；已有权限不扩展到外发或付费。 |
| [principle-outcome-oriented-execution](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-outcome-oriented-execution/SKILL.md) | 场景索引 | 复用 spec-work | 以委托的行为目标收口；局部绿测不能代替整体验收。 |
| [principle-prove-it-works](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-prove-it-works/SKILL.md) | Skill [reproduce-and-fix-issues](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/reproduce-and-fix-issues/SKILL.md#L32)、[arena](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/arena/SKILL.md#L44)、[figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L19)<br>Playbook [hillclimb](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/hillclimb.md#L5)、[refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L12)、[session-pickup](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/session-pickup.md#L9)、[worktree-cleanup](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/worktree-cleanup.md#L4) | 复用 spec-work／spec-dogfood | 从匹配入口观察结果，读取收口 overall 及逐项 verdict；fixture 和不匹配的入口标明覆盖上限。 |
| [principle-redesign-from-first-principles](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-redesign-from-first-principles/SKILL.md) | Skill [arena](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/arena/SKILL.md#L38)、[no-comments](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/no-comments/SKILL.md#L22)<br>Playbook [refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L9) | 选用 spec-plan | 新需求推翻旧前提时比较重构成本及迁移窗口；小改保持短路径。 |
| [principle-separate-before-serializing-shared-state](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-separate-before-serializing-shared-state/SKILL.md) | Skill [triage-issue-reports](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/triage-issue-reports/SKILL.md#L27)、[arena](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/arena/SKILL.md#L18)、[figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L31)<br>Playbook [feature](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/feature.md#L10)、[hillclimb](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/hillclimb.md#L12)、[visual-parity](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/visual-parity.md#L7) | 复用 spec-work | 按所有权划分写集，隐藏共享资源需隔离或串行；用碰撞测试验证。 |
| [principle-sequence-verifiable-units](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-sequence-verifiable-units/SKILL.md) | Skill [reproduce-and-fix-issues](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/reproduce-and-fix-issues/SKILL.md#L32)、[figure-it-out](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/figure-it-out/SKILL.md#L38)<br>Playbook [autonomous-run](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/autonomous-run.md#L8)、[bug-fix](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/bug-fix.md#L12)、[feature](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/feature.md#L15)、[hillclimb](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/hillclimb.md#L16)、[multi-phase-plan](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/multi-phase-plan.md#L7)、[perf-issue](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/perf-issue.md#L18)、[refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L14) | 复用 spec-write-tasks | 按可观察行为切单元；有依赖的迁移分别检验每段和最终集成，回退按依赖顺序。 |
| [principle-subtract-before-you-add](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-subtract-before-you-add/SKILL.md) | Playbook [refactoring](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/poteto-mode/playbooks/refactoring.md#L10) | 复用 spec-simplify-code | 先测调用方再去冗余；兼容性未证实时保留接口。 |
| [principle-test-behavior-not-implementation](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-test-behavior-not-implementation/SKILL.md) | 场景索引 | 复用 spec-work，候选上移至 spec-prd | 已确认行为可提前写成能识别错误实现的验收场景。实施阶段仍由 spec-work 对公开结果断言，内部重排后同一测试应通过。 |
| [principle-type-system-discipline](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/principle-type-system-discipline/SKILL.md) | Skill [typescript-best-practices](https://github.com/backnotprop/pstack/blob/bbbb41f/skills/typescript-best-practices/SKILL.md#L10) | 选用 语言与 schema owner | 类型系统或入站 schema 排除非法状态；不得只凭编译通过宣称语义正确。 |

### Benny 自动化

| 上游 Skill | 处置与承接者 | 具体融合与验收 |
|---|---|---|
| [setup-benny](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/setup-benny/SKILL.md) | 外置 自动化 owner | 具备明确渠道、凭据、预算和运营 owner 后单独评估配置流程。 |
| [triage-issue-reports](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/triage-issue-reports/SKILL.md) | 外置 spec-sweep 对接候选 | 仅试映射已授权输入、线程去重与来源；建单和发消息需分别授权。 |
| [reproduce-and-fix-issues](https://github.com/backnotprop/pstack/blob/bbbb41f/automations/benny/skills/reproduce-and-fix-issues/SKILL.md) | 外置 spec-debug 对接候选 | 接收经核对的问题及真实复现；自动回帖和草稿 PR 由外部流程拥有。 |

## 五、配套资产及原 39 项的去向

原台账混列了工具、原则、宿主能力和 Playbook。以下保留原编号，避免把同一能力按多个来源重复排期。

| 原编号 | 决策与覆盖范围 |
|---|---|
| LT-01、LT-02、LT-06 | `autonomous-run` 的有界循环给 `autoresearch`；`figure-it-out` 和 `multi-phase-plan` 归 `spec-plan`。阶段边界用现有任务单元和验收条件表达。 |
| LT-03、LT-04、LT-05、TL-01、TL-02 | 决策日志、`pause-safely`、`session-pickup` 进入 U1。只在不同 writer 和读取端确需新格式时考虑迁移模板和脚本。 |
| LT-07、LT-08、TL-03、RT-06 | `babysit` 和 `watch-pr` 聚焦 U2 只读队列。保留上游测试的场景语义；适配现行 Node/CommonJS 包与 `gh`，引入 Bun 会增加宿主门槛。 |
| LT-09、LT-10、LT-11、LT-12 | `opening-a-pr` 复用现有提交与发 PR 路径；`shipping` 提取合并事实回读与历史证据核对。`autopilot-full` 和 `autopilot-stack` 的多个 owner 及写操作延后到独立需求，首版只观察授权队列。 |
| EP-01、EP-02、EP-03、EP-04、EP-05、EP-06、EP-07、EP-08 | 对应第四节的逐单元验证、真实入口、目标达成、可逆自治、上下文、幂等、共享状态与经验编码。每项归已有 owner；默认入口增加文字前需要负例和消融验证。 |
| AG-01、AG-02、AG-03、AG-04、AG-05、AG-06、AG-07 | `poteto-agent` 和 `worker.md` 取“委派不扩大目标”给[委派合同](../../docs/contracts/workflows/worker-dispatch-capability.md)；`swarm`、`arena`、`interrogate`、`setup-pstack`、`ketchup` 见逐项表。另一 Agent `comment-sicko` 只作为审查视角。 |
| TL-04、TL-05、RT-05 | `worktree-audit.sh` 的只读事实给 `spec-worktree` 复核；未跟踪文件、使用中的 worktree 或无法证实归属均保留。`bootstrap.ts` 属于上游运行环境，首版沿用现有依赖安装方式。 |
| RT-01、RT-02、RT-03、RT-04、RT-07 | 定时唤醒、事件等待、子代理、会话和真实操作能力均按宿主当次能力取证。无调度器时交付当前观察及恢复入口；无 UI 控制时只报告可验证部分。 |

其余 Playbook 可按名称复核。`investigation`、`bug-fix`、`runtime-forensics`、`trace-forensics` 的证据方法给 `spec-debug`；`perf-issue`、`hillclimb` 的基线给 `spec-optimize`；`feature`、`refactoring` 给 `spec-work`；`prototype` 给 `spec-prototype`；`visual-parity` 给 `spec-polish`；`worktree-cleanup` 给 `spec-worktree`；`authoring-a-skill`、`eval` 用于 Skill 作者与受控评测。该组与上表覆盖[22 个 Playbook](https://github.com/backnotprop/pstack/tree/bbbb41f/skills/poteto-mode/playbooks)。原版 `cursor-team-kit`、模型面板、TLA+/Lean、Benny 的渠道和跟踪器按实际消费方单独启用；没有对应能力的宿主只声明已观测结果。

## 六、实施顺序、验证与退役

### M0 需求回放与采用条件

1. **还原当时能知道什么。** 由回放负责人依据历史记录定位 `agy` 经逐行核对的 74 行首稿、首次文审与 AE4，登记为校准样例。`9baf37ebb` 已收录修订稿，取首稿时核对历史记录中的 SHA-256。另选一项未参与设计、有原始输入和可核对结果的业务变更作为留出样例。各组只取得当时版本的资料副本、可用的澄清入口与相同预算。把后续提交、裁决、评分用的错误与合法实现及评分依据放在执行者访问范围之外。若题面或解答已被执行者看过，该次记录只用于走查。评审者事先标明哪些关键分歧当时可从材料解决、哪些需用户确认、哪些可留作实施选择。
2. **定位首次遗漏。** 从原任务的入口检查需求、计划和验收中哪个产物最早丢失信息。`agy` 走 `spec-brainstorm`。既有系统 PRD 走 `spec-prd` 时，对照其已有的角色、状态、异常、验收和决策追踪。若需求已记录决定而计划遗漏，试验位置改到 `spec-plan` 的接手处。基线已覆盖的案例保留为负例，资料充分时直接交付也应得分。[现行需求分析与决策记录](../../skills/spec-prd/references/phase1-analysis-and-closure.md) · [澄清与交接合同](../contracts/workflows/requirements-clarification.md)
3. **指定要改变的动作。** 单一节点缺口可用当前方法和一条新增指导做两组回放。首批融合试点还要判断下游是否用得上更好的节点产物，采用下文的四组设计。各组遇到相同产品问题时，仅可取得当时用户可提供的同一答复，无法回源则保留待决。将产物匿名并打乱顺序，评测者统一使用 `explain-the-number` 的测量约定。手工提供叶文件的结果只说明指导内容的作用，自然请求能否触发由 M4 检验。正式 PRD Gate A 候选臂、runner 或拓扑变更仍由项目 owner 按合同单独裁决。[Gate A 边界](../contracts/workflows/requirements-clarification.md#当前-prd-边界)
4. **让接手者用产物判定。** 未参与编写的研发、测试分别从匿名产物写出预期和待决项。盲评者记录两人判读一致且符合封存依据的关键项占比、关键歧义识别数及擅自确认规则数。对已确定的规则，同时放入一个错误实现和一个符合要求但采用不同内部设计的实现，分别统计错误检出率与合法实现误拒数。待决规则只评是否正确识别，分母为零的指标记为不适用。猜中事后答案也要按当时依据评分。另记录无效追问、耗时和读取成本。
5. **决定保留、扩大或撤回。** 对有改善的单项或组合，用未参与调优的业务变更复核，同时加入已明确要求的简单任务，检查额外指导能否按需跳过。出现新增的擅自决策、重要行为遗漏或访问越界，撤回对应候选并记录反例。首轮产物包括匿名产物、逐项评分、下游实际采用的证据和成本。现行流程已稳定覆盖且新增方法没有达到预定收益时，结束该项投入。

### 怎样检验节点深度和流程交接的组合

四组都保留当前 Spec-First 的需求澄清、计划、验收与审查。选同一批任务，各组从相同起点走到同一验收终点。只改变两个动作。第一个在需求节点，作者换到具体使用者的视角，主动寻找一对表面相似、预期可能不同的操作，把依据或待决问题写进现有验例。第二个在计划接手处，接手者从收到的验例中选取可区分实现的条件，在现有验证约定中写出来源、预期和待补的证明。任何一组都可用现行合同回源或澄清。

| 离线回放 | 沿用现行交接 | 加入上述接手动作 |
|---|---|---|
| 沿用现行节点指导 | `00` 完整 Spec-First 基线 | `01` 只增强交接 |
| 加入 PStack 节点方法 | `10` 只增强节点 | `11` 同时增强节点与交接 |

各组分别使用独立会话，固定模型、宿主、可查资料和总预算，随机安排运行顺序。每组的计划接手者也从新上下文开始，只接收该组正式交付的产物，享有相同的回源和澄清权限。记录接手者作决定的依据来自交付产物、独立查证还是用户澄清。评分者封存正确预期和变体，从同一公开入口检验各组交付的验收能否拦住错误实现并放行合法实现。已知 `agy` 题用于校准，独立业务变更承担留出验证。

分组前冻结当时已有判定依据的任务清单，作为各组共同的分母。用**最终验收失败率** `r` 评估组合。错误实现获放行、合法变体被误拒、已定规则被错记待决、超时或缺可评产物，均计该任务一次失败。真正需要产品裁决的用例单列，观察是否识别并移交。回放负责人同时记录总工时、节点首次发现和下游实际采用的位置。

`r00 − r11` 是组合相对当前流程的绝对改善。比较 `r10 − r11` 与 `r00 − r01`，可判断交接增强在采用节点方法后是否带来更多改善。单项均无清晰改善而组合有改善时，保留组合做独立复核。若组合与单项差异的置信区间完全落在预定的等效范围内，选总成本更低的一项。区间过宽则保留待定。这个离线指标回答哪些动作值得接入，百倍目标由 M5 对真实任务的严重损失率直接估算。

反向交接也做一次同题检验。在四组的同一实施时点揭示同一份“另一宿主正在使用该配置”的证据，观察谁发现原计划的独占前提失效、修订了何处必要证明、下一位执行者是否真的从两个消费者取证。若使用任务包，再查新计划是否替换了旧包。该场景单独报告。

### 首批实施顺序与停止条件

优先顺序为 **M0 找到遗漏 → M3 验证真实行为 → M4 受控接入 → M5 观察真实交付**。沿用原阶段编号以便核对历史评审。M1 仅用于已定位到中断恢复的损失，M2 仅用于有队列证据的交付等待。两者都可以独立开展。

| 阶段 | owner、输入与产出 | 失败、回退和继续条件 |
|---|---|---|
| M0 基线 | 回放负责人按本节五步检查需求质量。工程负责人为后续工程试验锁定双方提交、目标宿主、样本及验收约定，取已有 run、handoff、PR 快照和验证资产走查记录，清理敏感字段。 | 若现有产物已能回答业务问题，记录复用结论并关闭对应增量。样本缺失保留待测。 |
| M3 审查与验证实验 | 审查与验证负责人接续 M0 的同一验收约定，从公开入口核对各组的错误检出、合法变体误拒、日志和总工时。另留一项可由源码证明的合同矛盾检验审查边界。若确有项目资产维护缺口，再做第二节的创建与维护试验。 | 复现成本高只收缩相关结论；任一确定缺陷被错误过滤则回滚该规则。无法把真实用户行为绑定到记录则保持 partial。 |
| M4 最小适配与发布 | 仅为通过前序实验的增量更改对应 owning source。冻结 fixture、补定向测试、检查 npm 包内容与许可证、做 fresh-source 验证并记录版本。对候选触发规则，在隔离项目重新投射后开全新宿主会话，用未点名原则的自然请求及一个相邻负例，记录实际读取、选择与产物，保留可复跑步骤。 | 仅手工附叶文件有效，或普通任务误读时，撤回自动触发并保留适用范围明确的参考。自然命中、负例及相关兼容检查通过后逐项目启用。旧产物仍须可读。 |
| M5 现场复核与退出 | 项目交付负责人登记真实连续任务。评测负责人按下节口径进行同期比较，独立复核人联查退回、修复、回滚与验收记录。 | 有限试用按预先约定的最小有意义收益决定。跨项目推广还须验证适用范围与成本。100 倍声明另按现场风险比的置信上限裁定。 |
| M1 按需恢复试验 | `spec-work` 与 `spec-handoff` owner 各安排一次干净会话接管。A 使用原产物，B 在可引用的材料中增加关键决定与依据。 | 核对恢复点、重复操作、旧证据误用和用时。出现无授权写入或把未知报成功就停止并撤回新增引用。 |
| M2 按需 PR 队列观察 | `spec-lfg` owner 回放两个相依 PR，检查 base/head 变化、分页失败、合并排队和受限 fork。先独立观察，再用有界队列编排相同输入。 | 比较人工动作和判错次数。影子输出与正式 watcher 状态隔离，缺失成员保持未知。`autopilot-full` 与自动合并另行评估。 |

**首轮负责人可以直接开工的交付范围。** 回放负责人从历史文审取首稿身份和首次退回依据，测试负责人准备含错误与合法变体的验收材料，评审者用现有产物独立判定。最后交付一张对照记录，写出「原始约定、首次遗漏位置、候选方法、各组产物与接手证据、最终判定与成本、保留或撤回」。当 M0 找到局部改善而 M3 的原流程也能稳定拦截同一错误时，最多主张提前发现及有记录的返工节省。M5 再决定现场严重损失是否下降。

### M5 如何检验 100 倍

| 现场口径 | 试点期间如何记录和判断 |
|---|---|
| 比较对象 | A 为当前 Spec-First，B 为同一版本加上通过 M4 的明确改动。登记任务时锁定项目、任务类型、复杂度、验收人、约定交付范围和截止时间。按真实业务构成分层，每项现场变更只分入 A 或 B 一组，按最初分配分析。容易相互影响的任务按项目或发布批次成组随机分配，各组均需有足够的独立批次。模型、宿主、权限或其他工具发生变化时分段报告。无法建立可比组时只报告观察结果。 |
| 分子与分母 | 每项登记的需求变更计一次，包含分配后退出、超时和未交付的任务。在约定截止日及相同的后续观察期内，至少一次符合预注册标准的严重结果就计一项。可核验事件包括违反原验收约定后必须重大返工或回滚，以及范围未获变更且到期仍无可验收交付。试点前由研发负责人用既有事故等级或返工工时界线确定“严重”，冻结观察窗口，例如截止后 30 天。新需求和范围变更保留原始记录，缺证据标未知。 |
| 判定 | 分别报告两组的事件数、登记数、绝对风险与风险差，按预先冻结的真实任务结构计算风险比 `R = B 的损失率 ÷ A 的损失率`。仅当 **R 的单侧 95% 置信上限 ≤ 0.01** 且下列约束同时满足，才支持对应人群的百倍结论。基线下界为零或两组均零时，报告绝对上限。将 B 组未知按有损失、A 组未知按无损失再算一遍，结论随缺失处理变化时保留待定。 |
| 交付约束 | 同时报告按期合格交付率、从委托到首次合格验收的 P95 时长、每项任务人工返工与复核工时、模型及维护成本。未完成项保留在完成率并报告截至观察日的等待时长。容许退化幅度在分组前约定。新增越权副作用、将未验证工作报为完成，或拒绝本应放行的关键合法场景，暂停对应候选并回到原入口。 |

**规模算例。** 假设固定样本、任务相互独立，A 组风险的单侧 97.5% 下界为 8%。即使 B 组 `0/3,000`，其单侧 97.5% 精确上界 `1 − 0.025^(1/3000)` 仍约为 0.1229%。两端用 Bonferroni 合并后，改善的保守下界约为 **65 倍**。小团队可据已证实的局部收益采用方法，样本不足时只报告相应区间。真实项目有聚类时按项目或批次估计不确定性，并单列复杂任务结果。样本量、停止规则和主要指标在观察前冻结。

**证据随实施阶段累积。** 源码和投射检查确认方法可分发，盲回放与自然入口检查确认它能改变特定行为，真实运行记录说明所花时间与成本。M5 再把行为与业务返工或错误交付关联起来。每个环节的改善率分别报告，端到端倍率从同一批登记变更直接估算。[演化证据边界](../methodology/结构化项目角色契约.md) · [现有评测入口](../../skills/spec-optimize/SKILL.md)

**从离线回放进入现场。** 取正式留出任务前，按基线波动和实际价值冻结最小有意义改善、等效界限与样本量。离线按同题配对报告各组结果及不确定性，同题重复只用于估计波动。M4 用真实宿主验证自然触发及交接。M5 只用通过留出和 M4 的固定版本与现行流程做同期比较，每项真实变更只分配一次。该比较估计整套方案的净收益。独立任务或批次数不足时，只报告观察结果。

**故障注入与责任。** 使用零外写的 fixture 测试同 run 同代并写、写入中断、旧摘要、新 base 同 patch、相同 PR 号的不同 repo、不可见下一页、恢复时远端已接受动作但本地超时、子代理不可用、真实验证工具缺失。前两项要求 CAS 冲突或可恢复前缀；版本与范围变化要求旧证据降级；外部结果不明先查实际状态再决定能否重试；无独立席位或无真实入口保留验证缺口。只读 fixture 能证明策略，连续监控、权限执行和现场成本须分别在有授权的真实宿主取证。

**工程试验的复核入口。** 恢复方向另选一次历史中断任务及其合法脱敏产物，由未参与作者会话的接手者回答“上一次改变路线的证据在哪里、现在可以安全地做什么”；把回答和当前 Git/验证结果逐项对照。交付一张基线记录，注明用时、引证错误、重复操作及找不到的字段。此后才决定 M1 是否需要改 schema。若开展实现，PR 相关回归首先对照 [watcher 单测](../../tests/unit/spec-lfg-pr-watch-state.test.js)，恢复相关对照[运行产物测试](../../tests/unit/spec-work-run-artifact-producer.test.js)，入口文字变化运行 `npm run lint:workflow-entry-budget`，CLI 或打包变化再运行对应集成检查和 `npm run build`。本次交付不含这些实现或试验结果。

## 七、三席圆桌与最终裁决

草案先列出全部 63 行，再交三位独立运行的 AI 领域评审代理逐行阅读。架构席审查所有权与兼容，证据席审查结论和反例，交付席审查成本、操作与可恢复性。第一轮独立提出异议，第二轮交换对方的反例并复核整份路线。以下记录的是对设计草案的审查；本文作者负责最终决策。席位不代表三家独立模型或人类签署。

| 第一轮覆盖 | 要求修订或加条件的条目 | 其余条目的意见 |
|---|---|---|
| 架构席，63 行 | `correct`、`principle-encode-lessons-in-structure`、`create-verification-skill`、`maintain-verification-skill`、`no-comments`、`poteto-mode`、`recall`、`blast-radius` | 同意其余 55 行的处置方向。要求入口只路由、历史读取限范围、知识 owner 与代码修改 owner 分开。 |
| 证据席，63 行 | `blast-radius`、`correct`、`principle-encode-lessons-in-structure`、`reflect`、`no-comments`、`interrogate`、`create-verification-skill`、`maintain-verification-skill`、`principle-prove-it-works`、`principle-sequence-verifiable-units` | 同意其余条目方向。要求读取证据的适用范围、真实接口结果，以及迁移完成后的集成行为。 |
| 交付席，63 行 | `arena`、`principle-exhaust-the-design-space`、`blast-radius`、`correct`、`principle-encode-lessons-in-structure`、`no-comments`、`create-verification-skill`、`maintain-verification-skill`、`ketchup`、`sharpen` | 同意其余 53 行的处置方向。指出交互原型、技术实验、纯改写和工作进度各有现行 owner。 |

| 第二轮交叉质询 | 反例如何改变最终设计 |
|---|---|
| 架构与证据席讨论多 PR 的“全部就绪”，交付席追问轮询成本。 | 两个相依 PR 在不同时刻各自绿；其间父 PR 已更新。U2 只给逐项时间和范围，保留不可见成员及受影响依赖，维持单 PR 预算并加队列总上限。 |
| 架构席质询 `patch-id` 跨 rebase，证据席核对证明对象。 | 相同改动可落在不同 base，且旧 fix SHA 可能已不在远端分支。U2/U3 仅用 patch 标识查找历史；实际发表和当前验证各用自己的证据。 |
| 证据席以超时后的重复副作用质询 U1，交付席补充读权限和配额。 | 超时后仅在授权和剩余预算内回读对应对象；无可信回执则保留未知，停止依赖该结果的写入。独立任务可继续。 |
| 交付席质询 `arena` 的 owner，架构席对照原型入口；证据席质询判断验收成功的方式。 | 技术比较归计划和获授权的实施，用户体验比较由真人试用。CLI 的退出码、模型一致意见或模拟回放都无法单独证明真实行为已达标。 |

**12 月 7 日圆桌裁决。** 当时授予 U1、U2 设计级试验优先级。当前优先级按第一节的需求质量目标调整。U3 使用项目 profile、finding 和现有收口，U4 按任务价值择机试验。自动合并、多 PR 写权限、新 schema 和大规模盲测均不随本设计进入默认路径。对于仍未验证的消费频率、跨宿主执行能力和投入回报，M0–M5 分别给出责任人与重新决策条件。12 月 7 日评审建议首轮先验证已有工作流。12 月 8 日补充了新增公共 Skill 的候选与验收路径，详见第二节；该增补为本轮设计判断。

**12 月 8 日修订复核。** 架构席指出，多工作流共读一份原则已有共享资料同步路径，第三节据此收窄了新增内部 Skill 的条件。证据席用“过严的验收可以拒绝所有实现”检验 M0，加入合法变体误拒及研发、测试独立判读一致性，并明确产品确认权。交付席指出缺维护者时即使检测到漂移也无人修复，第二节据此调整公共验证 Skill 的准入条件；M4 增加全新宿主自然入口的正负例。三席本轮复核的对象是设计与试验条件，结果尚待执行。

**12 月 8 日交付质量专项复核。** 三位 AI 评审分别对照了架构源码、研发记录和计量方法。架构席确认了既有验收对账，并校正了计划、实施、评审及知识发布的授权边界。交付席复核 `agy` 校准、`update` 对照和下一项业务变更的不同用途。评测席复算了两处倍率算例，指出同题重复与同一发布批次内的任务不能充当大量独立现场样本。上述修订已进入第三、六节。本轮意见用于决定怎样做试验。

**流程与节点如何相互增益。** 本轮三席围绕首选架构交叉复核。交付席用“用户预建配置与模板同名同值”质询前三类验收能否识别按值误删，并要求计划接手者从新会话取得产物。架构席用“另一个宿主仍在消费共享配置”检验下游反证能否触发重新规划。评测席要求所有组收到同一条反证，且跳过难题或缺交付的任务仍在分母内。这三项意见分别落实在第三节的验收与回流设计、第六节的四组对照中。

**评审复核入口。** 接手者可先查工作记录的 `key_decisions` 和 `resume_evidence`、单 PR 状态的 CAS 测试、反馈回复的实际 fix SHA 检查，再核对知识发布与技术实验的授权边界。 [运行产物合同](../../docs/contracts/workflows/spec-work-run-artifact.schema.json) · [反馈处理](../../skills/spec-resolve-pr-feedback/references/full-mode.md) · [原型入口](../../skills/spec-prototype/SKILL.md) · [优化评测](../../skills/spec-optimize/SKILL.md)
