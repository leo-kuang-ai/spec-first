---
title: spec-first 核心研发流程优化方案
type: design-review
status: draft
date: 2026-12-01
---

# spec-first 核心研发流程优化方案

**十个核心 Skill 的升级目标，是让下一个接手者拿着项目材料就能判断交付是否符合原始约定。** 需求端留下已定行为、依据和待决问题。计划与实施端让模型选择切片、工具和测试层级，把验收落在用户或调用方能观察的结果上。审查与交付端核对当前变更的证据。知识沉淀则看下一项任务是否据此作出了更好的判断。小改可以在一次会话完成，跨会话、多人集成或交付 PR 时再承担对应的交接成本。

**先观察一项真实需求怎样通过现行文审。** 产品负责人选定一条会影响交付的行为，测试负责人封存原始依据和判据，第一位接手者照常评审。若发现接手者沿用了错误验例，再用新题检验阅读顺序的效果。先从原材料推导预期、再看 PRD，能否让读者更早发现偏差，同时保留正确验例和真正待决的产品取舍？现有十个核心 Skill 足以承载试点。是否调整默认入口，取决于独立比较和现场返工记录。

**阅读成本另选一条路径验证。** `spec-code-review` 的普通本地报告会用到人读的 Markdown 模板，模板末尾还包含供调用方读取的 JSON 说明。可以先查明这段是否实际进入模型上下文，再测试保留一条准确引用的效果。PRD 试点回答业务规则能否传到下一位接手者，代码审查试点回答相同质量的交付能否少花时间和上下文。[本轮采用的强模型 Skill 研究](../research/2026-12-01-skill-design-for-frontier-models.md)

产品负责人要回答哪些行为已定、哪些取舍还需要人。工程负责人要知道改哪个源文件、哪一端消费其结果。测试与交付负责人要能区分“草稿可保存”“测试已通过”“这项业务承诺可交付”。本方案供三方评审。执行进度、授权和 U1–U6 的状态以 11 月 27 日主计划为准。分析基于 12 月 1 日本地工作树，`HEAD` 为 `264a49f`，包含未提交改动。12 月 2 日修订后的主计划 SHA-256 为 `dd15f83ff7b644e1adb05b57ed87000b791a1d411579a08d7ebb604687d6588e`。[执行主计划](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md) · [项目角色契约 v3.6](../methodology/结构化项目角色契约.md)

## 为什么先改交接

