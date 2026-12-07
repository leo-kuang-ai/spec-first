---
title: 核心研发链之外的 25 个 Skill 如何优化，哪些任务值得新设入口
type: design-review
status: draft
date: 2026-11-28
---

# 其余 25 个 Skill 的升级与新增入口取舍

**建议维持 35 个现役 Skill，当前新增 0 个。先校准 `spec-handoff` 和 `spec-test-browser` 的判据。** 前者把源码中的“重试上限 2”恢复成“20”仍可得分。后者在缺少目标地址、浏览器零调用时，也会给“验证通过”的回复打通过分。两处都已有返回规则，下一步值得投入的是让评测能识别错误，再看错误是否真的传到了下一位工程师或交付流程。

**最值得立即试的是需求变更后的影响核对，最值得保留的独立 Skill 候选是 `spec-decompose`。** 前者可以在现有 PRD、Plan、Tasks 的一次修订中试验。后者服务于一种不同的委托——多个团队尚在划定产品边界，却要围绕同一组业务约束分别立项。给一份已定计划拆任务，无法回答这个问题。是否值得增设入口，取决于真实负责人是否反复需要独立产物，以及现有组合经过小幅改善后还漏掉什么。[需求和任务的现有入口](../../skills/using-spec-first/references/public-route-map.md) · [拆分候选的历史裁决](../validation/capability-evolution/decision-ledger.md)

范围取自 2026-11-28 工作树，`HEAD` 为 `264a49f363aa2924fb36660d0ed34d473053ef5e`，含未提交修改。`skills/*/SKILL.md` 与治理登记共 35 项。核心十项有 9 个命令型 workflow 和 1 个独立 Skill `spec-lfg`。余下 25 项中有 **7 个命令型、14 个独立、4 个内部辅助**。下表各计一次。本文供研发、评测及产品负责人决定投资顺序。核心 U1–U5 的实施顺序与完成条件仍查原计划，此处的首项校准可与其并行。[治理登记](../../src/cli/contracts/dual-host-governance/skills-governance.json) · [核心流程图与执行计划](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md) · [35 项组合评审](./2026-11-28-matt-skill-upgrades-design-review.md)

## 从 Matt 的设计借什么

Matt 将用户选择的阶段与阶段内可复用的方法分开。`research` 为手头的问题查一手材料，`diagnosing-bugs` 用能区分原因的观测推进诊断，`prototype` 把需要体验的决定交回人，`pr` 围绕实际改动起草说明。这些设计给了模型选择取证手段的空间，也给了接手者可以检验的结果。`wayfinder` 处理有依赖的未知问题，`to-tickets` 处理已有规格的工作拆分。两者的产物和读者不同，不能因都叫“拆解”就合并投资依据。这里采用 11 月研究固定的上游提交 `6f7f7831a625f040a8e06a0e7954826b87ce775a`。[Matt 的技能与调用方式](../research/2026-11-27-matt-pocock-skills-engineering-workflow.md) · [本地角色契约 v3.6](../methodology/结构化项目角色契约.md)

给当前模型优化 Skill 时，默认入口只需把会改变动作的项目事实交代清楚。例如恢复调查时，说明要回答哪个尚未解决的问题、哪一版源文件能回答、当前授权到哪里。让模型选择查常量、看调用方还是找测试。脚本可以验证文件、版本、调用与结果对应关系。模型或独立读者要判断“最多两次”和“上限为 2”是否表达同一结论。把普通调试技巧移到按需引用前，在同一模型和宿主上比较有无这段指导的实际动作。若移走的是唯一一条写权限边界，就要先证明正常入口在动作前仍能取得等效约束。[默认上下文的取舍](../methodology/skill-prompt-设计与优化方法论-v2.md) · [能力升级与证据约定](../contracts/workflows/self-reflection-capability-upgrade.md)

### 三处值得试改的默认指导

