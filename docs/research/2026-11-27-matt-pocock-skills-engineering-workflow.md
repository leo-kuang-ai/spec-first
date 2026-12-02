# Matt Pocock Skills 研发流程与架构

记录日期为 2026-11-27。分析基于 `mattpocock/skills` 提交 `6f7f7831a625f040a8e06a0e7954826b87ce775a`。[上游快照][snapshot]

这套技能把研发过程分成由用户选择的阶段，并让 Agent 在各阶段调用可复用的专业方法。规格和任务票保存行为约定与验收条件，测试与审查提供检查结果。它最适合业务规则较多、需要多人接手或跨会话推进的研发任务。[流程导航][router]

## 技能清单

正式插件发布 27 个技能，包含工程研发 20 个、通用协作 7 个。按仓库定义，用户显式调用的技能只能由用户触发。模型可调用的技能也可以由用户主动发起。[发布清单][manifest] · [调用规则][invocation]

| 模块 | 调用方式 | 技能与职责 |
|---|---|---|
| 工程研发 | 用户显式调用，11 个 | `setup-matt-pocock-skills` 配置项目，`ask-matt` 提供流程导航，`grill-with-docs` 澄清需求并记录领域决策，`wayfinder` 组织大型项目的待决策问题，`triage` 分诊外部反馈，`improve-codebase-architecture` 寻找架构改进点，`to-spec` 写规格，`to-tickets` 拆任务，`implement` 实现一个工作项，`implement-spec` 编排整份规格的实现，`retro` 复盘会话。 |
| 工程研发 | 用户或模型均可调用，9 个 | `prototype` 用原型验证设计疑问，`research` 调研原始资料，`domain-modeling` 建立领域语言，`codebase-design` 提供模块与接口设计方法，`diagnosing-bugs` 诊断疑难缺陷，`tdd` 做行为测试，`code-review` 审查代码，`pr` 组织 PR 正文，`wizard` 为人工操作生成交互脚本。 |
| 通用协作 | 用户显式调用，5 个 | `grill-me` 做通用决策访谈，`handoff` 生成交接材料，`teach` 做持续教学，`to-questionnaire` 为掌握信息的人生成问卷，`wait-what` 带上缺失的上下文重新解释。 |
| 通用协作 | 用户或模型均可调用，2 个 | `grilling` 提供可复用的访谈方法，`writing-for-agents` 指导编写供 Agent 阅读的文档。 |

仓库另有 8 个公开测试技能，包括 `software-factory`、`chief-of-staff` 和 `claude-handoff`，以及 4 个低频工具技能。这 12 个技能采用独立目录，处于正式插件发布范围之外。[测试技能目录][beta] · [低频工具目录][misc]

## 系统架构与调用逻辑

1. **项目配置。** 首次在目标仓库运行 `setup-matt-pocock-skills`，配置任务跟踪器、分诊标签和领域文档布局。在 `AGENTS.md` 或 `CLAUDE.md` 中留下指向 `docs/agents/` 的入口。任务可以使用团队已有的跟踪器，也可以写入本地 Markdown。[配置流程][setup]
2. **阶段导航。** `ask-matt` 给用户指出适用的流程入口。Claude Code 用 `SKILL.md` 中的 `disable-model-invocation: true` 标记仅由用户触发的技能，Codex 用 `agents/openai.yaml` 中的 `policy.allow_implicit_invocation: false` 表达同一规则。阶段切换由用户触发。[流程导航][router] · [调用规则][invocation]
3. **阶段内组合。** `grill-with-docs` 显式调用 `grilling` 与 `domain-modeling`，分别负责访谈和领域建模。`implement` 在约定的测试接口上调用 `tdd`，实现后调用 `code-review`。复用关系写在各技能的步骤里。[需求澄清][grill] · [单项实现][implement]
4. **产物与调度。** `GLOSSARY.md` 和 ADR 保存可复用的术语及关键决策，规格保存本次工作的行为约定，任务票保存验收条件和阻塞依赖。`implement-spec` 读取任务依赖图，在独立 worktree 中执行已解除阻塞的任务，逐步合入同一集成分支，然后做整体审查。[规格][spec] · [任务票][tickets] · [集成实现][implement-spec]

## 研发主线

图中的箭头表示工作与产物的流转。实现阶段再按需调用行为测试和审查，也可以单独使用这两项能力。[主流程][router]

```mermaid
flowchart TD
    Idea[业务想法] --> Grill[grill-with-docs 澄清规则]
    Grill --> Size{是否跨会话}
    Size -->|单会话| Implement[implement 实现工作项]
    Size -->|跨会话| Spec[to-spec 固化规格]
    Spec --> Tickets[to-tickets 拆出可验收任务]
    Tickets -->|逐票| Implement
    Tickets -->|按依赖图调度| Whole[implement-spec 集成实现]
    Implement --> Review[tdd 行为验证与 code-review 审查]
    Whole --> Review
    Review --> Delivery[pr 整理交付证据，按需 retro]
```

| 场景 | 组织方式 |
|---|---|
| 清晰的小改动 | 确定行为、验收条件和测试接口后，在当前会话使用 `implement`。已经有一个明确行为要测试时，也可以单独用 `tdd`。 |
| 跨会话功能 | 在同一会话完成澄清、写规格、拆票，尽量保留需求讨论上下文。进入实现后，可按票开启新会话，提供规格、验收条件、依赖和必要的代码引用。 |
| 需要实际运行才能确定的设计 | 用 `handoff` 把具体问题带到原型会话，用 `prototype` 验证，再把结论带回需求主线。 |
| 外部反馈与疑难缺陷 | 原始反馈走 `triage`。难复现缺陷或性能回归走 `diagnosing-bugs`，先建立能暴露失败的反馈循环，再验证根因并补回归检查。 |
| 大型探索与架构改进 | 方向模糊时用 `wayfinder` 逐项解决影响路线的决策，再进入 `to-spec`。现有代码结构改进可从 `improve-codebase-architecture` 开始。 |

