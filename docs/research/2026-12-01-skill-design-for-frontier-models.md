# 强模型时代，研发 Skill 该保留什么

**建议把优化单位从 `SKILL.md` 改成一次可验收的任务路径。** spec-first 先在真实需求上观察 `spec-prd`、`spec-doc-review`、`spec-plan` 的交接是否漏掉原始约定，再选一条已有预算的 `spec-code-review` 本地报告路径，试验能否少读材料而保持同样的发现和结论。最值得删的是模型已经稳定会做、且其他位置已经可靠负责的指令。最值得补的是项目独有的业务规则、影响决策的反例，以及能说明任务何时可以结束的验证。 [现有试点方案](../reviews/2026-12-01-verifiable-delivery-design-review.md) · [项目角色契约](../methodology/结构化项目角色契约.md)

查到的官方指南普遍主张减少冗余、采用按需加载，并让模型在范围内选方法。模型适配同时包括增加短而具体的终态、权限和校验提示。Matt Pocock 公布的 **63%** 指 Claude 选路时的 **Skill 描述 token**。Anthropic 的内部测试则有一个相反方向的量化例子。补充结束条件后，Fable 5.2 在指定重放中提前结束的会话约减半，输出 token 约增 30%。两项统计各有自己的分母和适用范围。 [Matt 的 v1 公告](https://www.aihero.dev/skills/skills-changelog-v1-announcement#disable-model-invocation-a-63-token-reduction) · [Anthropic Fable 5.2 指南](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2#finish-the-whole-task)

## 调研范围

| 字段 | 取证记录 |
|---|---|
| `generated_at` | 2026-12-01，Asia/Shanghai。Codex 会话内调研，以 spec-first 为适用项目。 |
| `repo_url` | [mattpocock/skills](https://github.com/mattpocock/skills)，由 [AI Hero 入口](https://www.aihero.dev/skills) 交叉核实。 |
| `retrieval_mode` | 公开 GitHub 固定提交源码归档、作者发布与案例、厂商官方文档、外部评测、spec-first 当前工作树。上游材料仅静态检查。 |
| commit: 9d775f407fb793553675fbe2c12749c89263825d | GitHub `main` 于检索时返回的提交，提交时间为 2026-11-30 09:30:05 UTC。 [固定快照](https://github.com/mattpocock/skills/tree/9d775f407fb793553675fbe2c12749c89263825d) · [提交详情](https://github.com/mattpocock/skills/commit/9d775f407fb793553675fbe2c12749c89263825d) |
| 上游检索快照 | 本轮首次读取 GitHub API 返回 335,996 个星标，许可证为 MIT。固定源码的 `LICENSE` 另行佐证许可证。 [仓库 API](https://api.github.com/repos/mattpocock/skills) · [许可证](https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/LICENSE#L1-L13) |
| 本地基线 | `264a49f363aa2924fb36660d0ed34d473053ef5e` 加 12 月 1 日工作树中的未提交资料与实现。下文标为“当前工作树”的数值按当轮磁盘实测。 |
| 官方案例口径 | 以下型号取各厂商公开页面当日可证的产品和 API 系列。账户、地区、第三方别名、宿主版本可影响实际可用性。各次模型对照应以可识别的真实模型与宿主版本为准。 |

## Matt 从领域决策走到可验证交付

Matt 把**决定做什么**、**怎样知道做对了**留在用户和项目有据可查的位置。`ask-matt` 按用户要完成的事提供导航。`setup-matt-pocock-skills` 将 issue tracker、分诊标签和领域文档位置写入项目约定。小任务可以在同一会话完成。需要更换会话或多人协作时，把谈过的规则交给规格和票据，下一位 Agent 可以查看同一份预期并重新验证。 [导航 `ask-matt/SKILL.md:7-30`][ask-matt] · [项目配置 `setup-matt-pocock-skills/SKILL.md`][setup]

| 决策 | 上游实际做法 | 对 spec-first 的含义 |
|---|---|---|
| 哪些问题值得问人 | `grill-with-docs` 调用 `grilling` 与 `domain-modeling`。源码、文档、工具能够确定的事实由 Agent 先查。会改变设计或产品行为的决定交给用户，同一轮可问前提已确定的一组问题。用真实场景、边界和旧代码检验术语，并及时更新词汇表。难反转、原因不明显、确有取舍的决定才值得写 ADR。 | 先看问题是否真的改变验收。对照本仓 PRD 的一问一答时，提问分组属于独立实验变量。试减读时保持提问策略一致。 [入口 `grill-with-docs/SKILL.md:1-7`][grill] · [访谈 `grilling/SKILL.md:6-30`][grilling] · [领域建模 `domain-modeling/SKILL.md:40-74`][domain] |
| 下一会话需要知道什么 | `to-spec` 从现成讨论综合规格，仍核对公开测试入口和约定。`to-tickets` 保留可演示的纵向切片、可独立验证的行为及真实阻塞依赖。机械宽迁移可以先兼容旧用法、分批迁移，尽量让每批保持 CI 通过。确实无法分批验收时，将该项承诺交给最终集成检查。 | 让 `spec-plan`、`spec-write-tasks` 和 `spec-work` 复用同一条业务验例。以另一会话能否根据现有产物执行它衡量交接，按项目已有计划与任务包表达。 [规格入口 `to-spec/SKILL.md:7-19`][spec-entry] · [规格模板 `to-spec/SKILL.md:43-67`][spec] · [任务 `to-tickets/SKILL.md:25-67`][tickets] |
| 什么反馈足以推进 | `tdd` 选择已约定的公开接口，独立推导期望，逐个切片经历红和绿。当前正文把重构放在后续审查。`diagnosing-bugs` 先建设能在用户所见症状上失败的可靠反馈，无法建立时如实交代停点，修复后再走原入口。 | 保留反馈与真实验收入口，给模型自由选择测试层级和实现手法。遇到共享风险，写一个能让旧行为失败的反例。 [TDD `tdd/SKILL.md:12-38`][tdd] · [诊断 `diagnosing-bugs/SKILL.md:18-66`][bugs] · [诊断验证 `diagnosing-bugs/SKILL.md:124-135`][bugs-finish] |
| 谁能声称交付 | `code-review` 分开判断规格符合性和项目工程规范。工具已经覆盖的机械约定可由工具给出事实，缺少规格时相应视角记为跳过。`retro` 核对已有检查是否真在运行，再决定该用检查、项目约定还是导航改善下一次任务。 | 保持审查活动、发现处置和最终交付状态各自有证据。复盘先定位现有检查在哪一层接不上，再处理同类问题。 [审查 `code-review/SKILL.md:6-41`][review-top] · [审查 `code-review/SKILL.md:58-89`][review] · [复盘 `retro/SKILL.md:11-25`][retro] |

`improve-codebase-architecture` 先看近来常改或用户圈定的区域，借 `codebase-design` 判断去掉一层后复杂性是消失还是转移给调用方，再让用户选候选深入。`implement-spec` 需要规格和任务依赖，利用 worktree 并行实现再集成。上游 `implement` 默认提交，整规格流程也可写 tracker、创建分支或 PR。spec-first 应沿用自己的任务授权、目标仓库、外部写入和最终复验边界。 [架构范围 `improve-codebase-architecture/SKILL.md:9-35`][improve] · [删除测试 `codebase-design/SKILL.md:60-65`][deletion-test] · [候选选择 `improve-codebase-architecture/SKILL.md:60-67`][improve-choice] · [单票实现 `implement/SKILL.md:7-17`][implement] · [整规格实现 `implement-spec/SKILL.md:13-42`][implement-spec]

### 7 行入口实际需要哪些内容

| 路径 | 当前固定源码 | 何时进入 |
|---|---:|---|
| `grill-with-docs` | 7 行，247 字节 | 用户启动的入口，正文显式调用两项方法。 |
| `grilling` | 30 行，2,077 字节 | 处理已知事实、未知事实和需人决定的问题。 |
| `domain-modeling` | 74 行，3,346 字节 | 辨清术语、核对案例、保存决策。 |
| 三份正文静态合计 | **111 行，5,670 字节** | 包含 frontmatter 和空行。两个条件模板另有 111 行。实际命中、注入和 token 由宿主决定。 |

作者在 `writing-for-agents` 区分两种发现成本。模型每次要从大量可自动触发的描述里选路，用户也得记住入口名称。根导航只保留目的和选路条件，通用动作按需展开。可复用且所有路径都需要的规则留在入口内。把一个阶段拆到新的真实会话或独立审查之前，先尝试改善它的完成标准。内联调用可加载内容，却通常共享现有上下文。`diagnosing-bugs` 的入口仍有 138 行，说明简短的包装与详细的脆弱操作规则可以同时存在。 [编写指南 `writing-for-agents/SKILL.md:10-81`][writing] · [发现和调用 `writing-for-agents/SKILL-MECHANICS.md:7-22`][mechanics] · [宿主投射 `.agents/invocation.md:3-26`][invocation]

### 版本变动说明了何时该把指令加回来

- **模型太早替用户决定。** v1.1 记录了自行完成访谈、忽略问题及提前实施的现象，于是明确事实与决策的分界和确认时点。原 `to-prd` 改名 `to-spec`，将 `to-plan` 与 `to-issues` 整合为 `to-tickets`，对应规格和工作票的实际职责。 [v1.1 发布](https://www.aihero.dev/skills/skills-changelog-v1-1-wayfinder-to-spec-to-tickets-grilling-improvements)
- **模块拆开后实际漏加载。** v1.3 用显式 `Skill` 工具调用替换正文中的 `/grilling` 式短语，并将用途模糊的 `CONTEXT.md` 改成 `GLOSSARY.md`。当前 Codex 调用策略通过 `agents/openai.yaml` 表达。任何跨宿主应用都需要确认相关机制真的能触发。`code-review` 会给独立工程审查者传项目标准的文件列表和完整的 Fowler 代码坏味道基线。衡量成本时要计入这些输入。 [v1.3 发布](https://www.aihero.dev/skills/skills-changelog-v13-implement-spec-pr-retro-and-glossary-md) · [调用投射][invocation] · [审查源码][review]
- **恢复足以支持判断的一手资料。** v1.3.2 在 `ask-matt` 建议跳过某个 Skill 前要求按需读其原文，诊断增加对强制变异确实落盘的检查，并要求首次写外部 tracker 前核对目标仓库。与 11 月 27 日归档的 `6f7f7831` 相比，当前快照还调整了 ADR 更新策略、任务票父项显示和 Wayfinder 的 GitHub 查询。Wayfinder 改用 map 的真实子问题集合、分页和筛选，以修正原来最多取 30 条且可能纳入无关票据的路径。精简文字需要和正确的数据入口一起审查。 [变更记录 `CHANGELOG.md:3-25`][upstream-changelog] · [GitHub 查询 `issue-tracker-github.md:43-50`][wayfinder] · [两次固定快照差异](https://github.com/mattpocock/skills/compare/6f7f7831a625f040a8e06a0e7954826b87ce775a...9d775f407fb793553675fbe2c12749c89263825d)

作者公开展示的一次功能开发还用了约 560 行项目词汇和约 47 条用户故事。项目资料随着业务复杂度增长，Skill 仍可通过明确的读取条件保持入口简短。这是作者复盘的个案，适合解释机制，团队净收益需要对照。 [AI Hero 公开工程案例](https://www.aihero.dev/watch-me-ship-a-21-000-line-feature-with-mattpocock-skills~ez95n)

## 厂商指南各自在缩减哪一层

| 官方资料 | 建议及适用层 | 对研发 Skill 的取舍 |
|---|---|---|
| **OpenAI**。11 月 17 日发布 GPT-6.2 Astra 和 Sol，公告列明 Codex 可用范围，API ID 为 `gpt-6.2-astra`、`gpt-6.2-sol`。 | 9 月 11 日的 GPT-6 Astra Skill 指南建议多工作流的根文件用最小路由，metadata 简短而精确，文档、样例与脚本按条件读取。机械流程写得过细可能限制 Astra。6.2 Astra 默认表达更简练，迁移时复查通用 `be concise` 等历史指令，并明确需要完成的结果、授权范围和验证。 | 先核对核心入口的描述能否区分相近意图，再移除强模型已稳定完成的通用步骤。保留会改变选路的排除条件、完成动作和本地证据。 [6.2 发布与可用范围](https://openai.com/index/introducing-gpt-6-2-astra-sol/#pricing-and-availability) · [Astra Skill 指南](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) · [最新模型适配](https://developers.openai.com/api/docs/guides/latest-model) |
| **Anthropic**。11 月 9 日发布 Fable 5.2，官方当前还列 Opus、Sonnet、Haiku 5.5。 | Fable 5.2 指南要求重新检查老模型留下的默认委派、文本预算和堆叠警告，按实际任务校准 effort。其内部重放中，补充持续性指令减少提前结束、增加输出。另一组 `high` 测试中，更具体的子代理工具描述使调用数量约减半。Skill 编写指南建议以代表性任务验证模型会不会发现、读取和使用具体指导，并按操作脆弱程度选择约束强度。 | 可删重复警告和约束思考过程的旧流程。对确实出现的提前结束、过度派工等行为，优先在对应出口或工具说明处加精确条件。分别验证低档与强推理档。 [模型发布](https://www.anthropic.com/news/models) · [当前模型](https://platform.claude.com/docs/en/models/overview#latest-models) · [Fable 5.2 指南](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2) · [Skill 编写指南](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) |
| **Google**。Gemini API 发布记录列出 Gemini 4 Argon、Carbon、Hydrogen、Neon，后者 11 月 18 日正式可用。 | Gemini 4 Carbon 指南要求给长任务可衡量目标、边缘情形、里程碑及可重跑的反馈工具。Neon 迁移主张使用原生 function calling、结构化输出和会话状态，按实测选 `thinking_level`。Antigravity 将常驻规则、动态规则、按需 Skill 和当轮提示分层。复杂路径可以使用决策树和代表性样例。 | 将项目规则、当前数据、工具协议、任务验收分别交给对应位置。宿主能提供原生能力时复用。需要特定顺序或判据时给短例子和明确的触发条件。 [Gemini API 更新](https://aistudio.google.com/docs/changelog#11-18-2026) · [Carbon 开发指南](https://aistudio.google.com/learn/gemini-4-carbon-developer-guide) · [Neon 迁移](https://aistudio.google.com/docs/whats-new-gemini-4-neon#migrate-from-gemini-3) · [Antigravity Skill](https://antigravity.google/docs/skills/#best-practices) · [提示分层](https://antigravity.google/docs/learn/prompting/#layer-your-instructions) |
| **DeepSeek**。当前 API 列 `deepseek-v4-pro` 和 `deepseek-flash`，后者提供 DeepSeek-V4.1-Flash-1017。 | 10 月 17 日官方更新称运行时间和**输出**长度缩短。思考模式 API 给出实际 effort 映射，并要求工具请求后按接口回传相关状态。DeepSeek Harness 仍标为开发者预览。 | 将实际状态和模型别名解析留给宿主适配，记录真实版本。发布说明对输出长度的表述不能用于估算 Skill 输入成本。 [官方 API](https://api-docs.deepseek.com/) · [更新日志](https://api-docs.deepseek.com/zh-cn/updates#deepseek-v41-flash-1017-更新) · [思考模式与工具 API](https://api-docs.deepseek.com/zh-cn/guides/thinking_mode#tool-calls) |
| **xAI**。公开 API 和 Grok Build 提供 Grok 4.7。 | API 指南要求直接给任务、约束和输出格式，固定 effort 做对照，将稳定的例子放入可缓存前缀。官方修缺陷示例中，`low` 同一轮写实现与测试，没观察到先失败。`medium` 在该示例走完先失败再修复的步骤，宿主结束后另外重跑测试。 | 把测试时序和工具回执纳入观察。同一 Skill 的最短运行路径可能跳过关键反馈，适用的推理档需要按宿主与任务测量。 [Grok 4.7](https://docs.x.ai/developers/models/grok-4.7) · [API 指南](https://docs.x.ai/developers/model-capabilities/text/best-practices#design-the-eval) · [官方修复示例](https://docs.x.ai/cookbook/examples/bug-report-to-fix#how-it-works) |
| **GitHub Copilot 与 Agent Skills 规范**，属于宿主及开放格式。 | Copilot 用 `description` 判定相关性，命中后加载 `SKILL.md`，项目级常驻约定另有 custom instructions。开放规范建议入口约 500 行、5,000 token 以内，引用优先从入口一跳到达。写作指南同时保留易错点、脆弱流程的强约定、单个好例子及验证循环。 | 将开放规范的体量当维护提醒。按宿主确认 metadata 截断、全文是否投送及引用是否可达。对新 Skill 比较有无，对既有 Skill 比较原版与候选。 [Copilot 加载](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills#how-copilot-uses-agent-skills) · [开放规范](https://agentskills.io/specification#progressive-disclosure) · [写作指南](https://agentskills.io/skill-creation/best-practices) · [评测指南](https://agentskills.io/skill-creation/evaluating-skills) |

API 请求参数、宿主可见的 Skill 目录、实际加载的入口与引用、模型响应长度各自变化。可缓存的常驻前缀还要区分缓存读写与未缓存输入。比较厂商时以共同涉及的层为限。比如同叫 `high` 的推理设置可能有不同的 token、时延和工具行为，不能当成额外控制变量已经固定。 [Fable effort](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2#calibrate-effort) · [Gemini 4 Neon 迁移](https://aistudio.google.com/docs/whats-new-gemini-4-neon#migrate-from-gemini-3) · [DeepSeek effort 映射](https://api-docs.deepseek.com/zh-cn/guides/thinking_mode)

**宿主会改变同一份 Skill 的实际读入。** Codex 初始列表包含名称、描述和路径，官方默认列表预算为上下文窗口的 2%，窗口未知时为 8,000 字符。目录大时先缩描述，仍有可能省略条目。Claude Code 的默认描述预算为上下文窗口的 1%，超量时可省去低频描述。其自动压缩后按最近使用顺序重挂已调用 Skill，单份最多重挂前 5,000 token，合计上限 25,000 token。应分别测“选得到”“读得全”和“恢复后仍拿得到承重规则”。 [Codex Skill 加载](https://learn.chatgpt.com/docs/build-skills.md) · [Claude Code 描述预算](https://code.claude.com/docs/en/skills#skill-descriptions-are-cut-short) · [Claude Code 内容生命周期](https://code.claude.com/docs/en/skills#skill-content-lifecycle)

同名 Skill 字段也要核对实际宿主。GitHub Copilot 文档说明 `allowed-tools` 可预批准所列工具，Grok Build Terminal UI 明确该字段不改变工具权限。spec-first 的权限判断应使用具体宿主和任务的授权证据。一个配置文件投射成功，只证明该文件落到了预期位置。 [Copilot 工具授权](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills#enabling-a-skill-to-run-a-script) · [Grok Build 的 Skill 字段](https://docs.x.ai/build/features/skills-plugins-marketplaces#skills)

## 模型能力增强后，什么指导仍值一个位置

**执行主干更能交给模型，反馈质量会直接影响它能走多远。** METR 11 月 20 日的发布覆盖到 Opus 5.5 和 GPT-6 Astra。其有明确反馈的编码、优化题中，前沿模型常达到或超过熟练人类。在反馈慢、低信号或要求判断泛化的题目里，部分任务仍逊于专家。长任务趋势反映特定任务集、脚手架及预算下的能力。项目可以扩大对可逆执行手法的委托，同时保留授权者、业务原始规则和观察结果的确定责任。 [METR 2026 年第四季度评估](https://metr.org/blog/2026-11-20-q4-2026-capability-update/#overview)

**项目特有知识仍能改变结果，通用背景可能增加成本。** SkillsBench v4 在 87 个任务、18 个模型与宿主组合中报告，配对的人工整理 Skill 将平均通过率从 33.9% 提升至 50.5%。按材料篇幅分组，`standard` 的通过率增益为 21.5 个百分点，`compact` 为 19.0，`comprehensive` 为 0.7。论文指出仍需长度匹配等控制。另一项研究在其编码任务中发现，提供仓库上下文文件总体未提升成功率，推理成本平均增加超过 20%。两项研究分别测按任务加载的 Skill 与常驻仓库规则。更适合 spec-first 的检验问题是当前模型在这条任务路径里还缺什么。 [SkillsBench v4](https://arxiv.org/abs/2602.12670v4) · [篇幅分组与限制](https://arxiv.org/html/2602.12670v4#S6) · [Evaluating AGENTS.md v3](https://arxiv.org/abs/2602.11988v3)

| 既有指导 | 建议的位置 | 怎样判断价值 |
|---|---|---|
| 触发、近邻意图、用户调用限制 | `description` 和宿主的调用策略 | 用自然任务测真触发与误触发，再测显式调用。标题缩短后，`spec-prd`、`spec-plan`、`spec-debug` 等近邻仍需可区分。 |
| 产物、交付终点、授权、无法继续时的出口 | `SKILL.md` 正文或对应操作的唯一负责位置。开始前先读影响首个动作的边界。 | 去掉这一句后，模型是否会早停、跳过原始验例、把计划当实施授权，或者把报告写成已完成。高代价事项保留最短可执行表达并核对宿主强制程度。 |
| 领域术语、历史决定、版本和真实数据 | 项目现有 PRD、ADR、术语和源码，Skill 告诉模型何时取哪一份 | 深度改写说明时，接手者仍能从原始规则推到正确结果，并将未决产品取舍交还负责人。 |
| 低频分支、历史兼容、脆弱操作、例子 | 有明确触发时点的就近引用。危险动作前把关键条件读到位。 | 用正例验证该读时真读取，用负例验证普通路径避开。引用链接经过生成投射、实际打开、截断和跨会话都能核对。 |
| 通用工程步骤、强制通报、重复复述 | 删除候选；留下一个能改变结果的判断、默认或反例 | 先做同条件删除试验。结果一致且实际读量或返工下降时再采纳。只在个别宿主或任务有益的指导可按需装入。 |
| 可机械判定的状态、范围与证据格式 | 复用项目已有脚本、测试、权限和宿主工具 | 让能通过的样例通过，让合法性或结果被破坏的样例失败。将业务含义和剩余风险交给人和模型结合证据判断。 |

## spec-first 的源码对照与优先级

当前工作树通过现有入口预算检查，共 **35 个 Skill、2 条登记路线、0 项违规**。静态规模如下。引用库含多个条件分支和专用材料。路线合计只覆盖登记的必读文件，实际送给模型的材料、工具返回和子代理开销另测。 [入口预算实现 `lint-workflow-entry-budget.js:36-44` 与 `:62-88`](../../scripts/lint-workflow-entry-budget.js) · [两条路线路径清单](../../src/cli/contracts/workflow-entry-budget.json)

| 当前工作树 | `SKILL.md` | 引用库 | 登记路线的必读集合 |
|---|---:|---:|---:|
| `spec-prd` | 349 行，69,655 字节 | 9 份，1,905 行 | 未登记 |
| `spec-plan` | 127 行，20,633 字节 | 37 份，5,444 行 | 未登记 |
| `spec-code-review` | 76 行，9,209 字节 | 36 份，3,372 行 | 本地报告 860 行，103,638 字节 |
| `spec-debug` | 372 行，38,554 字节 | 6 份，652 行 | 本地诊断和修复 551 行，58,192 字节 |

### 优先改善 PRD 交接的判断质量

**继续现有真实需求试点。** 让 `spec-doc-review` 接手者用原始规则独立推导一个期望，交给 `spec-plan` 复核来源及未决项。用公开菜谱回放校准判据。2 人份 80 克按人数等比显示，3 人份应为 120 克；鸡蛋显示下锅量还是备料量仍由负责人决定。本轮复跑三组现有本地预览。原稿与把两处 120 改成 100 的草稿均为 `checkpoint-closeout`、退出 0；移除规划状态声明的草稿为 `blocked`、退出 1。草稿结构检查的结果和语义审查分别有自己的职责。 [三组可运行回放](../validation/2026-12-01-prd-semantic-replay.cjs) · [评审输入试点](../reviews/2026-12-01-verifiable-delivery-design-review.md#自然入口能发现什么) · [PRD 入口 `spec-prd/SKILL.md:19-25`](../../skills/spec-prd/SKILL.md)

**依照错误发生的位置决定如何改。** 如果模型把待决项当已确定，可试一句针对性的指导。“先从原始约定与源码核清可推导事实。只有改变预期行为、且材料无法决定的问题才交给有权者。拿不到决定时，按现有 checkpoint 合同交付草稿和待决项。”在另一道保留题核对三个分支，即资料充分、预期算错、业务规则待决。保留 `finalize` 及 Plan 的消费校验。规则、样例、宿主写入能力由现有体系各自承担。 [PRD 交接计划](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#u4-对照-prd-澄清的两类成本) · [Plan 源码 `spec-plan/SKILL.md:68-102`](../../skills/spec-plan/SKILL.md)

**成本候选继续使用原基线。** 固定投送曾对单份引用少送 3,248 字节，约 25.6%。完整试装中的一次主读取为原版 6,412、候选 9,662 字节。之后两次自主选读 A/A 分别因截断和分页后超时未获准入，有效成本 A/B 配对为零。恢复稿模板修复已有独立的本地证据。 [固定投送与完整试装](../validation/2026-11-29-core-skill-handoffs/prd-read-path/README.md) · [自主选读回执](../validation/2026-11-30-prd-handoff/README.md)

### 把 `spec-code-review` 的本地报告作为第一个阅读优化候选

当前源码已把本地、任务包、远程 PR、远程分支的范围说明拆开，并把 `validation-and-apply.md` 与 `agent-output.md` 移到条件分支。Changelog 记录本地评审登记必读路径由 1,107 行降到 966 行再到 860 行，累计约 **22.3% 的登记行数**。下一步先在普通本地报告路径采集实际读取，识别重复描述与真正读到的条件文件。一条候选即可。保留普通报告、远端、任务包与 `mode:agent` 的触发和实际授权，保留范围冻结、最终差异核对、原始需求与工程标准两轴、证据不足与未完成项。 [Changelog](../../CHANGELOG.md) · [评审路由 `spec-code-review/SKILL.md:43-54`](../../skills/spec-code-review/SKILL.md) · [范围 `scope.md:67-102`](../../skills/spec-code-review/references/scope.md) · [评审收尾 `finish-review.md:109-167`](../../skills/spec-code-review/references/finish-review.md)

可先用同一个仓库任务设计两例。干净的小改只出报告；已有测试全绿但遗漏显式需求的一例，应能从原始约定指出缺口。再加一项涉及任务包或授权修复的边界题，检验下沉内容能够抵达。比较时同时记录主、子会话的读入和实际发现，防止把常规路径省下的字节转移为回填、追问或返工。若轨迹显示那些文件本来就没有读到，优先修正度量口径，结束该候选。 [现有验证场景](../validation/2026-11-29-core-skill-handoffs/README.md) · [现有评审输出约定](../../skills/spec-code-review/references/review-output-template.md)

### 其余核心 Skill 适合的动作

| 入口 | 先做的事 | 保留的验收 |
|---|---|---|
| `using-spec-first` / `spec-write-skill` | 优先检查真实误触发和近邻描述。重复的作者讲解和宿主机制明细可在符合触发条件时加载。 | 明确失败路由与只读、实施、外部副作用的交付边界。描述能否装入真实技能目录，最终由宿主轨迹核对。 [入口路由](../../skills/using-spec-first/SKILL.md) · [Skill 编写入口](../../skills/spec-write-skill/SKILL.md) |
| `spec-plan` / `spec-write-tasks` | 如果轨迹证实有重复，按既有 `spec-plan` C1 提案，仅比较当轮、完整且可观察的非终态重复读取。拆任务时传递原始验例和实际依赖。 | 保留 Product Contract、写入条件、就绪收据、最终审查与交接。未知驻留、截断或恢复后依然在消费点读来源。 [模型适配 C1](../plans/2026-09-24-001-perf-skill-prompt-model-adaptation-plan.md#c1确定重复读取的最小试点) · [任务入口](../../skills/spec-write-tasks/SKILL.md) |
| `spec-debug` / `spec-work` | 让模型在操作范围内选择工具和验证层级，将通用诊断技巧和特殊测试形态按情境供给。 | 证明重现到用户所见问题、验证的信号确实会失败、修复后从同一入口通过。完成条件继续绑定变更后的证据与未决风险。 [诊断 `spec-debug/SKILL.md:50-81`](../../skills/spec-debug/SKILL.md) · [实施反馈 `feedback-and-tests.md:29-73`](../../skills/spec-work/references/feedback-and-tests.md) |
| `spec-lfg` / `spec-handoff` / `spec-compound` | 在真实阻塞、跨会话接续和知识复用上优化材料。交接用现有工件定位本轮目标、版本、证据和未决项。 | 区分审查已执行与交付已满足。恢复后先核实证据时效，知识以未来接手者真能复用为结果。 [LFG 出口](../../skills/spec-lfg/SKILL.md) · [交接](../../skills/spec-handoff/SKILL.md) · [知识发布](../../skills/spec-compound/SKILL.md) |

**可借鉴** Matt 的动机是让同一段工程方法只维护一份，并在需要时从真实入口到达。**可超越的方向**是让每个宿主实际保有可复核的产物、授权和降级状态。**不建议借鉴**把用户专用标记、固定上下文阈值、自动派工、外部写入或 ADR 退役策略直接移到现有工作流。这些行为分别受承载它们的宿主、项目权限、真实读入和记录留存约定制约。 [上游调用策略][invocation] · [上游 ADR `ADR-FORMAT.md:19-29`][adr] · [spec-first 角色契约](../methodology/结构化项目角色契约.md)

## 用什么决定删、移、留、加

1. **从一个真实任务选一处。** 记录被压缩的原句、负责的行为、原始验收和预期影响。一次改变一个变量，例如只改变普通本地评审的引用入口。保留受影响的条件路线作为反例。已公开的菜谱和漏检样例可校准判据，新业务任务作为保留题。
2. **固定条件后做配对。** A 为当前源码，B 只改该一处。固定模型快照、宿主版本、实际推理档、工具与权限、输入、上下文初始状态和预算。先用 A/A 确认实际投送、运行和噪声可比较，再随机或交替跑 A/B。先校准判据，使正确结果、漏验、误挡合法结果、无权写入、假完成都有能区分的观测。遇到截断、超时、丢失证据按原状态计数。不同宿主或模型单列结果，不用混合均分掩盖边界回归。 [既有对照协议](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#verification-contract) · [源码评测清单](../contracts/workflows/fresh-source-eval-checklist.md)
3. **依次看四层证据。** 结构看入口、受影响引用能否打开、生成投射、既有合同。行为看触发、实际读入、产物是否被下游接收、可信的完成与失败。运行成本记录父子会话实际读取、缓存及未缓存输入、输出和推理、工具次数、时延、失败重试和同口径费用。现场结果记录首次可信交付用时、人工介入原因、返工或退回。fresh-source 试读覆盖“给定材料是否能用”，自然入口还需观察发现、选择和投送。 [项目证据分层](../methodology/结构化项目角色契约.md) · [本地静态入口检查](../../scripts/lint-workflow-entry-budget.js)
4. **按观测结果处置。** 候选在已测范围无关键退步、成本收益稳定时，只推进对应的候选。只有条件路线受益，则明确加载触发。若需区分原文下沉与直接删除，可分别设置候选，结合读取轨迹核对指针是否加载、原句是否有用。关键漏验、越权、误报就绪或误挡合法工作时，恢复该处并留相应反例。两组都失败，查判据、资料或消费点。两组结果难分，保留当前版本。使用拟推广的实际宿主复核自然入口后，再按现有计划决定默认采用范围。 [既有采纳条件](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#definition-of-done)

近期的第一件交付是现有核心流程方案里那条**由下一位评审者独立推导的真实业务验例**。同时可以为后续阅读实验选好一个普通本地评审任务，待实际读取表明哪里有重复后再提出候选。中期优先按复发的错路由、漏载或假完成改一处上游入口或下游消费点。长期按模型、宿主和项目规则的变动重验这些位置，复用已有评测、预算和发布纪律，避免将每个厂商偏好扩散成仓库常驻规则。 [核心交接方案](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md) · [模型适配方案](../plans/2026-09-24-001-perf-skill-prompt-model-adaptation-plan.md)

## 关键源码证据与信息缺口

- 代码规模按固定快照的公开源码归档统计，有 194 个非目录条目，含 193 个普通文件与一个符号链接。插件发布清单为 1.3.2，列出 27 个正式 Skill，其中工程 20 个、通用协作 7 个。另有 8 个开发中 Skill 和 4 个独立工具 Skill。正式包目录下有 79 个文件，代表性入口行数覆盖 7 至 138 行。 [正式清单][manifest] · [源码目录](https://github.com/mattpocock/skills/tree/9d775f407fb793553675fbe2c12749c89263825d/skills)
- PR 和 `main` 的公开检查工作流只运行 frontmatter 校验，解析 YAML 后检查 `name`、`description`。另外三项工作流负责发布和 issue 分诊。就模型评测而言，所查公开 CI 无此机制，源码归档也没有独立评测目录。所查调用规则和 Skill 未见统一的跨宿主逐任务完成收据。作者案例说明了工作方式，任务净收益还需同条件取证。 [CI `.github/workflows/check.yml:3-28`](https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/.github/workflows/check.yml#L3-L28) · [校验 `scripts/check-frontmatter.mjs:19-37`](https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/scripts/check-frontmatter.mjs#L19-L37) · [调用规则][invocation]
- **证据状态。** A 对应固定源码、本地检查与回放直接观察到的事实，记 `verified`。B 对应官方文档对其所述接口与产品行为的说明，记文档级 `verified`。C 对应作者案例、厂商内部测试和外部基准，其原文和具体口径可核，迁移到本仓的解释记 `inferred`。D 对应本仓候选在不同模型、宿主、费用和真实现场的效果假设，记 `unverified`。报告整体为 `mixed`。本轮实际运行入口预算和三组 PRD 预览，调研成果落在文档，候选正文、宿主实装及新模型 A/B 留待相应试点。 [研究目录](README.md) · [已有 PRD 回执](../validation/2026-11-30-prd-handoff/README.md)

[ask-matt]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/ask-matt/SKILL.md#L7-L30
[setup]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/setup-matt-pocock-skills/SKILL.md
[grill]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/grill-with-docs/SKILL.md#L1-L7
[grilling]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/productivity/grilling/SKILL.md#L6-L30
[domain]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/domain-modeling/SKILL.md#L40-L74
[spec-entry]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/to-spec/SKILL.md#L7-L19
[spec]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/to-spec/SKILL.md#L43-L67
[tickets]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/to-tickets/SKILL.md#L25-L67
[tdd]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/tdd/SKILL.md#L12-L38
[bugs]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/diagnosing-bugs/SKILL.md#L18-L66
[bugs-finish]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/diagnosing-bugs/SKILL.md#L124-L135
[review-top]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/code-review/SKILL.md#L6-L41
[review]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/code-review/SKILL.md#L58-L89
[retro]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/retro/SKILL.md#L11-L25
[improve]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/improve-codebase-architecture/SKILL.md#L9-L35
[deletion-test]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/codebase-design/SKILL.md#L60-L65
[improve-choice]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/improve-codebase-architecture/SKILL.md#L60-L67
[implement]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/implement/SKILL.md#L7-L17
[implement-spec]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/implement-spec/SKILL.md#L13-L42
[writing]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/productivity/writing-for-agents/SKILL.md#L10-L81
[mechanics]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/productivity/writing-for-agents/SKILL-MECHANICS.md#L7-L22
[invocation]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/.agents/invocation.md#L3-L26
[upstream-changelog]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/CHANGELOG.md#L3-L25
[wayfinder]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/setup-matt-pocock-skills/issue-tracker-github.md#L43-L50
[adr]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/skills/engineering/domain-modeling/ADR-FORMAT.md#L19-L29
[manifest]: https://github.com/mattpocock/skills/blob/9d775f407fb793553675fbe2c12749c89263825d/.claude-plugin/plugin.json