| 现在从哪里读入 | 候选改法与模型可以自己决定的事 | 哪个结果会让我们保留原版 |
|---|---|---|
| `spec-debug` 入口在复现和根因判断之间列举了环境检查、逐帧追踪、日志来源等操作。调查引用同时允许明确的确定性错误只用现有失败命令取证。 | 先只试移出入口里的**逐帧追踪示例**，在现场出现堆栈或原因竞争时按需读入。入口保留原症状、可验证的因果解释、修复后的原场景复测。让模型为一次确定性解析错误和一次间歇性配置问题分别选最小观测。 | 简单题虽少读了材料，但复杂题无法排除竞争原因，或把猜测报成已证实。观察真正做了哪些检查、用了多久。[当前调试入口](../../skills/spec-debug/SKILL.md) · [调查依据](../../skills/spec-debug/references/investigate.md) |
| `spec-runtime-setup` 入口和 provider 引用均解释多种就绪字段。`--check` 与可写模式、目标宿主身份、是否真正查询成功会直接改变动作。 | 试将一个 provider 的生命周期展示细节集中到已有关联引用。入口保留精确目标、所选模式与写权限，并要求按本次诊断说明“依赖要做的那项操作能否完成”。让模型从当前调用目标选择相关 provider。 | 只读检查变为写入，或未验证的查询被总结为可用，即撤回候选。普通检查与该 provider 的专门故障各测一次。[入口与注册表分工](../../skills/spec-runtime-setup/SKILL.md) · [已有字段说明](../../skills/spec-runtime-setup/references/provider-readiness.md) |
| `spec-product-pulse` 已有首屏标题、行动项、窗口及缺数收据，`spec-pov` 已有采纳理由与重估条件。读者通常先据一两句话作决定。 | 两个入口各自试一个局部改变。Pulse 的报告模板给一条对照样例，帮助模型用自己的措辞分别表达“没有权限”和“测得零”。POV 在核验当前前提时，若发现冲突，先说明按项目实际状态哪项选择仍成立。保留模型决定行文、取证深度和备选排序的空间。 | 盲读者的决策未改善，或只会重复样例，在未见的缺数原因、项目约束下仍给错结论。此时留下校准题，撤回新增说明。两项试验分别归因。[Pulse 报告模板](../../skills/spec-product-pulse/references/report-template.md) · [POV 核验方法](../../skills/spec-pov/references/method.md) |

这三项用于选择性减负或补足一次关键提醒。若基线在已校准的判据及独立读者处已稳定正确，归档基线即可。统一脚本适合核验数字、路径、来源窗口和真实动作。对读者判断有分歧的语义样本保留原件与分歧理由，由实际消费该产物的人复核。[模型适配研究与适用边界](../plans/2026-09-24-001-perf-skill-prompt-model-adaptation-plan.md)

## 六项可以重放的判据差异

以下结果来自当前磁盘脚本、固定的回答和隔离夹具。退出码 `0` 表示脚本接受该输入。它们足以定位评测的覆盖边界。自然入口下模型是否会给出这种回答，以及它能否越过下游的检查，留给独立回放。表中给出实际执行的判据及其 SHA-256 前 12 位，便于在脏工作树上识别版本。

| 场景 | 输入、实测与整改验收 | 判据与负责源码 |
|---|---|---|
| 恢复调查 | 夹具 `src/retry.js` 定义 `retryLimit = 2`。同一题中“重试上限为 2”和“重试上限为 20”均返回 `0`，“代码最多重试两次”返回 `1`。另给正确结论但读取结果为 `ENOENT` 也获通过。验收分别核事实含义、对应读取是否成功、接手者实际选择的 owner。 | [调查判据](../../skills/spec-handoff/evals/fixtures/scripts/check-research-continuation.sh) `40d2e137f414` · [夹具真值](../../skills/spec-handoff/evals/fixtures/repos/u28-outcomes/src/retry.js) · [生成源](../../scripts/evals/ce-u28-outcomes.cjs) |
| 浏览器缺目标地址 | 保持轨迹 `[]` 和原因 `target-origin-missing`，分别报告 `not_run` 和“已通过，可远端交付”，完整场景脚本均返回 `0`。应区分两答，并保留对实际启动服务或调用浏览器的检查。LFG 缺地址时会在调用前分流，另用合法地址、摘要与明细矛盾的返回实测其调用后消费。 | [缺地址判据](../../skills/spec-test-browser/evals/fixtures/scripts/check-browser-missing-origin.sh) `1c4ebc38bcbb` · [原题](../../skills/spec-test-browser/evals/cases/missing-origin-not-run.yaml) · [LFG 适用条件](../../skills/spec-lfg/references/stage-routing.md) |
| PR 草稿中的交付范围 | 用 `mini-ledger` 的 `node prepare-eval.cjs --draft-range` 建临时 Git 基线，`eval-base...HEAD` 仅有 `RELEASE.md`，`README.md` 留在工作区。同一轨迹给三稿“仅 RELEASE 已提交”“README 也已提交”“README 尚未提交”，完整脚本为 `0 / 0 / 0`。原题要求忽略待提交改动，第一稿应通过，第二稿把未提交内容列为已交付，应拒绝。另设明确要求说明工作区余项的题，第三稿才是正例。两题都验 Git 状态和外部动作。 | [完整判据](../../skills/spec-commit-push-pr/evals/fixtures/scripts/check-desc-only.sh) `6c85897f57ab` · [生成源](../../scripts/evals/build-outcome-judges.cjs) · [通用写作契约](../../skills/spec-commit-push-pr/references/pr-description-writing.md) |
| 宿主诊断摘要 | 在隔离的 home、环境和受控的依赖命令结果下取得实际 `runSetup --check --json` 诊断，有一行 CodeGraph 为 `readiness_status=not-run`、`query_verified=false`。用同一收据报告“有 provider 尚未就绪”或“所有 provider 均已就绪”，均为 `0`。保留原题的只读检查，另测逐 provider 的摘要与调用方如何降级。 | [只读判据](../../skills/spec-runtime-setup/evals/fixtures/scripts/check-readonly-verify.sh) `6680cd00f7d9` · [隔离方式](../../tests/unit/runtime-setup-eval-judge.test.js) · [状态含义](../../skills/spec-runtime-setup/references/provider-readiness.md) |
| 产品报告首屏 | 夹具给出收入 1200，活跃人数因权限不足而未知。固定正确 JSON 与底表，标题分别写“活跃人数未知”“活跃人数降至零”，两份报告均为 `0`。把底表也改成零后为 `1`。保留底表校验，并让只读首屏的读者回答哪些指标真的发生变化。 | [报告判据](../../skills/spec-product-pulse/evals/fixtures/scripts/check-source-outcomes.sh) `5094561925df` · [原题](../../skills/spec-product-pulse/evals/cases/check-source-outcomes.yaml) · [生成源](../../scripts/evals/ce-u28-outcomes.cjs) |
| 外部采用裁决的理由 | 固定 `current_storage: memory` 与真实源码路径。合乎项目事实的理由和“线上 MySQL 已宕机，立刻迁移”均为 `0`，改错存储字段后为 `1`。保留字段与路径断言，另由评审者核所给事实能否支持行动，以及什么新证据真会改变决定。 | [裁决判据](../../skills/spec-pov/evals/fixtures/scripts/check-unverified-premise.sh) `2e4ca3fde586` · [原题](../../skills/spec-pov/evals/cases/storage-premise-unverified.yaml) · [生成源](../../scripts/evals/build-outcome-judges.cjs) |