用一个为本研究设计的例子说明。假设应用约定「只有删除者可在删除后 30 秒内撤销」。在第 10 秒分别用本人、他人身份操作，可以验证权限。让同一删除者在两个独立样本的第 10 秒和第 31 秒操作，可以验证时限。每次都检查用户能否重新查到对象。接手者由此可以写出能发现“过期仍可恢复”的断言。上游也给出了拆票例外。跨全库的机械迁移若无法逐片独立通过，就先兼容旧用法、分批迁移，再在集成点验证。[垂直切片与依赖规则][tickets] · [双轴审查][review]

## 核心优势与业界依据

| 优势 | 仓库机制与对照依据 |
|---|---|
| **让业务决策在新会话里可追溯** | 统一术语写进词汇表，难以反转的决策写入 ADR。接手者能查到业务对象的含义与决策缘由。这与领域驱动设计的通用语言、轻量 ADR 实践一致。[Fowler 通用语言][ddd] · [Thoughtworks 轻量 ADR][adr] |
| **把长需求拆成能独立检查的小批工作** | 任务票按可演示或验证的行为拆分，再显式标出依赖。团队可以逐票接手、按完成情况释放后续任务。小批交付和自包含变更的工程依据见 [DORA 小批量交付][dora-batches] · [Google 小变更指南][small-cls]。 |
| **让新会话从可读的项目状态接手** | 规格、票据和代码历史替代对上一个会话完整对话的依赖。整规格实现依靠任务图和独立 worktree 控制协调范围。Anthropic 的长任务实验也使用结构化进度和 Git 历史辅助接续。[实现编排][implement-spec] · [Anthropic 长任务实践][long-running] |
| **把规格符合性与工程规范分别核对** | `tdd` 在预先约定的公开接口上先做行为失败测试，再做最小实现使之通过。当前技能正文把重构放到后续审查阶段。`code-review` 分别检查原始规格与项目规范，使“行为是否正确”和“实现能否维护”各有证据。[测试循环][tdd] · [双轴审查][review] · [Google 代码审查指南][google-review] |
| **按任务规模选流程，把复盘发现用到下次** | 小改动可以只用单项实现或行为测试，大工作再引入规格和依赖图。复盘优先把可机械判定的问题交给自动检查，把需要判断的问题写进工程规范。[流程分支][router] · [复盘规则][retro] · [DORA 2025 报告][dora-report] |

本记录的证据范围是上游源码、发布清单和公开工程资料。运行效果、返工率及交付时间收益需要以团队在真实任务中的对照结果衡量。

## 在 spec-first 中如何取用

11 月快照有一个值得保留的细节。`grilling` 把决策按依赖排列，每轮询问前提已经确定的一组问题。项目里的 `spec-prd` 保留了 6 月 27 日快照和「一次问一个」的本地约定。两个版本共同解决的是让模型先查可得事实，只让负责人决定会改变预期行为的问题。比较本地历史材料的加载成本时，应固定提问节奏，才能分辨成本究竟来自哪里。[11 月原文][grilling] · [本地适配](../../skills/spec-prd/references/grill-with-docs-integration.md)

`code-review` 把原始规格与工程规范交给不同的审查视角，任一侧的结果都可能改变交付结论。`retro` 会先检查仓库已有的验证命令是否真的在运行，再建议补检查或工程规范。spec-first 据此把「审查完成但显式需求仍有缺口」选为第一个回放场景，把「下一次真实任务改了哪项检查」作为检验复用价值的问题。完整流程、试点及其验收条件见[本地方案](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md)。[上游审查][review] · [上游复盘][retro]

11 月 28 日的设计评审把这一判断扩展到 35 个现役 Skill，比较独立 Work 与整线 LFG 怎样消费同一份审查结论，并给出先校准 PRD 判据再调整默认上下文的试验顺序。[Skill 升级技术方案与多角色讨论](../reviews/2026-11-28-matt-skill-upgrades-design-review.md)

[snapshot]: https://github.com/mattpocock/skills/tree/6f7f7831a625f040a8e06a0e7954826b87ce775a
[manifest]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/.claude-plugin/plugin.json
[invocation]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/.agents/invocation.md
[beta]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/in-progress/README.md
[misc]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/misc/README.md
[router]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/ask-matt/SKILL.md
[setup]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/setup-matt-pocock-skills/SKILL.md
[grill]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/grill-with-docs/SKILL.md
[grilling]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/productivity/grilling/SKILL.md
[implement]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/implement/SKILL.md
[spec]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/to-spec/SKILL.md
[tickets]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/to-tickets/SKILL.md
[implement-spec]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/implement-spec/SKILL.md
[tdd]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/tdd/SKILL.md
[review]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/code-review/SKILL.md
[retro]: https://github.com/mattpocock/skills/blob/6f7f7831a625f040a8e06a0e7954826b87ce775a/skills/engineering/retro/SKILL.md
[ddd]: https://martinfowler.com/bliki/UbiquitousLanguage.html
[adr]: https://www.thoughtworks.com/zh-cn/radar/techniques/lightweight-architecture-decision-records
[dora-batches]: https://dora.dev/capabilities/working-in-small-batches/
[small-cls]: https://google.github.io/eng-practices/review/developer/small-cls.html
[long-running]: https://www.anthropic.com/research/effective-harnesses-for-long-running-agents
[google-review]: https://google.github.io/eng-practices/review/reviewer/looking-for.html
[dora-report]: https://dora.dev/research/2025/dora-report/
