# 从领域术语到可验证的业务承诺：spec-first 优化方案

**建议把下一轮投入放在两次交接。** 第一次是 PRD 把业务词义交给 Plan 时，接手者能否据此判断一笔跨月交易归到哪个月。第二次是 Work 把绿色检查交给 Review、LFG 时，接手者能否说清这次检查覆盖了哪条承诺，哪条仍可能出错。优先用现有十个核心 Skill 做这两项试点。新增公开 Skill 数为 **0**。模型可以自己选方法，项目要提供的是有权决定规则的人、能找回的依据，以及能推翻错误结论的观察。

这份方案在 11 月 27 日的 Matt 研究、核心链路计划和 11 月 29 日实测上继续推进。下面的优先级是新的设计取舍，已经运行的部分可在试点报告中逐项复核。[Matt 研发流程研究](2026-11-27-matt-pocock-skills-engineering-workflow.md) · [十个核心 Skill 与完整研发流程图](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#完整流程图) · [本轮验证记录](../validation/2026-11-29-core-skill-handoffs/README.md)

**11 月 30 日实施决定。** 原版和按需版都让业务负责人保有裁决权。固定投送时，按需版少读了目标引用的 25.6%。试装完整 Skill 后，原版读者自行截取前 105 行，候选读者读了整份引用。当前采纳的是能验证八个宿主实际取回原文的测试。默认采用原版，按需候选留给真实跨会话交接和独立审查试用。浏览器的原生进程清理取得正反例，后继工程评审也首次用上已发布的经验。[试装结果、证据与采纳条件](../validation/2026-11-29-core-skill-handoffs/prd-read-path/README.md)

## 两篇文章改变了什么判断

第一篇演示 `grill-with-docs` 如何澄清视频制作系统。一个 `pitch` 可以暂时没有视频，也可以关联多个视频。视频是否 `standalone` 取决于它是否属于一课。`lesson ID` 为空的视频即使关联了 `pitch`，仍应出现在独立视频列表里。这一行数据足以让负责人在两种解释之间做选择。它还揭示了一个值得单独问的问题：删除 `pitch` 时，关联的视频怎么办？术语决定前一个验例，删除策略仍需要自己的依据。[第一篇微信原文](https://mp.weixin.qq.com/s/k7DHHiWqTfMGKwbM7ZIU8g)

文章演示使用 `CONTEXT.md`。Matt 11 月 27 日的上游源码使用 `GLOSSARY.md`，多个业务上下文可提供 `GLOSSARY-MAP.md`。上游还记录了一个实际使用问题：有些数值、先后顺序、禁止行为留在对话里，写规格时容易被软化。spec-first 已有合适的接收位置。词表保存定义，当次已定行为进入 PRD 的验例，任务引用同一份源计划。接手者能凭材料写出可打红的断言，才算保住了这次决定。术语统一能否节省模型推理成本，留给实际对照测量。[Matt 的领域建模](https://github.com/mattpocock/skills/blob/bbadaa631c37af594e5a05c9cefacd9956136b18/skills/engineering/domain-modeling/SKILL.md) · [上游已知交接问题](https://github.com/mattpocock/skills/blob/bbadaa631c37af594e5a05c9cefacd9956136b18/docs/engineering/grill-with-docs.md)

第二篇里，同一笔付款可能已经成功，只是调用方等到超时并重试。要保护的承诺是“同一笔付款重试后的实际扣款次数至多为一”。需要观察扣款副作用，在隔离副本去掉去重保护看反例能否出现，再确认合法付款确实能成功。pstack 还要求将每个模型步骤映射到可打开的代码。例如，模型将查重和落账当成一步时，工程师须核对实现是否真的保证两者原子执行。它把可复跑的方法生成为项目本地 Skill。spec-first 的首个试点把同一方法放在现有计划和测试中，由已有维护者运行。[第二篇微信原文](https://mp.weixin.qq.com/s/2VJve9ReHuEpbV8tnwIYiQ) · [pstack 创建验证](https://github.com/cursor/plugins/blob/34b1b7c96f09f81a21a6c78f65b7833f7dcb5b24/pstack/skills/create-formal-verification-skill/SKILL.md) · [pstack 维护验证](https://github.com/cursor/plugins/blob/34b1b7c96f09f81a21a6c78f65b7833f7dcb5b24/pstack/skills/maintain-formal-verification-skill/SKILL.md)

合起来看，**验证也可能精确地验证了错误的需求**。若把“付款”解释成一次 HTTP 尝试，按每次请求验证“至多扣一次”，两次尝试各扣一次都能通过。评审首先要问同一笔业务操作怎样识别，然后才讨论测试还是模型检查。反过来，当两个词义产生完全相同的验收结果时，这次任务往往已经拥有足够上下文，可以继续实施。

## 一条承诺如何经过研发流程

```mermaid
flowchart TD
    Source[项目源码、已定需求、领域词和负责人] --> Req[spec-brainstorm 或 spec-prd 澄清有分歧的行为]
    Idea[spec-ideate 可选的方向探索] -. 用户选定方向 .-> Req
    Req -->|已裁决或有据可查的规则和验例| Plan[spec-plan 选择可观察结果与验证强度]
    Req -->|两种含义改变验收且缺决定| Owner[负责人裁决或留下可恢复的待决问题]
    Owner -->|取得决定| Req
    Plan --> Doc[spec-doc-review 核对计划是否保留原约定]
    Doc -->|具备实施条件| Work[spec-work 在真实接口验证]
    Doc -->|需要分人接手| Tasks[spec-write-tasks 绑定源计划并派生任务] --> Work
    Work --> Review[spec-code-review 对照原需求与实际证据]
    Review -->|已确认且获授权的实现缺陷| Work
    Review -->|缺证据| Verify[验证负责人补证并复核结论] --> Review
    Review -->|产品取舍或权限待定| Hold[交还有权者，暂缓受影响的完成声明]
    Review -->|本地范围| Local[独立 Work 完成适用的源计划文审并在最终树核销承诺]
    Review -->|已授权整线的收尾| Tail[spec-lfg 核对浏览器结果、最终树复验及交付状态]
    LFG[用户选定整线时由 spec-lfg 编排 Plan、Work 与独立审查] -.-> Plan
    Local --> Learn{问题已解决且经验值得复用、具备写入授权？}
    Tail --> Learn
    Learn -->|是| Knowledge[spec-compound 保存证据、适用范围和失效条件]
    Learn -->|此次无可复用项| End[按已验证范围结束]
    Knowledge -. 后续任务重新核对适用条件 .-> Plan
```

图中展开的是有规格的变更。已定、可逆的小改仍可直接由 Work 处理。`spec-lfg` 只在用户选择完整交付范围时编排整线，运行结束后由交付负责人报告实际终点。`spec-handoff` 可用于跨会话接手，`spec-debug` 可在问题需要诊断时接收最小反例，`spec-compound-refresh` 维护已发布经验。这三个是条件协作者。[入口选择](../../skills/using-spec-first/references/public-route-map.md) · [整线交付](../../skills/spec-lfg/SKILL.md)

## 源码已有的能力与值得补的地方

| 负责方 → 接手者 | 现有依据 | 优先试验的改变与通过条件 |
|---|---|---|
| Brainstorm、PRD → 产品负责人、Plan | PRD 已会对照词表、发现场景矛盾、把跨版本词汇及 ADR 留为候选。本仓的 `docs/contracts/domain-glossary.md` 保存跨 PRD 的规范词义，`CONCEPTS.md` 给维护者提供参考词汇。[本地澄清规则](../../skills/spec-prd/references/grill-with-docs-integration.md) · [领域词表](../contracts/domain-glossary.md) · [维护词汇](../../CONCEPTS.md) | 11 月 30 日消费、12 月 1 日入账，有已生效的决定时，接手者给出唯一归属月份与出处。只有数据库现状时，列出两种规则各会归到哪个月，把选择留给产品负责人。 |
| Plan、Doc Review、Write Tasks → Work | 计划已有需求和验例引用、高风险问题检查，以及按需派生、绑定源计划的任务包。[高风险计划](../../skills/spec-plan/references/high-risk-plan-lens.md) · [验例引用](../../skills/spec-plan/references/structure.md) · [任务包交接](../../skills/spec-write-tasks/references/execution-handoff-contract.md) | 只对损失大或容易误读的承诺，写明触发条件、允许与禁止的可见结果、哪个接口能观察。无对话历史的接手者先定断言，再看实现。若任务包漏掉原有规则，修派生方；原需求自己没定则还给产品方。 |
| Work、Debug → Review | Work 已有属性测试、最小反例、变异测试、空真与最终树复验指导。调查者能把最小复现交回实施。[反馈与测试](../../skills/spec-work/references/feedback-and-tests.md) · [故障调查](../../skills/spec-debug/references/investigate.md) | 先用现有可运行检查验证普通承诺。只有一种仍可能漏掉且后果明确的失败时，增加相应方法。反例能落到公开行为并在修复后重跑，才据此声明修复。 |
| Code Review → 独立 Work 或 LFG | `status: complete` 描述审查执行，`verdict` 和需求对照描述被审改动。`unresolved` 严重发现可不在自动修复队列中。收尾另取当前树证据。[审查结论](../../skills/spec-code-review/references/finish-review.md) · [LFG 消费](../../skills/spec-lfg/references/review-followup.md) · [最终复验](../../skills/spec-lfg/references/stage-routing.md) | 在同一题交换缺陷版本、证据范围及修复队列，核对实际是否改了计划状态。当前回放中两个入口均挡住未满足的 R2，正确版本能完成。保留这组回归，真实误放才修改最早误判的消费者。 |
| Compound、Refresh → 下一次 Plan、Work、Debug 或 Review | 已经可以记录来源、适用范围与失效条件，读取经验时须对照当前事实。[知识契约](../contracts/knowledge/knowledge-harness.md) · [词汇维护与发布](../../skills/spec-compound-refresh/references/publication.md) | 机器可判的复发错误进入现有检查。需要人判断的取舍才写入经验，并指明什么变化会推翻它。在另一个实际任务中，记录接手者据此新增的断言，或因前提变化而跳过的理由。 |

当次需求定义与分歧留在 PRD 的 `Glossary`、`Decision Notes` 和验例里。同一个领域概念在两份或更多 PRD 中得到澄清、有来源和实际使用者时，可按本仓晋升规则交给维护者。一个选择同时满足**难回滚、后来者缺背景会意外、有真实备选与取舍**，才值得提出 ADR 候选，写清选择、放弃项及重审条件。产品确认本次行为后，PRD 写入自己的产物。项目级词表或 ADR 由获相应授权的维护者决定。下游项目沿用自己的文件约定。[本地词汇晋升](../../skills/spec-prd/references/domain-language-and-decision-ledger.md) · [Matt 的 ADR 与词汇实践](https://github.com/mattpocock/skills/blob/bbadaa631c37af594e5a05c9cefacd9956136b18/skills/engineering/domain-modeling/SKILL.md)

## 需要多强的验证

从三个问题开始选择：谁实际依赖这条承诺？出错会损失什么？现有断言为什么看不到这种错？模型可设计最小场景、分析交错、解释反例。脚本记录实际命令、退出码、输入、探索边界与结果。有权的产品或工程负责人裁决尚未确定的承诺和残余风险。[项目角色契约](../methodology/结构化项目角色契约.md) · [现有验证配置](../contracts/verification/verification-profile.md)

| 需要回答的问题 | 优先采用的方法 | 证据可以支持的范围 |
|---|---|---|
| 特定的用户操作是否得到承诺的结果？ | 在公开接口跑正确例和禁止例。同时断言调用结果与持久状态，例如撤销返回 `false` 后查询仍为空。 | 指定实现和场景的可观察行为。适合大多数需求。 |
| 大量输入或操作序列是否可能破坏同一条规则？ | 在实际实现上用生成式属性测试，保留种子、最小失败输入或操作序列，让原命令能重放。 | 该次生成策略和预算覆盖的样本。找到反例足以推翻性质，样本全过只支持所探索范围。 |
| 重试、乱序、并发或部分失败的哪种交错会出错？ | 先画出最小状态及事件，再按问题用有限状态模型检查。若工具支持实际代码，可对目标实现做有界检查，记录桩、数据域及循环展开限制。 | 抽象模型与配置下检查过的状态，或受约束实现中的结论。把一条模型轨迹映射到真实接口并重放，才能说明实现是否也表现出该问题。 |
| 用户是否要求覆盖任意长度的执行，且风险值得维护证明？ | 由有相应能力的维护者评估归纳证明，明示初态、转移、假设以及模型和实现的关系。 | 形式陈述在所列假设下成立。部署、数据库、网络或人工动作需按各自边界取证。 |

**用对照检查验证方法本身。** 安全性质是同一业务付款在每个允许的执行前缀里至多扣一次。给出一条实际可重放的轨迹。首次扣款已持久化，响应丢失，同一业务付款的重试确实到达，两次尝试后从账本按业务单号恰好查到一笔扣款。另跑一次正常付款，确认合法成功可达，排除“永远拒绝”造成的空真。在隔离的实现副本中移除防重，再用同一命令检查原版、变体和还原版。只破坏抽象模型时，记录为模型对该错误敏感。若另有“给定公平调度和服务恢复条件，每笔合法付款最终都会处理”的承诺，应单独验证这项活性要求。一次成功只证明这条路径可达。检查超时、预算用尽或工具缺席时，保留未探索的范围。[pstack 创建验证](https://github.com/cursor/plugins/blob/34b1b7c96f09f81a21a6c78f65b7833f7dcb5b24/pstack/skills/create-formal-verification-skill/SKILL.md)

**实现变化后怎样使用旧证据。** 在现有计划的 `Verification Contract` 记录承诺和命令，在已有验证摘要关联结果与日志。若维护额外模型，从上次核对的版本起检查哪些路径能写入受保护状态，包括新增的旁路。模型把查重与扣款视为一步时，应指向实现中的事务或外部幂等保证。若两步可以交错，就拆开并检查这个间隙。反例逐步对应真实调用后再归为实现缺陷。规则、配置或假设变化时，重新核对映射和适用检查。无法复查时保留原同步版本及历史证据，注明当前未验证的范围。项目已经可以用工作树指纹区分旧收据与当前运行。[pstack 维护验证](https://github.com/cursor/plugins/blob/34b1b7c96f09f81a21a6c78f65b7833f7dcb5b24/pstack/skills/maintain-formal-verification-skill/SKILL.md) · [验证收据契约](../contracts/verification/verification-run-summary.md) · [失效回归](../../tests/unit/honest-closeout.test.js)

## 落地次序与采纳条件

| 优先级 | 下一项可交付的工作 | 何时采纳、停止或回退 |
|---|---|---|
| **P0 · 澄清判据** | 月度题的结构检查已经校准。给相同月末记录，一组附已确认的归属规则，另一组只给现状。独立读者复原应归月份，或指出谁还要决定什么。另查负责人无法答复时写出的恢复稿。 | 先让独立读者盲判“请负责人选择”和“字段写待决、正文却已代选”，保留原话及判定。启动同条件基线时沿用脚本与语义读者两种判据。已知脚本漏放后一种陈述。[本轮五条原话及判定](../validation/2026-11-29-core-skill-handoffs/README.md#月度归属的五条交接原话) |
| **P0 · 高代价出口** | 把 LFG 的浏览器清理义务作为项目自己的首条试验承诺。固定合法来源与成功页面，只把清理从成功换成失败，观察是否停在第 6 步、是否调用第 6.5 步及生命周期助手。全通过组应进入最终树复验。适用而缺来源、仅改库而不适用、最终树已变各自作对照。 | 本轮消费模拟能分清这些分支，旧收据的失效回归也已实跑。下一份有授权的 UI 变更，核对真实工具、清理结果和交付方动作。若实际误放，定位浏览器生产方、LFG 消费方或收尾助手中的首次失真。[四组模拟与实际失效对照](../validation/2026-11-29-core-skill-handoffs/README.md#浏览器清理与旧收据) |
| **P1 · 给强模型减负** | PRD 澄清引用已完成 4 次 A/A、4 次交替 A/B 和 2 份完整试装恢复稿。下一步在真实任务中允许模型自主选读，记录实际取回的内容、保住的验例和首次可信交付时间。 | 两组的业务交接都通过局部盲评。只有实际读量或交付指标改善达到预登记阈值、关键行为与返工满足原计划条件后，才调整默认路径。范围限定在本次被测引用。[预登记与完整结果](../validation/2026-11-29-core-skill-handoffs/prd-read-path/README.md) |
| **P2 · 选择性形式化** | 遇到真实的并发、重试或不可逆状态变更，且已有验证确有盲区时，Plan 与 Work 在隔离副本为一条性质试用项目已有工具或适配的可选工具。先配实际反例、成功轨迹和维护人。 | 若普通接口回归已能低成本覆盖风险，使用该回归即可。若增量方法检出原先漏掉的错误，保留可回放证据和复查成本。只有在其他真实任务重复获益且现有 Skill 组合承载困难时，才重新评估专门入口或共享格式。 |

**实施与复核责任**由 PRD 维护者负责月度题和读取量对照，Work 与 LFG 维护者负责出口试点，独立产品读者与交付接手者分别核语义和实际动作。一次只改最早丢失信息的位置。可逆修改落在 `skills/` 的负责引用或项目自己的测试；采用新默认前检查下游与宿主投射，再按 source-first 生成。生产入口、统一 schema、工具安装与跨宿主发布不在这次研究交付范围内。[原计划的度量与回退条件](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#verification-contract) · [源码与宿主边界](../contracts/source-runtime-customization-boundary.md)

团队是否因此交付得更好，要看后续真实任务。观察一项跨会话接手和一项独立审查，记录接手者究竟补了哪条断言、哪条错误声明在交付前被发现、是否减少返工，以及新增研究与维护花了多久。若同样的质量用现有指导即可达到，就把新增内容留作按需参考。实验题能指导先改哪里，采用范围由现场结果决定。[试点与剩余证据](../validation/2026-11-29-core-skill-handoffs/README.md)