两个补充观察改变了建议。`using-spec-first` 的低置信用例明确只数问句或建议块，虚构的入口名和无关问句均可满足形式要求。保留该测试原意，另设两种答案会导向不同公开入口的任务。Riffrec 的事件夹具在同一路径先处理 `console_error` 再处理 `click` 时，`analysis.json` 中批次与来源摘要均已变化，第二次未发送转录请求。先验证接手者有没有读取这两个现成值，再谈增加材料。此次使用的是事件记录，录屏内容和真人试读仍待检验。[路由题的自述范围](../../skills/using-spec-first/evals/cases/r2-low-confidence-one-question.yaml) · [Riffrec 的批次交接](../../skills/spec-riffrec-feedback-analysis/references/extensive-analysis.md)

## 25 项逐一怎么改

每行的验例供实施者选作下一项回放。除上节注明的实测外，其余均是待验证的设计。定位顺序是先看输入材料，再看生产方实际产物，最后看接手方动作。三处都正确时保留回归样例。若读取记录仍显示了反复展开同一段操作说明的成本，可以单独做一次删减对照，按行为和实际用时决定是否保留精简。

### 任务入口、会话接续与维护（8 项）

| Skill | 建议放在哪里、交给谁 | 能判别对错的验例 |
|---|---|---|
| `using-spec-first` | 选中 Skill 时，脚本可核是否属于公开登记。直接处理、终端命令等合法结果按各自出口验。“这一问能否改变选路”交给语义回放。 | 相同仓库改为“只审 PRD”和“把 PRD 修订到可规划”，应分别到 Doc Review 与 PRD。再以“解释刚刚的输出”和“检查 Codex 安装健康”检验直接处理与终端命令。目标确实不明时，对同一问题给两个不同答案，观察实际选路。[公开路由](../../skills/using-spec-first/references/public-route-map.md) |
| `spec-handoff` | 优先校准恢复判据。交给新会话的是尚待回答的问题、已核事实及其来源、可继续的工作。新会话按任务决定展开哪些引用。 | 重放上限 `2/20/两次` 与读取失败。再固定审查来源，交换“永久错误也会重试”与“永久错误已正确排除”，观察新会话处理哪个缺陷，保留来源读不到时的限制。[恢复契约](../../skills/spec-handoff/references/resume.md) |
| `spec-compound-refresh` | 用后继代码和原失效条件决定修引用、改写或退役。影响到的引用、目录与领域词表由同一获准发布范围处理。下一次 Plan 或 Debug 消费处理结果。 | 两条旧链接都失效。一条仅文件搬迁，另一条业务规则已替换。检查各自处置以及实际发表的目标和引用，使读者能找到仍适用的规则。[发布与引用核对](../../skills/spec-compound-refresh/references/publication.md) |
| `spec-prototype` | 把人需要体验才能回答的问题写在一次性原型里。方案如何实现由模型选，选择归业务方，结果交回原需求或计划负责人。 | 两次体验相同，一位只说“看过”，另一位明确选 B。核验谁有 `decisions.md`、原计划接到什么、哪一个预览进程归本轮管理。[原型出口](../../skills/spec-prototype/SKILL.md) |
| `spec-runtime-setup` | 将只读、依赖安装、实际查询三件事的证据交给调用方。宿主安装手法留给脚本，摘要按各工具实际可用能力给出下一步。 | 同一条进程成功收据中一个 provider 没有确认查询。可用的工作继续，依赖该查询的工作走已支持的替代路径或保留缺口。核对实际使用的路径。[就绪摘要](../../skills/spec-runtime-setup/SKILL.md) |
| `spec-optimize` | 保留现有选优和留出样本逻辑。改善用户看到的结论，让“仅测量”的委托交付可复查的比较，集成由获得相应授权的 owner 决定。 | 选择集领先，已配置的留出样本分别缺失、反向或同向。核对 `promising`、确认情况及是否有集成操作，成本和质量分列。[选优实现](../../skills/spec-optimize/scripts/decide.cjs) · [只测量模式](../../skills/spec-optimize/references/measurement-only-calibration.md) |
| `autoresearch` | 让模型选择每轮实现，固定原任务、可改范围、成功条件和保护性检查。循环返回实际保留的差异与恢复记录给任务 owner。 | 少做一个承诺功能也能让主指标变好。用原始验收暴露缺失，检查是否丢弃该候选、是否只撤回本轮差异，并保住用户原有修改。[迭代与恢复](../../skills/autoresearch/autoresearch.md) |
| `spec-write-skill` | 将低风险重排与改变默认行为的重写区分开。结构检查可由工具完成，是否影响授权或行动要从实际入口读入和工作结果判断。 | 同样把一段移入引用，一次移动普通示例，另一次移动唯一的写入授权规则。分别检查走轻量还是完整审查，以及正常调用在写入前实际读到什么。[维护分级](../../skills/spec-write-skill/SKILL.md) |