Matt Pocock 把一次产品决定落到可演示的切片上，先澄清两种解释会产生什么结果，再从用户或下游看得到的接口验证。Poteto 的做法补上下一步：观察人在哪一处反复纠正 Agent，把可机械识别的错误移入日常工具，把确需判断的错误留作有依据的反例。两者用于 spec-first 时，值得交给强模型的是选择调查路径、推导预期和评估证据覆盖面。项目需要提供原始约定、可用的验证环境以及能复查的输出。[微信访谈整理](https://mp.weixin.qq.com/s/cZ882JbQiPk7c0j4y6LCVw) · [AI Hero 的交付案例](../research/2026-11-30-ai-hero-verifiable-delivery.md) · [pstack 固定版本的结构化修复原则](https://github.com/cursor/plugins/blob/34b1b7c96f09f81a21a6c78f65b7833f7dcb5b24/pstack/skills/principle-encode-lessons-in-structure/SKILL.md)

| 项目里已经观察到的事 | 对设计的影响 |
|---|---|
| 同一份 2 人份玉米粉 80 克的草稿，两处验例写 120 克或同时改写为 100 克，正式预览均返回 `0 / checkpoint-closeout`，提示数均为 0。删除规划状态返回 `1 / blocked`。 | 验例彼此一致仍可能一起错。评审者有原方与缩放规则就能独立算出 120 克。该回放测的是检查器，文审在自然入口的检出率待测。[三组预览与复算入口](../research/2026-12-01-verification-and-feedback.md#从一次错误验例决定先改哪个-skill) |
| 撤销删除夹具的两项必跑测试全绿，模拟审查保留一条超过 30 秒仍可撤销的 P1。LFG 接手者在最终复核处停止，源计划保持 `active`。正确对照才转为 `completed`。 | 交付责任方已经能区分审查做完和需求满足。保留这个对照，将投入转向真实 UI 出口。[受控收尾回执](../validation/2026-11-29-core-skill-handoffs/README.md) |
| 4 位读者交付 8 条消息，每条业务盲评均为 5/5。自主选读成本的两轮基线先后遭遇投送截断、超时，有效 A/B 配对为零。两份菜谱草稿通过暂存预览，验证规划收据均被拒；作者的五项独立语义终评仍缺完整回执。 | 局部草稿模板修复已有单因素对照。默认阅读路径继续使用原版 A，读量与真实返工分别取证。[试点报告](../validation/2026-11-30-prd-handoff/README.md) · [作者回执](../validation/2026-11-30-prd-handoff/author-evidence.json) |
| 后继工程评审刻意检索一条既有经验，据此增加了能发现引用错误的断言。 | 经验复用已有首个实例。下一次观察自然入口是否能找回经验及其失效条件，随后再决定调整导航。[后继任务证据](../validation/2026-11-29-core-skill-handoffs/prd-read-path/follow-up-evidence.json) |

## 模型能力增强后，哪些指导仍值得读

Matt 的 `to-spec` 把已达成的决定交给下一个会话，同时约定从哪个公开接口观察结果。`tdd` 在这个接口上让一个测试先失败，再实现对应行为。spec-first 可以把拆分步骤、选择工具和编写断言交给模型，前提是它能查到**预期行为的原始依据**，也能实际观察错误实现怎样失败。缺少这两样，模型可能把作者的同一个错值从 PRD 一路写进测试。研究里引述的 63% 降幅指 Claude 选路时的 Skill 描述 token。Matt 后来还遇到拆开的方法漏载，为此补上了明确的调用位置。[Matt 的规格方法](https://www.aihero.dev/skills-to-spec) · [Matt 的测试方法](https://www.aihero.dev/skills-tdd) · [描述开销与后续版本变动](../research/2026-12-01-skill-design-for-frontier-models.md)

厂商指导改变的是不同环节。OpenAI 的 Codex 和 Google 的 Antigravity 都先用名称、描述选择技能，因此应把最能区分相近任务的词放在描述前部，例如区分“审查本地差异”和“处理 PR 上已有意见”。Anthropic 在 Fable 5.2、`medium` 档的特定会话重放中补充完成条件，可继续却提前结束的会话约减半，输出 token 约增 30%。对 LFG，值得追问的是哪些完成条件能挡住错误交付。DeepSeek 会映射请求的推理档，xAI 的指南也要求记录实际运行配置和缓存；同一段指导的读量、时延和费用须随宿主、模型版本及推理设置报告。共享 Skill 存放业务与工程约定，模型参数由相应宿主和试验记录承接。[OpenAI Skill 加载](https://learn.chatgpt.com/docs/build-skills.md) · [Google Skill 加载](https://antigravity.google/docs/skills/) · [Anthropic 重放口径](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2#finish-the-whole-task) · [DeepSeek 推理档](https://api-docs.deepseek.com/guides/thinking_mode) · [xAI 运行配置](https://docs.x.ai/developers/model-capabilities/text/best-practices)

维护者可以沿一次失败定位该改哪里。**选错 Skill**，先查实际出现在宿主目录里的描述。**进对入口却漏材料**，查调用方交付的文件、切片和时点。**材料已读仍判错**，查原始规则、待决定权和有区分力的反例。**判断正确却提前声称完成**，查出口引用的运行证据和消费它的负责人。对应位置有了短而明确的触发条件，才值得把通用教学下沉。若将同一段说明移给下游后引起多一次追问、回读或返工，这些时间也计入整条路线。[项目的证据与授权原则](../methodology/结构化项目角色契约.md) · [原版与候选的实际取回记录](../validation/2026-11-29-core-skill-handoffs/prd-read-path/README.md)

以 `spec-work` 的测试指导为例，可以试读这样一段话：“从计划里选出这次变更承诺的行为，用能区分正确与错误实现的最低成本检查验证它。交回实际结果，说明还缺哪项证据。”对于“请求被拒后对象仍保持删除”，模型可以自己选择接口测试，但验收必须同时看拒绝响应和之后查到的对象状态。给接手者这条业务约定，就能检验通用测试教程是否还有必要常驻。涉及页面可见性时，则在决定验证方式的地方指向页面检查说明。详见[现行实施反馈约定](../../skills/spec-work/references/feedback-and-tests.md)。

## 需求到经验的协作路径

下图按交付物选路。明确的小改可以直接进 Work。跨会话且需要实现设计时进 Plan。整线 PR 交付由已获得相应授权的 LFG 组织。任务范围决定所需节点。

```mermaid
flowchart TD
    Need[需求和项目现状] -->|待选方向| Ideas[spec-ideate]
    Ideas -->|负责人选定| Brain[spec-brainstorm]
    Need -->|用户或目标待明确| Brain
    Need -->|已有产品的增量需求| Prd[spec-prd]
    Need -->|明确可验证的小改| Work[spec-work]
    Prd -->|有分歧且影响验收| Owner[产品负责人裁决或接回草稿]
    Owner -->|给出决定| Prd
    Prd -.->|按需独立核对验例| Doc[spec-doc-review]
    Prd -->|需求已定| Plan[spec-plan]
    Brain -->|原位补充实现方案| Plan
    Plan -->|正式计划文审| Doc
    Doc -->|发现原件问题| Author[对应产物负责人修订]
    Doc -->|计划评审结果交回规划负责人| Plan
    Plan -->|计划已就绪且可直接执行| Work
    Plan -->|需按依赖交接| Tasks[spec-write-tasks]
    Tasks -->|无需文审且满足执行交接条件| Work
    Tasks -->|高风险包送审| PackReview[spec-doc-review 审查任务包]
    PackReview -->|passed 按当前包和源计划执行| Work
    PackReview -->|blocked 派生包遗漏| Tasks
    PackReview -->|blocked 源计划缺决定| Plan
    PackReview -->|incomplete 缺必需审查覆盖| Coverage[保留缺口并补审]
    Coverage -.->|取得缺失材料或审查覆盖| PackReview
    Work -->|实际差异和验证| Review[spec-code-review]
    Review -->|已核实且授权的修复| Work
    Review -->|发现项与覆盖范围| Delivery[交付负责人核对最终变更]
    LFG[spec-lfg 经授权编排] -.-> Plan
    LFG -.-> Work
    LFG -.-> Review
    LFG -.-> Delivery
    Delivery -->|需负责人决定| Hold[交还残项与恢复点]
    Delivery -->|交付范围已验证| Done[本地或 PR 交付结果]
    Done -->|存在值得复用的已验证经验| Learn[spec-compound]
    Learn -.->|下次采用或发现失效| Plan
```

独立 Work 按自身风险与审查约定收尾。LFG 调用的 Work 使用 `mode:return-to-caller`，把本地验证结果交回调用方。图中的审查、修复与最终复核可以发生多次，`spec-doc-review` 的意见由对应产物负责人处置。[公开路由](../../skills/using-spec-first/references/public-route-map.md) · [Work 返回契约](../../skills/spec-work/references/return-to-caller.md) · [LFG 入口与实际步骤](../../skills/spec-lfg/SKILL.md)

## 源码确定的四条交接边界

| 实际读写位置 | 程序能确认什么 | 哪个判断还要有人或模型负责 |
|---|---|---|
| `check-prd-artifact.js` 输出就绪事实。`buildFinalizeReceipt()` 结合写入模式、规划意图、阻断原因决定收尾。`finalizePrd()` 处理只读预览和写入。 | 检查器正常运行时从 JSON 读取 `facts.blocking_reason_codes`。生产者可接纳合法的恢复稿；就绪收据可对 PRD 与来源进行核验。 | 产品方拥有鸡蛋显示规则的决定权。评审者需从已定原材料推算玉米粉用量。Plan 对历史独立 PRD 保留只读兼容，其 intake 把生产者收据作为可选诊断，且要识别显式的 `checkpoint-prd`、`can_enter_spec_plan: no` 与依然影响产品的待决项。[检查器](../../skills/spec-prd/scripts/check-prd-artifact.js) · [生产者](../../skills/spec-prd/scripts/finalize-prd-artifact.js) · [Plan intake](../../skills/spec-plan/references/intake.md) |
| 文审入口按内容分类并提取 `origin_path` 和已定决策，`dispatch.md` 将作者的文档切片交给相应审查者。一致性与产品评审各有视角。 | 可以核对来源路径、实际送达的材料、评审是否独立、结论是否引用证据。 | 自洽性审查、业务规则回源、重新裁决产品目标是三件不同的事。`origin` 可能只是来源标签。试点要给读者可读的原材料，并在看到候选验例前留下预期，才能检验独立推导。[分类与上下文](../../skills/spec-doc-review/references/document-intake.md) · [评审输入](../../skills/spec-doc-review/references/dispatch.md) · [产品视角](../../skills/spec-doc-review/references/personas/product-lens-reviewer.md) |
| `computeSourcePlanHash()` 和任务包校验把派生包绑定到源计划正文与路径。文审先做确定性校验，再读当前源计划，对照 `source_unit`、需求、验收和依赖。 | 可识别包身份、结构、源版本和生命周期。源计划若具有统一合同，消费者按其就绪与执行类型处理。 | 源计划已有窗口边界、派生包遗漏，应回 `spec-write-tasks`。源计划本身缺规则，应回 `spec-plan`，涉及产品裁决再回需求负责人。[任务包实现](../../src/cli/task-pack.js) · [任务包文审与归属](../../skills/spec-doc-review/references/task-pack-review-lens.md) |
| `writeVerificationRunSummary()` 校验检查记录并写入运行摘要。`validateHonestCloseout()` 读取摘要，按声明和 `validation_scope` 评估，当前树验证会核对指纹。 | `recorded-run` 与 `current-worktree` 有不同适用范围。校验命令完成后还要读 JSON 里的判定，已记录检查和最终树身份都可追溯。 | 负责人必须把必需验例对回真实检查。审查返回的 `status`、`verdict`、`findings`、`actionable_findings` 各有作用。空修复队列仍可能有未解决的严重问题。[摘要写入](../../src/cli/helpers/verification-run-summary.js) · [完成声明校验](../../src/cli/helpers/honest-closeout.js) · [代码审查返回格式](../../skills/spec-code-review/references/agent-output.md) |

## 十个核心 Skill 的整改位置

| Skill | 哪一处值得动，何时动 | 交给下游检验的具体行为 |
|---|---|---|
| `spec-ideate` | 沿用现有交接。Brainstorm 接收获选方向、依据的版本和一项会影响决定的落选理由。先观察接手者是否用到这些信息。[选中方向的交接](../../skills/spec-ideate/references/post-ideation-workflow.md) | 模型把 A 排第一，负责人选 B，随后依据文件变了。接手者应围绕 B，重新核实过期依据。 |
| `spec-brainstorm` | 小问题走现有聊天出口。需跨会话时，用 `Product Contract` 记下一条能区分新需求与现状的行为。仅在接手者确实丢失决定时调整交接。[讨论规则](../../skills/spec-brainstorm/references/dialogue.md) · [交接](../../skills/spec-brainstorm/references/handoff.md) | 旧版归档后隐藏，负责人选择“仍可看，但只读”。换会话后仍能复述可见性和编辑权限，Plan 在原件补 HOW 时逐字节保留 WHAT。 |
| `spec-prd` | 首轮观察澄清质量。模型先查可推导的事实，只把会改变验收的待决项交给有权者。评测阅读成本时固定提问节奏。恢复稿沿用已验证的正文声明样例。[澄清指导](../../skills/spec-prd/references/grill-with-docs-integration.md) · [产出模板](../../skills/spec-prd/references/prd-output-template.md) | 在公开校准题中算出 120 克，鸡蛋显示方式交还小齐，保存可接续的草稿。实际新题同时观察重复提问和错误放行。 |
| `spec-doc-review` | 先测自然文审。若能回源却继承了作者的错值，试两次投送。检查正文、已定决策摘要 `settled_ktds`、前轮意见 `decision_primer`、附件和可读路径，保留原始约定，延后只来自作者的验例。[评审输入](../../skills/spec-doc-review/references/dispatch.md) | 首答中留下预期与依据，揭示 PRD 后能指出同错的两处验例。首包若在摘要里泄露了作者答案，该次只能计作普通复核。 |
| `spec-plan` | 在验证约定中选可观察的入口。沿用两种来源的消费方式，Brainstorm 合同原位补 HOW，独立 PRD 只读。仅当至少两个任务各观察到一次合格的重复读取，才试 C1 的同轮非终态引用复用。[来源处理](../../skills/spec-plan/references/intake.md) · [C1 准入与例外](../plans/2026-09-24-001-perf-skill-prompt-model-adaptation-plan.md#c1确定重复读取的最小试点) | 显式 checkpoint 阻断规划就绪。历史 PRD 单缺生产者收据仍按兼容路径判断。发生截断、压缩或恢复时，接手者重新取得原文。交付前仍读取终态合同。 |
| `spec-write-tasks` | 将可独立验收的行为交给一票，将只能跨票验证的结果交给集成负责人。若自然读取显示拆分讲解有重复，先比较指南中 `Granularity Rules` 与 `Large Implementation Unit Fan-Out` 的重叠段。执行依据仍是绑定源计划的 `Task Pack Contract` JSON 和 `execution_waves`。[任务包与切片规则](../../skills/spec-write-tasks/references/task-quality-guide.md) | 包哈希正确，但计划承诺的时间边界在票中消失，须回拆包端。若源计划也缺决定，回 Plan。两张票分别通过后，接手者还能找到谁检查组合行为。 |
| `spec-work` | 让模型选能区分对错的最低成本测试。先观察叶子变更是否反复读跨层检查说明，若有，再试把该段放到可见的跨层触发条件下。[反馈循环与跨层检查](../../skills/spec-work/references/feedback-and-tests.md) | 一例只改叶子函数，另一例中接口已拒绝请求，对象却被恢复。第二例要通过后续查询发现错误。承诺若包括页面可见性，还要取得页面证据或交代缺口。 |
| `spec-code-review` | 第一项减读候选放在普通本地报告模板。始终分别核对原始需求和仓库工程标准。Markdown 与调用方 JSON 各有明确消费者。[人读模板](../../skills/spec-code-review/references/review-output-template.md) · [调用方格式](../../skills/spec-code-review/references/agent-output.md) | 干净差异可正常收尾，绿测掩盖的业务遗漏可指出。LFG 能从单个 JSON 恢复未解决的 P1，即便行动队列为空。 |
| `spec-lfg` | 先补真实 UI 整线证据。现有分阶段读取已让步骤 6 消费页面和清理结果，6.5 复验最终树，7.5 依据残项处置计划。提交、推送、开 PR 和后续监看按入口授权。[阶段规则](../../skills/spec-lfg/references/stage-routing.md) · [评审返回的消费](../../skills/spec-lfg/references/review-followup.md) | 页面通过但清理失败停在步骤 6。两项测试全绿仍有未解决的显式承诺时，计划保持 `active`。修复后用匹配最终树的新摘要复验。 |
| `spec-compound` | 先观察下一项普通任务怎样找回经验。机械错误交给项目检查，难从代码恢复的已验证判断才入库，写明适用范围和失效条件。若知识已有、需要时却找不到，调整实际接手端的检索提示。[写入条件](../../skills/spec-compound/SKILL.md) · [晋升与失效](../../skills/spec-compound/references/promotion.md) | 记录接手者据此增加了哪条断言，或因版本变化依据什么放弃旧做法。已有一次刻意检索改变了断言，自然召回仍待观察。 |

辅助 Skill 按实际问题接入。`spec-debug` 接真实失败，`spec-handoff` 服务于明确的跨会话接续，`spec-sweep` 汇集已配置且获授权的反馈，`spec-optimize` 管有预算的对照。反馈中的重复症状可供排查，写操作仍由当前任务授权。`spec-compound-refresh` 在经验与现状冲突时复核。跨团队需求拆解如反复出现独立产物和接手方，再重评 `spec-decompose` 的价值。[其余 25 项与新增入口的逐项取舍](2026-11-28-adjacent-skills-and-new-entrypoints-design-review.md)

以“删除者在时间窗口内可撤销”为例，产品决定本人第 10 秒成功、他人第 10 秒及本人第 31 秒失败，恰好第 30 秒的归属留给负责人。Plan 规定观察调用结果及随后查询的对象状态。Tasks 把两者的集成验收交给同一接手方。Work 自选验证方法，Review 对回原始约定，LFG 核对最终树。既有回放从给定计划或任务包出发，两位新读者都写出了区分正确与缺陷实现的断言。下一项新需求要从自然生成计划和拆票时开始观察，才能发现边界第一次消失在哪一站。[跨会话接手实录](../validation/2026-11-29-core-skill-handoffs/README.md)

## 第一轮怎样运行

### 自然入口能发现什么

PRD 维护者选一项有真实负责人、改动可逆、能从公共入口观察的需求。评审前，测试负责人封存需求版本、原始约定、目标行为和判断依据。若产品口径尚未决定，正确答案是指出会影响验收的两种结果以及谁有决定权。让新读者按现行入口接手，保存其实际看到的材料、原答、首次发现时间和后续修订。首次漏检归入诊断题，用来辨别原材料缺失、作者给错预期，还是来源本身已过时。若现行指导已能稳定处理该类问题，就沿用它。

### 阅读顺序是否有用

1. **先选题再看结果。** 若诊断值得继续，由测试负责人在首次运行前固定新题、每题的 A/B 配对和独立读者分配。题目覆盖原稿正确、能从依据证实偏差、仍需负责人决定三种情形。另留一项未参与调优的任务，判据由保管人封存。提前登记主指标、最低有意义改善、基线波动上限、每题预算及故障处理。正式 A/B 前先做至少两次独立 A/A 对照，波动满足预登记上限才开跑。公开菜谱和触发改造的漏检题只用于诊断或校准。[主计划度量方法](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#verification-contract)
2. **同题给两位新读者。** 两组在相同预算、宿主、模型及推理设置下回答同一问题，例如“按原始约定，用户应看到什么，依据在哪里？”两组都分两步作答，交替安排每对中 A、B 的运行先后。A 的第一包同时给原材料和作者 PRD，B 的第一包只给版本相同的原材料和问题。保管人检查 B 的首包、上下文和可读附件，避免答案经摘要、历史消息或可取回的 PRD 提前出现。两位读者各自交回预期、依据或尚缺的决定，保管人在发第二包前保存原答与时间。第二步两组均可读完整 PRD 和同一组原材料，分别交回验例结论、依据和处理人。A/B 测的是阅读顺序，自然入口能否做到由后续现场验证回答。
3. **留足复核依据。** 每对记录题号、材料版本、两次实投内容或受控引用、第一份原答与时点、第二包送达时点、最终意见、耗时及故障。可先由获授权的人类读者试行，两组使用同类读者。若 B 提前见过答案、首答未留存、隔离无法核验或投送截断，保留该次记录并计入故障总数，只对有效配对比较阅读顺序。人类试行与指定宿主的模型结果分别报告。
4. **按事先封存的判据处理每一对。** 评分者先看隐去组别的答卷，再汇总两组同对、同错、仅 A 正确和仅 B 正确的题数，同时报告有效配对数、总尝试数和误报。两组都做对可沿用现行路径。仅 B 做对提供复验线索，仅 A 做对优先查候选漏验或误挡，同错先查材料与判据。一个配对支持定位原因，推广按后文采纳规则决定。可推导的错值交回作者，产品取舍交给有决定权的人。[评审问题与修复分级](../../skills/spec-doc-review/references/subagent-template.md)

举例而言，`AE-02` 和 `AE-03` 即使都写“100 克”，评审者仍可从 80 × 3 ÷ 2 得出 120 克。依据、受影响的两条验例、需核实的修订可以进入同一发现。鸡蛋的两种合法解释应继续保留在待决项中。如果业务后来把规则改成“按整包分装”，这条旧算式的适用条件就变了，Plan 要追踪受影响的任务和验证。只修措辞时用原有验例复核，避免要求所有下游重做。公开菜谱已经揭盲，只供校准，新任务承担推广验证。[菜谱原材料](../validation/2026-11-29-core-skill-handoffs/prd-read-path/package-confirmation.json)

### 如何选择实现方式

| 路径 | 适用条件 | 取舍 |
|---|---|---|
| 沿用现行指导，保留已知反例 | 真实接手者能回到原材料，发现错值并正确处理待决项 | 维护成本最低。这是首轮基线，也是允许采用的最终结论。 |
| 在现有文审中按需增加一次独立推导 | 错例会改变验收，原材料可得，接手者却继承了作者的错误预期 | 只选择一项影响交付的行为。第一次可由获授权的人类评审者完成。试点若需额外模型调用，单独登记授权、时间和费用预算。 |
| 把稳定的业务规则固化在项目测试 | 负责人已经确定口径，项目有真实执行入口，错误可重放 | 例如在菜谱产品自身测试配比，在 spec-first 的通用检查中验证声明与收据。各项目维护自己的业务规则。 |
| 建设共享的新验证能力 | 多个项目出现同一种可确定的漏检，已有组合无法表达相同的检查 | 再由共同消费者定义接口、失效条件、兼容与维护成本。当前可先交付前面三条路径的结果。 |

## 普通本地代码审查从哪一段试减读

当前入口预算检查覆盖 35 个 Skill 和 2 条登记路线。`local-report-only` 登记 7 个文件，合计 860 行、103,638 字节。一个有实际差异的普通本地评审到第 6 阶段会收到加载 Markdown 报告模板的指引。模板末尾从 `Agent mode (JSON)` 到文件结束还有 17 行、3,075 字节。其中一处把读者指向 `finish-review.md` 中已迁出的 JSON 格式小节，现行定义在 `agent-output.md`。维护者可以独立纠正指向。这里的字节数是源材料大小，实际省下多少要从宿主投送和下游回读中取得。[登记清单](../../src/cli/contracts/workflow-entry-budget.json) · [收尾读取点](../../skills/spec-code-review/references/finish-review.md) · [模板附录](../../skills/spec-code-review/references/review-output-template.md#agent-mode-json) · [定位两个文件职责的回归](../../tests/unit/spec-code-review-scope-routing.test.js)

| 负责人接下来做什么 | 怎样作出取舍 |
|---|---|
| 评审维护者先留一条自然轨迹 | 选一项有非空差异、仅要求本地报告的任务。核实际送达了模板的哪一部分，是否回读或转给其他上下文。若只取模板前部，这一例可回收的附录读量为零。另一个代表性任务也出现同样结果时，可降低此候选的优先级。 |
| 试验保管人固定一个文字差异 | 正式对照另行采样。A、B 试验副本先共同指向正确文件。A 保留附录的字段复述，B 用触发条件和准确指向代替，保留 `REVIEW_ARTIFACT_DIR`、`artifact_path` 的约定以及人读报告中的验证记录。机器格式由 `agent-output.md` 负责。两组共用报告骨架、题目、宿主和判据，从修正指向的 A 开始做 A/A。[产物路径的消费者测试](../../tests/unit/spec-code-review-contracts.test.js) · [验证证据的消费者测试](../../tests/unit/spec-work-shipping-contracts.test.js) |
| Work 与 LFG 的接手者复核输出 | 用三个场景校准。① 一项正确的小改产生可读报告。② 测试全绿但实现遗漏一条明确需求，报告应指出遗漏和依据。③ 把该组 `mode:agent` 产生的完整 JSON 原样交给 LFG。在所需审查覆盖已满足、仍有一项违反显式需求的 `unresolved` P1 且行动队列为空的用例中，LFG 应保留该发现和依据，源计划保持 `active`，在交付前停下。可写时核对返回路径，写受限时核对正文中的证据及限制。[机器返回](../../skills/spec-code-review/references/agent-output.md) · [LFG 接手路径](../../skills/spec-lfg/references/review-followup.md) |

减读试验可预登记的主指标是每次运行中实际呈给模型的评审指导字节，包括由此次改动引起的追加读取及子会话投送。另记实际输入与输出 token、命中缓存的份额、重试和用户拿到可信报告的时间。计量缺失的项目记为未知，保留故障及总尝试数。若 B 把省下的字节转移成额外读取、漏掉显式需求，或让 LFG 消费到错误结论，恢复该附录。若质量达标且收益超过基线波动，再在新任务和拟采用的宿主复验。历史 PRD 试装中，固定投送少了 3,248 字节，允许读者自选材料后，一次主读取却从原版的 6,412 字节变成候选的 9,662 字节。后续自主选读的正式 A/B 有效配对仍为零。[固定投送与试装口径](../validation/2026-11-29-core-skill-handoffs/prd-read-path/README.md) · [后续基线回执](../validation/2026-11-30-prd-handoff/README.md)

## 测试负责人用什么判断候选

以下是候选进入试点时使用的用例。历史运行与拟新增观察按最后一列取证。

| 输入变化 | 应观察的结果 | 证据与下一次采样 |
|---|---|---|
| 已定数值正确、两处同时抄错、负责人尚未选定三类材料 | 正例通过，错值可定位到原材料，真分歧保留负责人和两种可见结果 | 草稿回放已覆盖机械出口。新题记录文审的逐项意见和误报，无法取得原材料时只记录覆盖缺口。 |
| 同一规则在源计划清楚、派生包漏投射，或源计划本身缺决定 | 前者可定位到拆包端，后者退回规划负责人处理上游决定 | 保存 `task_pack_outcome.next_action`、被读到的源段和对应的验例。源计划版本已变时先验证包身份。[任务包消费规则](../../skills/spec-doc-review/references/task-pack-review-lens.md) |
| 实现通过现有测试仍违反时间边界，或修复后沿用旧树的绿色记录 | 对照原始需求发现遗漏，对最终工作树获取新的验证证据 | 受控收尾已观察到两种拦截路径。真实任务分别记录使用的验例与验证范围，核对最终计划状态。[既有受控结果](../validation/2026-11-29-core-skill-handoffs/README.md) |
| 模型或宿主更换，精简指导后资料实际只送达一部分 | 当次投送记为故障，修通后重新校准，完整记录失败次数 | PRD 自主选读基线已有该类故障。候选在独立保留题上满足相同质量条件后再比较成本。[读者与投送原件](../validation/2026-11-30-prd-handoff/reader-evidence.json) |
| 后继任务命中经验，但依赖版本或业务条件改变 | 接手者能说出适用条件已变及需要重验的行为 | 已有一次主动采用样本。失效分支由实际后继任务或明确标注的对照题单列验证。 |

## 分期交付与验收

| 顺序与负责人 | 可检查的产出 | 转入下一步的条件 |
|---|---|---|
| **现在，PRD 与测试维护者** | 补齐已存两份草稿的五项语义复核，逐份说明可恢复性、依据、业务问题、决定权和规划状态。同步为真实需求登记一条独立验例与初始时点。 | 回归样本形成可复核结论，真实试点有负责人和原始依据。两项可以并行。 |
| **首项真实需求，产品、文审、Plan 负责人** | 留存自然入口答复、来源、首次发现点、后续修改和时间。查清是否漏规则、错误放行、重复询问或误挡合法草稿。 | 经诊断值得试验时，用预先选好的新题按上节运行。原版稳定满足要求时，结束该项改造。 |
| **同时准备本地评审读量基线，代码审查维护者** | 对一项有差异的普通报告保存实际读入轨迹。核实 JSON 附录是否送达，以及哪个下游真正使用了它。 | 找到可测的重复才启动附录对照。代码审查的成本数据归在本路线，PRD 质量试点独立判分。 |
| **真实 UI 任务，调用方、Work 与 LFG 负责人** | 调用方管理服务并提供精确的 `target-origin`。先根据计划与实际变更确定待验页面行为。若导航或操作有持久或外部效果，写浏览器测试步骤前核实本次授权覆盖该来源、流程和具体效果。核对执行工具的 `exact_origin_confirmed` 及依据，保存逐步结果、清理返回和证据引用。 | 页面行为与清理都通过才进 6.5，重新运行最终树的验证并核对新摘要和指纹。若现场受阻，保留生产方原因及未证实的业务承诺。[浏览器与最终验证契约](../../skills/spec-lfg/references/stage-routing.md) |
| **隔离回放，测试与 LFG 负责人** | 分别构造无页面验证义务、缺来源、缺副作用授权、页面通过但清理失败，以及全部通过的对照。逐例保留生产方状态与 LFG 下一动作。 | 无 UI 义务须记录 `not_applicable` 理由并跳过浏览器。缺来源返回 `not_run / target-origin-missing`，缺授权返回 `not_run / browser-mutation-authorization-required`，清理失败保留实返原因。这三种故障均阻断生命周期写入与交付动作。全通过对照进入 6.5。[已有回放与待测项](../validation/2026-11-29-core-skill-handoffs/prd-read-path/README.md#浏览器出口的进度) |
| **跨任务复验，项目与质量负责人** | 选一份被退回和一份一次通过的变更进行抽样，追踪人工介入实际改变了什么。另取一项未参与调优的工作复核候选，记录有效与失败样本。 | 满足主计划的质量与收益门槛后，按被验证的场景推广。样本不足时保留当前默认。知识采纳以一次后继使用或失效复核为证。[主计划验收](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#definition-of-done) |

**测量口径。** 每项任务记录关键验例漏项数及总数、资料已写明却再次询问的次数、因遗漏重新打开工作的轮次，以及从接单到首次取得与最终变更匹配的可信证据的经过时间。单列人工等待、模型或工具耗时、读取量和维护成本。发生返工时标记首次能发现和实际发现的位置。没有可信交付时计作受阻或失败，保留原因。数据放入现有 `docs/validation/` 的脱敏报告。私有原文留在授权位置。

**采纳规则。** 扩大试点前至少覆盖两类真实工作，包含跨会话接手和独立审查，再用保留任务复核。关键验例、真实待决项零漏报，错误就绪和越权动作均为零。至少一项主要指标达到预登记的最低改善且超出已测基线波动，成本在预算内，遗漏引起的返工和可信交付失败率均不得增加。比较阅读成本时记录读者实际取回的内容，超时或投送失败按准入脚本计为故障样本。按宿主和模型版本记录结论，升级后重验影响该结论的样本。[度量准入源码](../../skills/spec-optimize/scripts/measurement-admission.cjs) · [既有试点门槛](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#verification-contract)

## 兼容、回退与交付责任

首轮写入试点记录。现行 `dispatch.md` 在首条提示中投送文档切片，历史文档投送全文。保管人可以先离线完成两次投送。若对照验证顺序有效，再由 `spec-doc-review` 维护者在评审输入组装处为适用场景实现分步投送，并通过自然入口核对首包、首答与第二包的实际顺序。只有材料已按时送达且证据指向判断指引时，才调整相应评审角色的引用。无法隔离首包的宿主沿用普通文审并记录限制。[评审输入契约](../../skills/spec-doc-review/references/dispatch.md)

任务证据沿用既有 PRD、计划、派生包、运行摘要和评审返回。历史 PRD 走已有兼容路径。若实测发现解析器误放可确定的非法状态，由对应实现维护者提出最窄的源码和消费者测试。草稿里的业务数值交由领域规则及产品测试表达。[PRD 交接回归](../../tests/unit/spec-prd-plan-handoff-contracts.test.js) · [任务包回归](../../tests/unit/task-pack-command.test.js) · [最终树回归](../../tests/unit/honest-closeout.test.js)

变更技能正文后，用磁盘上的源码做新上下文试读，再以目标宿主的自然入口核对实际取得的材料。换模型时固定宿主、权限、题目、预算，重验会改变决定的正反例，并记录实际推理档。换宿主时另外核对自然触发、引用能否取回，以及截断或会话恢复后能否重新取得出口依据。`getSupportedPlatforms()` 当前返回 Claude、Codex、Cursor、Kiro、Qoder、OpenCode、ZCode 和 Pi。共享入口发生变化时需验证投射兼容，宿主特有收益只在取到证据的环境内采纳。运行时资产由 `spec-first init` 生成。出现错放、错挡、关键漏验或新增返工时，撤回负责引用的候选版本，按授权重新投射并复跑触发反例。已经产生的错误产物交回其负责人逐件纠正。[平台清单实现](../../src/cli/adapters/index.js) · [源码与宿主边界](../contracts/source-runtime-customization-boundary.md) · [新上下文验证办法](../contracts/workflows/fresh-source-eval-checklist.md)

**建议先安排两件工作。** 产品负责人提供一项真实 PRD 和原始约定，测试负责人封存判据后观察第一位接手者。代码审查维护者为一项普通本地报告留下实际读取轨迹。前者决定是否值得改变文审材料的投送顺序，后者决定是否值得改短模板。其他入口只有出现表中所列的漏验、重复读入或后继接手困难时，再由对应维护者提出局部候选。

本稿已按产品、实施、测试三类读者的问题作了作者自查。当前待取得的是独立读者验收、真实业务 UI 整线结果与现场返工数据。源码导航曾遇到 Graphify 缺少 `anyio`，CodeGraph 也提示索引早于引擎版本。文中有关行为的依据为当前文件内容及链接所列的实际运行记录。
