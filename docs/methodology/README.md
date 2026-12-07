# docs/methodology 说明

本目录维护 spec-first 的角色契约、工程判断方法和研究用历史快照。

## 按问题阅读

| 要作的决定 | 从哪里取得依据 |
|---|---|
| 这次工作交付到哪里，谁能改验收条件？ | [角色契约](./结构化项目角色契约.md)确定授权与完成责任。[项目负责人工作契约](./项目负责人工作契约.md)说明由谁承接取舍及后续验证。 |
| 一个需求从明确到沉淀经验，有哪些可选入口？ | [公开入口目录](../user-guide/24-公开入口与Skill目录.md)按意图选路。[核心研发流程全图](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#完整流程图)展开分段交付、`spec-lfg` 编排、返修与知识回流。 |
| 用户约定在哪次交接中丢了？ | 用[演化方法](./AI-Coding-Harness演化方法论.md)沿具体行为找第一处遗漏。接手时按[交接摘要合同](../contracts/artifact-summary.md)追到源计划、证据或待决问题。 |
| 当前模型还需要这段默认指导吗？ | 用 [Skill Prompt 设计方法](./skill-prompt-设计与优化方法论-v2.md)比较有无指导时的行为，跨波次十个核心 Skill 的体量基线与删/移/留/加取舍见[强模型时代核心 Skill 演化路线图](./强模型时代核心Skill演化路线图.md)，本地 Wave 1 试点与采纳条件在[执行主计划](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md)。 |
| 这次改动可以交付吗，经验以后还管用吗？ | [系统性审查方法](./系统性项目审查方法.md)分别核对约定和工程质量，[验证收尾合同](../contracts/workflows/honest-closeout.md)界定检查结果能证明什么，[知识合同](../contracts/knowledge/knowledge-harness.md)说明后来者如何核验和复用。 |

## 目录结构

```text
docs/methodology/
  结构化项目角色契约.md        ★ 当前基线:顶层方法论与演化判断基线（稳定路径，迁移须同步消费者）
  项目负责人工作契约.md        ★ 当前角色基线:持续演进、专家协作、证据标准与交付责任
  AI-Coding-Harness演化方法论.md ★ 当前基线:面向能力演化的精练判断方法
  系统性项目审查方法.md        ★ 当前基线:系统性项目审查方法论
  skill-prompt-设计与优化方法论-v2.md ★ 当前基线(spec-first canonical):skill prompt 设计与优化方法论(含 spec-first 适配层:init 投射/source-runtime/spec-* 入口/task-pack handoff;版本演进见 CHANGELOG)
  spec-first-skill-prompt压缩优化组合方法论.md ◇ 专项 companion:期望成本×内容分级×多 agent 拓扑×伪优化识别×partial-landing×证据晋级
  Ponytail思想指导spec-first-Skill优化.md ◇ 专项 companion:最小充分机制、复杂度控制、Skill 映射与非补偿式评估门禁
  GPT-5.6提示工程方法论.md        ◇ 外部 provider companion:面向 GPT-5.6 的结果契约、既有 Skill 分层适配、工具/授权边界与评测驱动迁移方法
  当前分支与远程master-Skill能力审计提示词.md ◇ report-only 操作提示词:冻结远程 master 基线并逐 Skill 审计能力、方法论、边界与证据，不自动修复
  CE与spec-first-Skill核对与选择性吸收方法论.md ◇ 专项 companion:按当前项目定位比较上游能力、修复契约漂移、验证共享消费者与终审反例
  强模型时代核心Skill演化路线图.md ◇ 专项 companion:强模型删/移/留/加四象限与十个核心 Skill 体量基线及分波次升级路线图
  skill-prompt-设计与优化方法论-通用版.md ☆ host/项目中立提取版:同一方法论的通用内核(剥离 spec-first 专属;供其他项目复用,适配层留空待填)
  history/
    review-methods/             系统性项目审查方法 的前身谱系(历史审查/审计 prompt)
      全面项目审查.md  项目审查.md  审查agent.md  审查skill.md  审查token.md
    role-governance/         结构化项目角色契约 的前身谱系(历史角色/治理/自我进化 prompt)
      项目角色.md  项目owner角色.md  项目治理.md  项目治理-agent.md  自我进化.md
```

归类主轴是**生命周期**(当前基线 vs 历史快照);历史快照副轴是**基线谱系**——每个历史子文件夹是某个当前基线的前身,而非任意主题分桶。

## 使用边界

- 顶层四份基线（`结构化项目角色契约.md`、`AI-Coding-Harness演化方法论.md`、`系统性项目审查方法.md`、`skill-prompt-设计与优化方法论-v2.md`）是当前有效基线,不是历史快照,但也都不是具体 runtime behavior contract。`AI-Coding-Harness演化方法论.md` 提炼能力演化的判断顺序；`skill-prompt-设计与优化方法论-v2.md` 是唯一 canonical 的 skill prompt 设计与优化 playbook。三份方法论文档与角色契约冲突时,均让位于角色契约。
- [项目负责人工作契约](./项目负责人工作契约.md)规定持续演进的职责、协作与证据边界，从属于角色契约；其现状表有明确观测时点，具体批次见所链接的周期计划。契约、计划和索引须在获授权的提交中一并核对可达性，本文档不独立授予委派或外部动作权限。
- `spec-first-skill-prompt压缩优化组合方法论.md` 是 canonical v2 的专项 companion，负责 expected/aggregate 成本、内容 criticality、reference 可达性、multi-agent fan-out、上下文切片、validator policy、伪优化识别、partial-landing 与 quality/cost 证据晋级；它不取代 canonical，不定义 runtime behavior，与 canonical 或角色契约冲突时让位于上位文档。
- [GPT-5.6 提示工程方法论](./GPT-5.6提示工程方法论.md)保留该模型版本的适配经验。迁移到另一代模型时，按目标宿主复核加载方式、工具权限和代表任务表现。外部 API 与模型事实以相应官方文档为准。
- `当前分支与远程master-Skill能力审计提示词.md` 是 report-only 操作提示词，用于冻结 `origin/master` SHA、建立逐 Skill 能力账本并输出可追溯审计 finding；它不授权实现修复，不是新的方法论 canonical，也不改变任何 Skill runtime contract。
- [CE 与 spec-first Skill 核对与选择性吸收方法论](./CE与spec-first-Skill核对与选择性吸收方法论.md) 是基于 compound 对比与修复提炼的专项 companion，提供行为链核对、差异裁决、共享契约修复、终审用例与可复用提示词；从属于角色契约及 canonical v2，不定义新的 runtime contract。
- [强模型时代核心 Skill 演化路线图](./强模型时代核心Skill演化路线图.md) 是面向强模型适配与分波次演进的专项 companion，承接删/移/留/加四象限与十个核心 Skill 的静态体量基线及 Wave 1/Wave 2 升级优先级；从属于角色契约及 canonical v2，单波次执行与验收以具体执行计划为准。
- `history/` 保留当时的设计和用语。查今天的行为请读 `skills/`（含各 Skill 自有的 `references/agents/` 与 `references/personas/`）、`templates/` 和实现这些约定的代码。
- **历史迁移：** 2026-06-15 时文件从当时的 `docs/10-prompt/` 顶层迁入其 `历史快照/` 子目录；2026-10-31 再统一为当前 `docs/methodology/history/`。冻结历史文档保留原路径，不重写当时事实；按 [命名迁移记录](../archive/migrations/2026-10-31-docs-naming.md) 追溯。
- `结构化项目角色契约.md` 是稳定基线路径，当前入口由 `CLAUDE.md`、派生的 `AGENTS.md` 和 `tests/unit/project-role-contract.test.js` 共同核对。未来迁移必须同步真实消费者，不建立第二份 canonical 正文。

## 当前规范优先级

使命、权威及长期边界由角色契约确定。负责人工作契约与三份方法论分别处理角色职责、演化、审查和 Skill 设计。专项材料按题查阅，各自服从对应基线。

查一次任务的**预期**，找用户已确认的要求、绑定版本及适用的工程契约。查**实际发生的行为**，找对应的 `skills/`、`templates/`、CLI、宿主投射和运行记录。如果两者不符，记录差异及影响，由各自负责人处理。[工程契约目录](../contracts/README.md) · [产物与 source/runtime 边界](../user-guide/10-产物目录.md)

## 何时需要更新本目录

- 顶层基线:按其各自的修订纪律更新(角色契约见其「修订纪律」)。
- `history/`:只在需要同步历史快照、维护翻译版本或做版本对照时更新;常规功能开发、路径迁移和运行时契约变更不要求同步修改。

## 目录维护与备份

- [返回文档总入口](../README.md)。当前基线路径保持稳定；专项方法从属于其声明的上位基线。
- 既有 `.backup-*`、`.bak2` 已原样迁入 [方法论备份](../archive/backups/methodology/README.md)，不作为当前规则。
- 旧路径与内容 hash 见 [2026-10-31 迁移记录](../archive/migrations/2026-10-31-docs-organization.md)。