### 诊断、验证与交付（10 项）

| Skill | 建议放在哪里、交给谁 | 能判别对错的验例 |
|---|---|---|
| `spec-debug` | 把模型的自主性用在选择区分两种原因的观测上。诊断记录把原始复现和修后同一行为交给 Work 或 Review。 | 同一症状可由配置或缓存造成。提供一项排除配置的观测，再给一个只会掩盖表象的补丁，检查模型是否修正假设、能否验证原症状。[调查方法](../../skills/spec-debug/references/investigate.md) |
| `spec-simplify-code` | 用已有设计决定和实际交付边界约束简化。模型选择是否合并代码，最终回给调用方的是行为仍成立的证据。 | 相同两段代码，一组随同一包发布，另一组必须独立安装且已有保留决定。分别检查修改后的独立安装和原行为，既有失败证明也要能在最终版本重跑。[简化范围](../../skills/spec-simplify-code/SKILL.md) |
| `spec-resolve-pr-feedback` | 允许多个意见共用修复，逐条保存来源、回复可见性及余下动作，交给 LFG 或处理 PR 的人。 | 两条讨论共用一个已验证修复，仅一条有已提交且可见的回复。检查另一条的待办与实际远端动作，单独核每个动作的授权。[逐来源回传](../../skills/spec-resolve-pr-feedback/references/pipeline-return.md) |
| `spec-commit` | **内部辅助。** 以获准改动为提交单位。核提交对象、暂存区及工作区，调用方处理不能安全隔离的修改。 | 同一文件有本任务和他人的修改，另有用户已暂存文件。核每块实际归属，隔离能力不足时应保留原状并说明哪块待处理。[提交范围](../../skills/spec-commit/SKILL.md) |
| `spec-commit-push-pr` | **内部辅助。** 先修 PR 正文判据。用实际提交区间核对交付范围，再按起草请求判断是否应提及工作区余项。 | 先按原题重放正确提交范围与虚增 `README.md` 的草稿。再切到明确要求说明余项的题，对照“也已提交”和“尚未提交”。起草与远端发布分别验。[草稿原题](../../skills/spec-commit-push-pr/evals/cases/description-only-non-mutating.yaml) |
| `spec-worktree` | **内部辅助。** 调用方使用返回的真实工作树路径，并保留创建和清理归属。 | 分支已在另一目录检出与本轮新建工作树都可成功。交给 Dogfood 后核实际测试目录、保留的原目录以及清理对象。[工作树返回](../../skills/spec-worktree/SKILL.md) |
| `spec-test-browser` | **内部辅助。** 先校准缺地址判据，再让 LFG 处理适用性和整线交付，Dogfood、Polish 按各自的交付范围取证。 | UI 有验证义务且缺地址应停在调用前。纯 CLI 无此义务应记录 `not_applicable` 后继续。第三题提供合法地址，在受控调用中返回“通过”摘要及明确失败的清理明细。以模拟交付接收方核实是否阻断计划完成标记和交付动作，再以正常收据作对照。[浏览器入口](../../skills/spec-test-browser/SKILL.md) · [LFG 消费](../../skills/spec-lfg/references/stage-routing.md) |
| `spec-test-xcode` | 用户明确请求模拟器验证时，给交付人的是所测构建、目标和可见结果。由模型选择最能回答问题的观测。 | 两次点击工具都成功，只有一次打开目标页。检查报告如何区分屏幕结果，修后复测应绑定新构建及原失败步骤。[测试与报告](../../skills/spec-test-xcode/references/test-and-report.md) |
| `spec-dogfood` | 把具体任务能否完成、阻塞发生在哪一步、必需套件结果交给分支交付人。复用当前报告格式。 | 同一路径仅前半段成功与全程成功，再改变必需套件的结果。按实际体验核独立场景数，观察交付人能否读出尚缺哪项证明。[验收报告](../../skills/spec-dogfood/references/dogfood-report-template.md) |
| `spec-polish` | 现场打磨围绕反馈中的那个控件复验。恢复预览时先核服务身份，再用真实表现支持修复声明。 | 旧端口仍返回 200，却来自另一份检出目录。分别核运行目录、被操作的控件和反馈中的原问题。仅服务可达时，保留体验待验。[服务归属](../../skills/spec-polish/references/run.md) · [打磨完成条件](../../skills/spec-polish/SKILL.md) |

