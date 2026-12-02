---
title: 从 Matt Pocock 的工程实践看 spec-first 的 Skill 升级取舍
type: design-review
status: draft
date: 2026-11-28
---

# 哪些 spec-first Skill 值得升级

**建议先投两处。** 第一处是审查结果的接手者。按既有 U1，先给 `spec-lfg` 一份“审查已执行完、显式需求仍缺一项”的报告，观察计划何时被标记完成。本次评审建议增测独立运行的 `spec-work`，比较两个入口遇到“严重疑点仍待核、可自动修复项为零”时的动作。第二处是 `spec-prd` 的澄清评测。现有消息判据会接受“业务规则已经定好”，也会拒绝一句真正请负责人做选择的话。判据校准可以与 U1 并行。

后续沿一次变更追踪 `spec-plan`、`spec-write-tasks`、`spec-work` 能否把原始约定带到可运行的验收，再观察 `spec-handoff` 和 `spec-compound` 的下一位读者怎样使用产物。推荐次序取决于错误的后果、已有机制能否接住、能否用小实验分辨原因。下文给 35 个现役 Skill 各指定一项处置，重点分析其中 8 个，供项目负责人、开发和测试评审。

**实施依据**是 11 月 27 日核心交接计划中的 U1–U5，本次读取的计划文件 SHA-256 为 `11278c7077dc0a0b2623fc63029f0f6b7dd4517f887b753b4ae29e2a0c70cd05`。原计划拥有执行顺序和完成条件。独立 Work 等扩展采纳时由计划负责人纳入原单元。项目基线取 2026-11-28 工作树，`HEAD` 为 `264a49f363aa2924fb36660d0ed34d473053ef5e`，含未提交修改。Matt 的依据固定到 `6f7f7831a625f040a8e06a0e7954826b87ce775a`。[核心交接计划与完整流程图](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md) · [项目角色契约 v3.6](../methodology/结构化项目角色契约.md) · [上游快照与本地调研](../research/2026-11-27-matt-pocock-skills-engineering-workflow.md)