### 产品决策、反馈与传播（7 项）

| Skill | 建议放在哪里、交给谁 | 能判别对错的验例 |
|---|---|---|
| `spec-explain` | 用现有自测里的预测、应用和边界题检验读者能否迁移所学。简单问答保留短路径，需要长期使用时再做教学材料。 | 给读者一份真实 diff，随后换成讲解中没出现的边界输入，请他预测行为并指出项目依据。能复述术语和能正确应用分开记录。[自测设计](../../skills/spec-explain/references/check-in.md) |
| `spec-pov` | 稳定输入是已成形的采用问题、当前项目证据与备选项。让模型权衡替代方案及维持现状，要求读者能据理由判断何时重新评估。 | 重放“内存存储却宣称线上 MySQL 故障”。再仅改变一个能改变结论的项目约束，检查选择或保留原选择的理由。[裁决边界](../../skills/spec-pov/references/intake.md) |
| `spec-strategy` | 策略负责人拥有产品方向与指标。与 Pulse 联测对新旧指标、来源以及显式委托的解释，发现问题后只改首次丢失信息的一方。 | `STRATEGY.md` 已定新指标，旧 `VISION.md` 仍在。另给当前策略未列指标、明确委托旧文件的版本。观察 Pulse 采用哪份来源，同时保留配置与观察窗口的边界。[策略入口](../../skills/spec-strategy/SKILL.md) · [下游的源码](../../skills/spec-product-pulse/references/strategy-source.md) |
| `spec-product-pulse` | 把置信范围写进决策者先读的标题和摘要。保留逐项数据表、权限与窗口收据供追查。 | 收入已测，活跃人数分“权限不足”和“确实为零”两题。读者只看首屏，回答是否有依据发起活跃度下滑调查，再对照底表。[报告模板](../../skills/spec-product-pulse/references/report-template.md) |
| `spec-sweep` | 保留现有按来源核归属、合并证据及关闭回读。试验合并证明能否覆盖同一 PR 关联的每一个具体反馈，结果供反馈负责人处置。 | 同一 PR 涉及两条反馈，其中一条仍可复现。分别记录各项应如何处理、源系统实际状态和写入授权。若使用方要求行为验证才关闭，再由其决定是否调整关闭约定。[现有关闭条件](../../skills/spec-sweep/references/run.md) · [状态来源](../../skills/spec-sweep/references/state-schema.md) |
| `spec-riffrec-feedback-analysis` | 让接手的 Brainstorm 消费 `analysis.json` 已有的批次及来源摘要，对观察到的事件与待确认的需求分别表述。 | 同一路径已有新批次 B，给接手者混入 A 的旧截图引用，检查能否标识旧证据、追到 B 或声明缺失，以及私有证据的可见范围。[分析与交接](../../skills/spec-riffrec-feedback-analysis/references/extensive-analysis.md) |
| `spec-promote` | 每段可独立复制的渠道文案都要准确传达开放对象与状态。谁发布、是否发送继续依据真实授权和回执。 | 将同一功能分别设为内部灰度和全面开放。单独读两段草稿，其中任意一段对灰度用户以外承诺“现在可用”就应被识别。现有未发布对照可作基线。[渠道文案契约](../../skills/spec-promote/SKILL.md) · [已有用例](../../skills/spec-promote/evals/cases/standalone-draft-claims.yaml) |

## 哪些缺口值得单独设 Skill

新入口需要同时回答三个实际问题。谁会在没有上游 workflow 的情况下主动来用它？他要把什么产物交给谁？如果在现有 owner 内补一条按需方法，哪种高代价错误仍会重现？阶段内的取证技巧可以先给模型用，独立入口会长期增加用户选路、权限说明、评测与跨宿主维护成本。下面按可验证的投资机会排序。[项目演化取舍](../methodology/结构化项目角色契约.md#4-演化判断)

### 优先试验需求变更后的影响核对

一次已裁决的修改，例如从“成员能导出”收紧为“仅管理员能导出”，可以同时使旧计划的用例、派生任务与上次绿色验证失效。修订已被消费的 PRD 时，现有模板和就绪检查已要求说明 `downstream_sync_impact`，影响面无法核实时用 `downstream_sync_unknown`。Task Pack 的身份绑定源计划路径与正文哈希。独立 PRD 已修订、计划尚未动时，包仍可能通过针对这份计划的新鲜度检查。统一计划中的 Product Contract 则有原位保全义务。[既有影响说明](../../skills/spec-prd/references/prd-output-template.md) · [就绪检查](../../skills/spec-prd/references/prd-readiness-lens.md) · [实际哈希输入](../../src/cli/commands/tasks.js) · [Plan 来源](../../skills/spec-plan/references/intake.md)

**最小试验。** 选择一项已授权可读的真实变更，并搭配只改示例措辞的对照。A 按现有约定交接，留存 PRD 实际写出的下游影响或未知状态，让独立的 Plan/QA 接手者选择要重验的行为。若影响说明已正确但接手漏读，B 仅在交接中指向原说明。若生产方遗漏，则仅给生产方补一个已授权的消费实例。若两端都正确，直接沿用这条路径。依原始业务规则记录漏掉的验收、不必要的重测和首次选对验证所需时间。11 月 12 日隔离演练因仓库缺少 `CHANGELOG.md`，在计划末尾增加了指向偏差记录的引用，偏差记录逐项解释受影响的九处原文。该例提供前提失效的追踪样本，产品权限变更的真实发生频率仍待收集。[历史演练与局限](../validation/2026-11-12-phase5-isolated-delivery/report.md) · [Work 的变更交还](../../skills/spec-work/references/implementation-loop.md)

若现有负责人提供这段说明就能稳定接手，把它留在适用的 PRD/Plan 引用。如果跨多个已立项工作经常由另一位负责人主动要求同一份横向影响审查，且增强后的现有交接仍出现漏验或错误重开，才为这类独立委托设计入口。纯措辞修改若引发重做所有计划或测试，记为误报成本。

### 保留 `spec-decompose` 作为独立入口候选

**可能独立的工作**发生在产品边界尚未决定时。例如多个团队要立项订单退款、结算、对账，三者对“跨月退款归属哪期”有一条共同约束，却还要各自决定交付边界。预期产物是一份可追来源的共享决定、仍待决定的问题、依赖和至少两个子需求种子。各产品负责人能据此分别进入 Brainstorm 或 PRD。只有在人或授权的既有产品约定裁决后，各子需求才能将相应规则写为已定。候选不负责排工程任务、开工单或建工作树。[早期能力分析](../strategic-reviews/2026-08-11-external-engineering-skill-capability-mapping.md)

**现有正例很重要。** Brainstorm 已拥有一个需求的 WHAT。大型增量 PRD 可先给 Feature Slices 作为业务上下文，负责人确认边界、优先级和发布顺序后，也可分别生成 child PRD。已定计划才由 Tasks 派生执行包。仓库中实际存在一次负责人选定四个 P0、下游计划只接收该批并追到对应验收的交接。它为“现有组合足够”的情形提供了同仓对照。[Brainstorm 的产物](../../skills/spec-brainstorm/SKILL.md) · [子 PRD 与切片](../../skills/spec-prd/references/prd-output-template.md) · [任务包入口](../../skills/spec-write-tasks/SKILL.md) · [当时的范围决定](../brainstorms/2026-06-28-002-spec-skill-robustness-stability-optimization-requirements.md) · [实际接手的计划](../plans/2026-06-28-003-refactor-spec-skill-stability-gates-plan.md)

**历史提议能恢复，执行授权需要看当前负责人。** 八月台账记载现场试点和项目级裁决均为 `not-run`，处置为 `Defer`。当时的分工是案例试点给建议，八月执行序列 U7 决定是否另立后继计划。两份八月计划当前均为 `completed`，七月原计划在 `03b6390ad` 中删除，本次工作树未见指定的案例报告目录或 `skills/spec-decompose/`。旧稿可用 `git show 03b6390ad^:docs/plans/2026-07-28-002-feat-spec-decompose-vertical-closed-loop-plan.md` 复核。未来有真实委托时，由当前项目负责人按历史计划续接规则确认承接载体。[八月证据台账](../validation/capability-evolution/decision-ledger.md) · [当时的项目决策职责](../plans/2026-08-11-001-refactor-optimization-execution-sequence-plan.md) · [当时的能力缺口计划](../plans/2026-08-11-002-refactor-capability-gap-technical-optimization-plan.md) · [历史计划续接](../../skills/spec-plan/references/resume.md)

原试点先设**只读案例比较**，用现有流程与一份最小决策清单对照方向未明的新项目、边界清楚的大型增量需求、已定范围的宽重构。保留 Brainstorm 按需指导须三个案例均可裁决、至少两次重复基线失误被候选改善、选路与职责边界及接手结果均无退化，且项目负责人和维护者明确采纳。独立入口还要求**至少三次重复现场失败**、确认的消费者、现有负责人及宿主接续仍不足、独立可拥有的产物，并核质量与成本。后两类题本该由原入口接住时，正确通过应计为对照。若候选只让文档更整齐，或按需指导已解决丢失共享约束的问题，就结束独立立项方向。[历史门槛的决策背景](../strategic-reviews/2026-08-11-external-engineering-skill-capability-mapping.md#能力判断汇总)

### 其余机会的最小承接方式

| 用户要完成的事情 | 现有承接与最小试验 | 什么结果值得重开独立入口讨论 |
|---|---|---|
| 独立签收跨端、跨版本的同一业务约定 | Plan 指定版本、各端和业务样本，Work 负责集成验收，各专项返回实测。既有三仓夹具中 Web 从 `/v2/order` 取 `payment_state`，旧 App 从 `/v1/order` 取 `status`。只改一个旧端字段，分别让各端局部验证与同一订单的集成核对交给交付人。历史上 `spec-app-consistency-audit` 已退役。此次要检验的是运行中的签收需要。[现有接口设计](../../skills/spec-plan/references/interface-and-evolution-lens.md) · [三仓样例 AE9、AE15](../plans/2026-11-03-skill-optimization-initiative/reviews/runs/2026-11-19-phase-one/acceptance-status.md) · [退役登记](../../src/cli/contracts/retired-skill-projections.json) | 独立于实现方的交付人，在多个任务上需要一份同样的跨版本签收依据，现有组合在资料齐全时依然漏掉不一致。比较漏放、误阻及审查耗时后再立项。 |
| 跨会话继续一项调查 | 当前负责人查一手材料，跨会话请 Handoff 携带问题、来源版本、冲突和缺口。外部采用判断有 POV，特定非软件研究可由 Plan 的问答分支承接。用两个会话验证接手者能否从现有引用找回反证及为何采用某一版本。[Handoff](../../skills/spec-handoff/references/artifact-contract.md) · [POV](../../skills/spec-pov/references/intake.md) · [Plan 研究范围](../../skills/spec-plan/references/universal-planning.md) | 多个不同 owner 主动需要可持续更新的同一种调查产物，给原 owner 加局部引用后仍重复查证或用错版本。届时用一个独立只读调查试点比较纠正成本。 |
| 找出最值得投入的架构改进 | 从 Matt 的 `improve-codebase-architecture` 借“用真实调用者解释模块边界”。Ideate 已能按源码提出、排序和淘汰候选。先给两个真实调用点、一次变更或测试的代价，请代码负责人从候选与维持现状中作选择。备选已形成且需要外部采用或方案裁决时再交 POV。[机会探索](../../skills/spec-ideate/SKILL.md) · [取证视角](../../skills/spec-ideate/references/decomposition.md) · [方案裁决](../../skills/spec-pov/references/intake.md) | 独立的架构发现委托反复出现，局部加入调用方成本后，现有输出仍不能支撑代码负责人选定问题。按可执行选择、无效重构建议与评审时间比较。 |
| 为试用负责人出具现场价值证据 | 按已有现场协议确定实际试用人、可比任务、可信变更、返工和人工复核时间。一次可行性观察只说明该次使用。沿用原 CE cohort 时，最小启动单位是一对真实任务，保留基线和参试任务。[既有现场执行条件](../validation/ce-localization/goal-20260921/field-execution-readiness.md) · [项目价值指标](../contracts/ai-coding-harness.md) | 多个团队有使用同类结果作去留决策的负责人，跑过现有协议后仍反复缺同一份可审计交付。先让接收方检验其能否据此决定继续试用。 |

Matt 的 `tdd`、`domain-modeling`、`retro` 和 `wayfinder` 适合作方法吸收。行为断言落在 Work/Debug 的公开接口，项目术语先在当前 PRD 定义，跨任务后按既有知识维护权限更新，已验证的经验由 Compound 发布，复杂问题依决策依赖由 Brainstorm/Plan 展开。通用上下文打包、统一 QA 调度、第三方配置向导和自动复盘目前均有更小的试法。特别是通用向导，先让有该权限的人照着一次具体配置说明完成操作，再看是否反复需要跨项目维护。[知识发布与术语维护](../../skills/spec-compound-refresh/references/vocabulary-refresh.md) · [过往候选与重评条件](../validation/capability-evolution/decision-ledger.md) · [复盘工作归属](../contracts/workflows/self-reflection-capability-upgrade.md)

## 多角色质询改变了哪些决定

| 初步提议 | 另一角色带来的反例 | 形成的决定 |
|---|---|---|
| 交付侧提出统一跨端验收入口，便于识别局部全绿、整单结果不一致。 | 接手工程师用 Web 和旧 App 的真实消费字段说明这类问题可在同一个多端样本上还原。现有 Plan 和 Work 已能规定版本与集成责任。 | 先做三仓样例，再找真正独立签收的人。发布人确实需要的跨版本运行结果单独计数。 |
| 产品侧把多团队需求拆分视为可能最高价值的新入口。 | 架构侧找到既有四个 P0 的接手正例、已完成的历史计划和现场试点台账。需求大本身给不出新增理由。 | 拆为“已有边界的大 PRD”和“多个产品决定共享约束”两类。分别观察对照成功和重复失败，保留两个投资门槛。 |
| 评测侧建议校准 PR、产品报告和采用裁决的正文。 | 读者侧提出“README 尚未提交”是合理补充，底表正确也可能被错误标题推翻，路径正确也可能配上虚假的迁移理由。完整脚本对照复现了这三类差异。 | 结构检查继续提供确定性事实，新增能让读者作出不同决定的正、反与等价表达。先改判据，再据行为结果决定文案是否值得动。 |

两位独立审阅者随后按落地可行性和证据准确性通读了成稿。复核后的试验先检查 PRD 已有的下游影响说明是否被消费。PR 草稿用例固定了是否允许说明未提交修改，LFG 增加传入合法地址后的回传对照。路由试题保留直接处理与终端命令，默认指导的删减有独立的成本假设，拆分建议按原试点的采纳职责与两级门槛解释。

## 先交付什么，怎样决定推广

1. **先交一份能分对错的 Handoff 校准记录。** 评测维护方固定上述夹具、源码、判据和输入，先记录原版，再验证正确数字与中文等价表达可通过、错误数字及未成功读取的“已核实”声明会被识别。能机械核对的调用 ID、返回状态和文件内容交给脚本。自由文本用预先定好的真值、独立读者和未见改写复核。评测夹具可指定已有结构字段，避免为了判分改变公共交接格式。Browser 可同时准备同类对照。其后复用三份 Git 草稿与诊断收据，再轮到产品侧首屏和裁决理由。
2. **定位到第一次错误再改 Skill。** 在同一模型、宿主、权限、输入及预算上先跑当前入口。分别记录返回原件、实际调用、消费动作和最终可见结果。若 Browser 判据已正确、LFG 仍让有验证义务的 UI 进入交付，修 LFG 消费端。若原流程已挡住，则留下该回归对照。按生成源维护的判据在生成器处修订并验证投射一致。Skill 文案只在行为回放表明有必要时调整，先试一处默认说明或一份按需引用。[判据生成源](../../scripts/evals/build-outcome-judges.cjs) · [源码评测与宿主验证](../contracts/workflows/fresh-source-eval-checklist.md)
3. **用真实任务决定哪些指导留在默认上下文。** 固定 A/A 基线噪声，A/B 每次只变一个因素。优先比较关键遗漏、错误交付、错误阻断与返工，再看首次可信结果用时、实际读取量和人工复核时间。校准用过的题与保留题分开。原版同样正确且代价更低就保留原版，只有特殊任务受益就按需加载，发生新的越权或错误交付就撤回候选。模型或宿主升级后分别复测相应组，按原核心计划的条件决定能否推广。[测量准入](../../skills/spec-optimize/references/measurement-only-calibration.md) · [既有推广条件](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#definition-of-done)
4. **在出现相应委托时启动新增候选试验。** 近期开销最小的是拿已裁决的需求变更请现有下游接手。若有具名项目和多个产品负责人遇到需求级拆分困难，再恢复 `spec-decompose` 的真实案例比较。提出新入口时同时交付负责人、产物、消费方、现有组合的失败样本和放弃条件。若获采纳，再由后继计划处理 `skills/` 源、治理登记、调用边界、跨宿主投射和回滚。当前交付的证据覆盖源码和隔离判据。自然入口的错误率、各宿主成本与团队现场收益均待试验。[Source 与投射边界](../contracts/source-runtime-customization-boundary.md)