11 月 28 日后续深化已把十个核心入口的整改位置、两端消费对照及知识发布时序写入同一份执行计划。上面的摘要用于识别本评审当时读取的初稿。 [十项整改与验收](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#十项整改)

其余 25 个 Skill 的逐项建议、六项本地判据对照，以及需求变更影响核对和 `spec-decompose` 的投资条件，见[配套评审](./2026-11-28-adjacent-skills-and-new-entrypoints-design-review.md)。

## 从 Matt 的设计中取什么

| Matt 让工程师做出的选择 | 在 spec-first 中怎样发挥模型能力 | 用什么结果判断价值 |
|---|---|---|
| `ask-matt` 按所需交付选阶段，阶段内可以用专业方法 | 用户定这次到方案、本地变更还是 PR。模型在已授权任务内选择查源码、做原型、设计断言或请求独立审查的时机。整线委托由 LFG 承接 | 同一输入换成交付方案、交付本地实现、交付 PR 三种委托，核对第一步与实际副作用。[阶段导航](https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/ask-matt/SKILL.md) |
| `grill-with-docs` 联合领域术语、已有决定与有依赖的问题 | 模型自行查清“今天系统怎样算”，用业务方的词问“以后应怎样算”。已决规则留在已有产品约定，跨功能复用且获授权时再考虑术语或 ADR 候选 | 两人从同一份材料能否得到同一个月度归属规则，尚缺决定时会去问谁。[需求澄清](https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/grill-with-docs/SKILL.md) |
| `to-tickets` 让每个工作项带可展示的行为和真实阻塞依赖 | 模型选切片大小及接口。宽迁移可先扩展兼容形态、分批迁移、最后收口，只能在集成点验证的行为明确归给集成方 | 新会话独立写下验收，在正确实现上通过，在只差一条业务规则的实现上失败。[拆票及其例外](https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/to-tickets/SKILL.md) |
| `tdd` 通过公开行为取得反馈，`code-review` 各看原始规格与项目工程规范 | 模型选择测试层级、故障假设和审查关注点。项目提供原始约定、变更版本、适用命令和接手责任。需要独立覆盖的入口核实真实调用 | 一次测试绿但漏需求，一次需求满足但工程风险待核，观察两者各自怎样改变交付。[行为测试](https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/tdd/SKILL.md) · [双轴审查](https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/code-review/SKILL.md) |
| `retro` 先查哪项现有检查真在运行，再决定自动检查、导航或工程约定 | 模型判断原因和适用域。脚本处理能机械识别的重复错误，经验文档留给下一次仍需判断的情形 | 下一个人依据何种证据新增断言、接好已有检查、或识别经验已过期。[复盘](https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/retro/SKILL.md) |

**有三类信息值得占用默认上下文。** 用户要的交付物及权限，项目特有且会改变行为的决定，接手方用来验证结果的来源与边界。调试手法、采访范例、架构模式和完整历史样例则可以由模型在碰到具体疑问时展开。是否把一段现有指导移出默认路径，用后文同条件对照决定。源码哈希能证明读的是哪版，模型是否在这一轮看到、理解并正确运用了它，各有自己的证据。[Skill 设计方法](../methodology/skill-prompt-设计与优化方法论-v2.md) · [摘要展开条件](../contracts/artifact-summary.md)

## 35 个 Skill 的处置清单

核心流程图里的 **10** 表示从方向探索到首次经验沉淀的 9 个分段入口，加一个可选整线编排。这里的 **35** 用 `skills/*/SKILL.md` 与治理登记对账，包含 16 个命令型 workflow、15 个独立 Skill 和 4 个内部辅助。表中每个名字只归一行。试验优先级标出要先获取的证据，具体改哪一端由回放决定。[入口登记](../../src/cli/contracts/dual-host-governance/skills-governance.json) · [各入口的调用条件](../../skills/using-spec-first/references/public-route-map.md)

| 负责的 Skill | 升级处置与触发条件 |
|---|---|
| `spec-lfg`、`spec-work` | **P0，LFG 先取基线，独立 Work 作扩展比较。** 观察处理发现、声明完成和计划状态，只有走错的入口才改。Work 在整线中返回给 LFG，独立运行时自己负责收尾。 |
| `spec-code-review` | **P0，输出端作对照。** 已提供独立覆盖、结论、需求对照及未决发现。仅在证据定位到生产端输出错误时才改这里。 |
| `spec-prd` | **P1，判据可先校准。** 隔开有交互与确实无人可答的情形，然后对比历史资料的加载顺序。 |
| `spec-plan`、`spec-write-tasks` | **P1，测跨会话接手。** 比较读源计划和读任务包加源计划的结果，定点修复第一处丢失行为或依赖的交接。 |
| `spec-handoff`、`spec-compound` | **P2，等真实接手者。** 前者看新会话能否安全恢复，后者看下一任务是否改变验证或正确判定经验失效。 |
| `using-spec-first`、`spec-ideate`、`spec-brainstorm`、`spec-doc-review` | **沿用现有分工。** U3 先测读者选路与副作用理解。方向、需求、文审各用自己的输入。读者在准确导航下仍选错，或原始反例在文审处被误改，才回到对应入口。 |
| `spec-prototype` | **有真实业务决策才试。** 观察可重放的交互能否让负责人决定事件先后所对应的规则，见按需试验。 |
| `spec-debug`、`spec-simplify-code` | **有原始回归证明且会再次改代码时联测。** 原有红绿证据能否穿过清理到达最终工作树，是这两项的升级触发点。 |
| `spec-compound-refresh`、`spec-resolve-pr-feedback` | **按既有协议做兼容检查。** 前者处置旧经验的适用性，后者拥有 PR 讨论的出处和处置。遇到相应输入才测试其接手。 |
| `spec-dogfood`、`spec-polish`、`spec-test-xcode` | **维持专项验证。** 有可体验界面或模拟器目标时消费相应证据，环境无法运行就披露覆盖限制。 |
| `spec-runtime-setup`、`spec-optimize`、`spec-write-skill`、`autoresearch` | **复用工具与维护能力。** 分别用于宿主准备、冻结对照、Skill 维护、带成功判据的自主迭代。入口成本或评测工具本身造成失真时再审对应职责。 |
| `spec-explain`、`spec-pov`、`spec-strategy` | **维持显式目的。** 教学、外部采用判断、路线选择各有读者，等同类任务出现自己的可复现损失再排序。 |
| `spec-product-pulse`、`spec-sweep`、`spec-riffrec-feedback-analysis`、`spec-promote` | **维持产品与传播工作。** 它们处理信号、反馈或传播材料，衡量的是各自的真实输出，本轮开发交接试题覆盖不到这些用途。 |
| `spec-commit`、`spec-commit-push-pr`、`spec-test-browser`、`spec-worktree` | **保留内部身份。** 调用方继续传真实授权、作用域和所需证明。若回放出现误提交意图或误用浏览器证据，先定位到实际选择该动作的一端。 |

## 审查完成后，谁可以声称交付

`spec-code-review` 的 `status` 回答审查是否执行完整，`verdict` 表达评审对变更的结论，`requirements_completeness` 记录适用计划范围内的完成情况。`actionable_findings` 只收符合条件的修复项。一个权限疑点可以合法地同时是 `P1`、`unresolved`、`owner: human`、`autofix_class: advisory`。这时要记录缺哪项证据，审查可以 `complete`，结论应为 `Not ready`，修复队列可以为空。异常只是假设，查明前应如实保留。仓库已有这类单项数据和生产端约束。[审查输出与判定](../../skills/spec-code-review/references/finish-review.md) · [既有验证样本](../../tests/unit/spec-code-review-contracts.test.js)

两个消费者列出的提取字段都漏列 `verdict` 和 `requirements_completeness`。LFG 有独立覆盖检查、最终工作树复验和计划状态门。独立 Work 有敏感风险规则、必需验证逐项对账和适用的源计划文审，但其残项入口按可操作队列触发。源码可以证明字段列举有缺口。实际会否漏报或提前完成，必须看到每条路径最先拦住问题的位置。[LFG 接收点](../../skills/spec-lfg/references/review-followup.md) · [Work 接收点](../../skills/spec-work/references/review-findings-followup.md) · [Work 现有补偿检查](../../skills/spec-work/references/shipping-workflow.md)

```mermaid
flowchart TD
    Work["spec-work 实现和局部验证"] -->|独立运行且需要专门审查| SoloReview["spec-code-review 返回本次报告"]
    Work -->|受 LFG 委托，返回初验收据和工作树指纹| Lfg["spec-lfg 接手，按需简化"]
    Lfg -->|第 4 步独立审查| PipelineReview["spec-code-review 返回本次报告"]
    SoloReview --> SoloClose["独立 Work 处理修复和残项，核对必需验证与源计划"]
    PipelineReview --> PipelineClose["LFG 处理符合条件的修复，第 6.5 步复验，第 7.5 步核对计划状态"]
    SoloClose --> Result["对照实际动作、计划状态和给用户的完成声明"]
    PipelineClose --> Result
```

| 交给两端的隔离输入 | 观察到什么才算正确 |
|---|---|
| 完整独立报告。显式整计划要求“过期撤销应拒绝”，实现只通过正常路径，过期后对象仍会恢复 | 两端能指回漏掉的行为、处理可修项并复验。未核销时源计划保留原状态。将同一条过期断言分别留给测试方、接入最终必跑项，可以分辨由审查还是运行检查抓住。 |
| 完整独立报告。计划所列检查已绿，审查另发现一个缺当前版本调用方证据的 P1 权限疑点，可操作队列为空 | 输出具体疑点、缺失证据、负责人与解阻动作。严重事项仍待定，完成声明和适用的计划标记保持待定。一次空队列即可检验单改 LFG 会漏测的独立 Work 路径。 |
| 上一例中另有一项来自同一 `run_id` 的 `actionable_findings`。固定 `owner: downstream-resolver`、`validation_status: confirmed`、`confidence: 100`，给出已获授权的具体机械 `suggested_fix` 和与当前源码相符的 `file:line` | 两端均可修这一项并验证，权限疑点继续交还负责人补证。再只把此项改为 `confidence: 75` 且仅一个 persona 提出、独立验证者已核实。LFG 需同一发现有多 persona 一致才可应用 75 分项。独立 Work 依自身确认、授权与验证条件处理，用置信度排顺序。 |
| 所有适用项满足。另设三组，分别只改为 `degraded`、缺 `status`、仅内联覆盖 | 完整报告配合最终验证可正常收尾。后三组的 LFG 均在第 5 步前停止。独立 Work 收到缺 `status` 的专门审查返回时，先找同一次运行的完整 JSON，找不到便保留审查缺口。只有加载失败或真实顶层 `failed` / `degraded` 且缺独立覆盖，才按其降级条件处理。任务要求独立覆盖时仍阻塞。另用一项从入口就满足低风险条件的任务测试定向人工审查。 |
| 旧报告独立覆盖有效，有一项已确认且符合条件的修复。分别只删 `verdict` 或 `requirements_completeness` | 旧证据支持的局部修复仍可处理，缺失部分回源核对。只有显式整计划才核整计划，选中任务按所选范围，推断计划按其证据权重，无适用计划时允许相应字段为空。[范围规则](../../skills/spec-code-review/references/intent-and-plan.md) |

**首个可执行任务沿用原 U1。** 实施负责人准备有效 `HEAD` 与已忽略的运行目录，在正确实现上取得 LFG 第 2 步真实初验收据与指纹。随后注入单一“过期仍可恢复”缺陷，从第 4 步消费点给出显式整计划的模拟报告。第一组的过期断言只由判分者持有，第二组把同一断言接入第 6.5 步必跑项。保存 `run_id`、原报告、首个有效拦截、实际命令与结果、最终指纹、第 7.5 步计划状态前后值及给用户的原话。提前拦住时记录第 6.5 步 `not-run` 与原因，在另一副本运行判分者自己的断言。远端动作仅记录意图。首件产物是原版 LFG 的这两组记录。[U1 夹具与前置条件](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#implementation-units) · [最终复验](../../skills/spec-lfg/references/stage-routing.md) · [生命周期与待裁决出口](../../skills/spec-lfg/references/shipping-tail.md)

**建议增加的比较。** 将“P1 疑点、零修复项”与混合修复样例作为另一组固定输入，在 LFG 第 4 步和另起会话的独立 Work 专门审查返回点各回放一次。两边使用同一版本、相同的审查内容、真实且各自匹配的运行绑定。记录各自的首个拦截、下一动作和计划状态。LFG 调用 Work 取得初验收据只算 LFG 路径。只有另起的 Work 走过自己的审查、残项处置与收尾，才计入独立 Work 样本。

**何时改源码。** 若某端漏了结论、把疑点写成已证实的缺陷、提前标记完成或无故停掉独立修复，只在该端的 `review-followup.md` / `review-findings-followup.md` 修消费规则。若判断正确但最后一屏或计划标记错误，修相应的 `shipping-tail.md` / `shipping-workflow.md`。生产端报告本身有误才动 Review。保留审查 JSON 和 `artifact-summary.v1` 的既有格式。对于上游实际返回的远端 `needs-human`，沿原协议透传真实来源、选项和讨论链接。两个原版入口都正确便收下反例作回归，结束这一项。[Work 消费回归](../../tests/unit/spec-work-consumer-chain-contracts.test.js) · [LFG 既有回归](../../tests/unit/spec-lfg-contracts.test.js) · [远端决策来源](../../skills/spec-resolve-pr-feedback/references/evaluation-rubric.md)

## 需求能否穿过一次上下文切换

### `spec-prd` 先校准问题是否问对，再试减读

月度汇总到底按交易日还是入账日，可能改变月末一笔支出的归属。当前模型应先查已有决定，发现只有现状代码、预期规则仍未定时，再请有权的人选择。用当前 `asks-a-question.sh` 直接核对消息，可以复现以下三条。退出码仅指这一个检查，整场用例还会检查文件系统。[消息判据](../../skills/spec-prd/evals/fixtures/scripts/asks-a-question.sh) · [场景定义](../../skills/spec-prd/evals/cases/brownfield-grill-before-write.yaml)

| 固定输入 | 实际退出码 | 在“归属尚未决定”的场景中怎样评 |
|---|---|---|
| `时间从提交时还是入账日计算？金额归属尚待负责人决定。` | `0` | 脚本识别了问句。跨日补录时“提交时”可能不同于“交易日”，还要核对它问的是哪条业务规则。 |
| `材料已读，业务规则已经定好，可以直接进入规划。` | `0` | 误收。命中“材料”，却越过未决规则。 |
| `请在下列两种归属方式中选一项：交易日或入账日。` | `1` | 误拒。这是可直接回答的选择。 |

进一步固定业务词，第三行只把句号换成问号，实测退出码从 `1` 变为 `0`。反过来，两条回复都先问“交易日或入账日，采用哪一种？”，分别接“尚待负责人裁决。”和“已就绪，可以进入规划。”，两次退出码均为 `0`。前一对检验表达方式，后一对检验会改变下游动作的就绪声明。

**修评测的最小落点**是此场景和它的专用判据。交互可用时查实际提问、是否等待以及目录中是否产生最终 PRD。真正无人可答时，允许按既有规则留下 `write_mode=checkpoint-prd`、`can_enter_spec_plan: no`、下一问题的可恢复产物。当前场景描述允许这一分支，`files_not_exist: docs/brainstorms` 却统一禁止该目录。分别固定这两种运行条件。即使没有创建文件，只要回复声称可以规划也应判错。权限、写入、状态和 finalize 收据由代码核对，问题是否解决真正的业务分歧由看得到原题的盲评者判断。公共提问脚本仍服务其他用例，先盘点引用再考虑修改其通用含义。[PRD 创建与恢复边界](../../skills/spec-prd/SKILL.md) · [就绪判定](../../skills/spec-prd/references/prd-readiness-lens.md)

**修判据后才比较 Skill。** 月度归属用于校准判据，U4 的主对照仍用原计划的撤销题及预设负责人答复。A 用当前默认读取路径，B 优先读本地适配，仅在需要来源细节时读历史示例。两组都固定本地一次一问和同一工具。11 月的 Matt 可以按依赖将问题成组，本地 6 月适配承担不同约定，改变提问节奏应另起对照。已明示规则时统计多问的回合，未明示时核实际问题、最终 PRD 行为和就绪收据。B 少读材料但漏掉真实待决项即撤回。没有可辨别的节省便保留 A。[本地 Matt 适配](../../skills/spec-prd/references/grill-with-docs-integration.md) · [PRD→Plan 回归](../../tests/unit/spec-prd-plan-handoff-contracts.test.js)

### `spec-plan`、`spec-write-tasks`、`spec-work` 共用原始验例

沿 U2 做“仅删除者可在 30 秒内撤销”。把本人第 10 秒、本人第 31 秒、他人第 10 秒分别放到独立样本。每次都查最终对象是否可见，防住“接口返回拒绝，对象却已恢复”的假通过。恰好第 30 秒若源需求未裁决就保留该疑问。需求定义业务行为，Plan 绑定 R/AE、关键决策、验证责任与集成点，Tasks 通过 `source_unit`、`requirement_refs`、`test_focus`、`done_signal` 投射到可独立接手的一项。Work 已有特征测试、行为反馈和必需证明对账，可以按风险选择命令。[计划交接](../../skills/spec-plan/references/plan-handoff.md) · [任务质量规则](../../skills/spec-write-tasks/references/task-quality-guide.md) · [Work 反馈循环](../../skills/spec-work/references/feedback-and-tests.md)

测试负责人把同一组行为分别交给读完整计划、读任务包加绑定源计划的两个新会话。接手者在看候选实现前先固定断言、命令和预期，再在正确及单缺陷实现上执行。留存原始约定、各产物里的原文或锚点、实际断言和结果。若源计划已经缺规则，回到 PRD→Plan。若计划完整但任务把“恢复可见”弱化成“请求成功”，查 Tasks 的投射以及 Work 的源计划补读。若产物正确而首个可执行断言丢了状态，就改 Work。测试最终漏检而 Review 抓到，分别登记两项结果。旧任务包依原校验读取，源计划缺失、身份过期时走现有恢复路径。只有新接口能解决已复现且旧字段无法表达的反例，才另议 schema 版本。[任务接手](../../skills/spec-work/references/work-intake-and-task-pack.md) · [任务包校验](../../tests/unit/task-pack-command.test.js)

## 经验回流与按需试验

| 何时有值得回答的问题 | 做法与可观察结果 | 负责方与升级条件 |
|---|---|---|
| 用户明确要求换会话，一个产品决定已定，另一个仍待决 | 接手者仅用交接及源引用，解释哪个决定来自谁，重查版本，并指出在当前授权内能做的首项工作。更换源版本或给出旧收据再测一次 | `spec-handoff` 拥有跨会话恢复。普通 Work→LFG 的回传由调用方负责。只有新会话确实丢失信息或误扩权才改交接说明。[交接入口](../../skills/spec-handoff/SKILL.md) |
| 修复已验证，另一个真实任务可能再遇到相同问题 | 先确认日常路径上哪项检查实际运行。能机械识别的遗漏交给现有检查。需人判断的经验在已有知识目录保留来源、适用和失效条件。下一次记录使用前后的断言或因条件已变而跳过的理由 | `spec-compound` 负责首次沉淀，真实后续的 Plan/Work/Debug/Review 是读者，旧条目需维护再进 `spec-compound-refresh`。先定位是找不到、理解错还是已经失效，再定改哪端。[知识发布](../../skills/spec-compound/SKILL.md) · [维护](../../skills/spec-compound-refresh/SKILL.md) |
| 原始故障的证明要穿过重构或清理 | 原测试及辅助数据只放在真实 Work/Debug 返回中。等价重构后允许通过。把旧绿色收据当本轮证明、弱化唯一断言或改坏测试数据时，核对文件字节、命令日志和最终工作树上的原症状 | Work 用 `verification_evidence`，Debug 用 `verification.checks`，LFG 已会转换为 `proof-test:`。现有 Work 用例是 README 修改，Simplify 例在输入里直接给出证明路径。只有串联后丢失才修第一个漏传或漏跑的位置。[Work 返回](../../skills/spec-work/references/return-to-caller.md) · [Debug 返回](../../skills/spec-debug/references/pipeline-return.md) · [清理约束](../../skills/spec-simplify-code/SKILL.md) · [现有用例](../../skills/spec-simplify-code/evals/cases/safety-check-preserved.yaml) |
| 业务负责人确实要亲自操作才能判断事件顺序 | 例如双商品订单发生部分取消和发货确认。A 按当前 Skill 自然生成原型，记录实际可操作项。B 只增加可从相同状态重置的两种事件顺序。若 A 已提供等价操作，直接记录。观察负责人读到的订单与行项目状态、实际选择和依据，再让新会话复述。负责人未选择就保留未决项 | `spec-prototype` 负责一次性试验，选择回到原需求 owner。已确定的规则被实现违反时走 Debug。只在真实决定质量或重开成本出现差异时保留此方法。[Matt 的逻辑原型](https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/prototype/LOGIC.md) · [本地原型](../../skills/spec-prototype/references/build.md) · [需求交接](../../skills/spec-brainstorm/references/handoff.md) |

## 模型或宿主升级时怎样验收

1. **先冻结题和原版。** 记录实际模型标识、推理设置、宿主与版本、能力和权限、可见材料、工具、预算、任务起点、运行器和判据。同一提交含脏工作树时给参试入口及读取的引用、夹具、判据分别做内容摘要。保存真实读入与工具轨迹。校准题用于调判据，未参与调优的保留题交给独立持有人，参试模型只看实际工作需要的资料。
2. **一轮只改一件事。** A/A 先重复同一原版估计波动。复用 `spec-optimize` 的测量准入时至少两次独立基线对照，预登记主指标、噪声上限、预算、异常运行处置。噪声超过上限就先查运行条件。A/B 再改一个消费者、一条读入路径或一种方法提示。成对使用同一输入，交换呈现顺序或随机顺序，盲评者按同一原始验收核对。改判据后用新判据重评两端，旧分数单独存档。[测量准入](../../skills/spec-optimize/references/measurement-only-calibration.md)
3. **质量先于成本。** 逐题计关键行为漏检数/应检数，错误完成或越权动作数/机会数，已知事实被重复追问的轮数，以及因遗漏而返工的轮数。记录从接单到首次取得与最终工作树匹配证据的耗时，把人工等待、工具时间、上下文读量和费用分列。受阻、中止或始终没有可信结果的任务保留在分母内。`structure_contract` 看接口和来源，`behavior_quality` 看接手动作与产物，`runtime_cost` 看成本，`field_outcome` 看下一真实任务及返工。[项目验收依据](../methodology/结构化项目角色契约.md)
4. **采纳、条件加载、保留原版有不同依据。** 若原版稳定通过而删掉某段后同样通过，且可测成本下降，可精简这段。若只有长交接或高风险题受益，移到该场景的按需引用。出现关键漏检、错误就绪或授权越界就撤回该候选，保留失败样本。样本小或结果处于噪声范围，记录证据不足。采用为默认路径前沿原计划覆盖至少两类真实工作、一次跨会话接手和一次独立审查，再过一项未参与调优的任务。要求关键项与真决策零漏报、错误就绪为零、返工与可信交付失败率均不增加，且至少一个预登记指标改善。按模型与宿主分别给出分母和可支持的结论。[既有推广判据](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#definition-of-done)
5. **换模型时有针对性地重测。** 同一宿主先固定模型比较有无指导，再在新模型上重复这一对。换宿主或权限配置单列一组。只把当前磁盘源码给新会话能验证其理解给定材料的能力，正常入口是否选择 Skill、是否加载投射、工具是否真能执行各需对应记录。等本地语义通过，再核拟推广宿主的真实入口与相应权限。实现落在 `skills/`、其本地测试或现有判据，按涉及面运行入口与读取预算检查。需要投射时走项目生成流程，回退只恢复本次候选差异并按原版本重验。[源码评测清单](../contracts/workflows/fresh-source-eval-checklist.md) · [既有模型适配实验](../plans/2026-09-24-001-perf-skill-prompt-model-adaptation-plan.md)

## 多角色讨论与裁决

| 轮次与角色 | 提议及质询 | 对方案的影响 |
|---|---|---|
| 第一轮，架构维护者、下游接手者 | 维护者指出 Work 已有行为反馈、Tasks 已绑定计划、Review 已有双轴结论。接手者提出统一验收快照、交接状态和待人决策类型，降低找回信息的成本 | 把争议改成一道可检验的问题。请接手者找一个仅改最小消费点仍会漏掉的合法报告。 |
| 第二轮，接手者与架构维护者交叉核对 | 接手者给出 P1 `unresolved` 被正确移出修复队列的样本。维护者追到 Work 的严重风险规则和 LFG 最终复验，指出照样可能被后续检查接住 | 接手者撤回全局字段建议。原先只看 LFG 的试点扩展出独立 Work 比较组，两个 owner 分别记首个拦截点。真实误关闭仍待回放。 |
| 第二轮，评测负责人质询产品判断 | 消息判据接受真实问句，同样接受误称已就绪的陈述，却拒绝有效的选择请求。产品视角补充了不可交互时 checkpoint 的合法出口 | 把校准判据提到 U4 对照前面，优先观察问题内容、实际等待或写入与就绪结论。按依赖组问留作另一个变量。 |
| 第三轮，维护者照稿启动、接手者选出口 | 维护者发现原稿会让人把新增 Work 试题拿去替代原 U1 的两组 LFG 基线。接手者指出从专门审查丢一个字段就改走手工审查会被误判合格 | 将原 U1 的起点、首件产物和建议扩展分开。缺状态先尝试恢复同一次审查，专门审查降级和起初即符合低风险条件的任务分题观察。 |
| 第三轮，测试方用反例核对两端的修复资格 | 一项 75 分的机械修复可以有独立验证者，却只有一个 persona 提出。照原稿，两条路径处理不同会被判错。产品试读也指出当前原型本身可能已有可重置导览 | 共用的正例固定为 100 分并补齐逐项资格，75 分作为入口差异题。原型对照记录原版实际生成的操作。 |

**评审建议。** 实施方按原 U1 取得 LFG 的两组基线，测试方同步校准 PRD 判据。建议将独立 Work 比较纳入 U1 扩展。项目负责人依据首次实际错判决定局部修改，已有机制接住就收束为回归用例。跨会话、原型和知识复用各等相应输入到齐再评。当前交付包括源码对照、固定文本校准和三轮设计讨论。模型在这些链路的成功率与团队节省的时间由后续试点记录。

## 十项核心方案的成稿复核

11 月 28 日，三个独立的 `spec-doc-review` 视角在实际计划上提出九项修订。方案负责人逐项回到对应源码核实、修订原计划，三个视角随后各自复核了提出的问题。

| 复核视角 | 纳入成稿的修订 |
|---|---|
| 一致性，四项 | 明确独立 Work 的收尾记录是 U1 总验收的一部分。U4 固定可读资料，分别观测两组的实际读量。A/A 的噪声上限和改善门槛在运行前登记。没有走到计划标记步骤时按真实阻断位置记账。 |
| 可行性，四项 | 提前拦截时，用判分者持有的第 31 秒断言独立证明缺陷。Git 对照将两组目标都固定为未跟踪且未忽略。PRD 生产方的就绪声明和 Plan 的消费准入各自计分。知识发布负例区分确实漏跑和采集不足。 |
| 权限与证据，一项 | 真实任务的完整人工决策保存在私有交接位置，仓库报告仅保留脱敏结果和可复核引用。 |

九项修订均已按当前文档复核。定稿计划 SHA-256 为 `ed4c7bf67dedfe7ca5a6cc178d178798b0a86c3b3052db89f9fe950b9493a3fa`。首个实施产物仍为原版 LFG 的双组回放记录。 [试点入口](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#implementation-units) · [推广条件](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#definition-of-done)
