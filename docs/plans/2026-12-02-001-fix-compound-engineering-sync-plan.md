---
title: "Compound Engineering 2346bcd 脚本与 Skill 同步 - Plan"
type: fix
date: 2026-12-02
status: active
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# Compound Engineering 2346bcd 脚本与 Skill 同步 - Plan

## Goal Capsule

让 `spec-first` 在 PR 检查重跑、特殊 Git 路径、旧经验复用和跨 Skill 交接时给出与当前证据一致的结果。首批落地两处确定性脚本调整。PR 监看应等待可识别的当前重跑，代码审查应准确圈定带特殊字符的真实改动。

范围由用户指定的上游提交窗口与脚本、Skill 边界确定。本地入口、调用合同和当下工作树决定实现。上游做法及逐文件裁决提供迁移依据。实施时若同一路径已有交接重构，按当前源码重新定位变更责任。无法分离用户已有改动、无法识别检查身份或无法证明写入安全时，保留证据并停止对应动作。其他独立单元可继续。

执行入口为 `spec-work`。首先执行 U1，U2 可独立验证。`spec-work` 持有最终树验证、审查、残项与收尾。当前文档记录执行计划。交付状态由实施证据推进。

---

## Product Contract

### Requirements

- R1. 将 `4adfcf4..2346bcd` 的脚本和 Skill 增量按本地 owner 合并，逐文件去向以现有 59 行裁决矩阵为追踪依据。上游 `tests/`、`docs/`、CLI、宿主清单及发布配置在同步范围外。
- R2. 同一检查存在可证实的重跑时，监看以当前 run 决定待定、失败、全绿及人工决定归属。独立失败仍须可处理。
- R3. 代码审查准确识别 Git 记录中的文件身份。路径无法安全交给消费者时显式返回已知缺口。
- R4. 知识发布按指定代码树核对源码引用，刷新后的过时知识在检索中可见。当前证据决定其能否推荐、恢复或发布。
- R5. 用户在 Debug、Work、LFG 与浏览器验证链路中能区分已证明的修复、待定决定和真实交互覆盖缺口。
- R6. 提交消息及按需指导仅在本地证据表明存在差额时进入对应 owner。按既有发布方式交付可验证的最小改动。

### Scope Boundaries

实施写集见各 U-ID，另按仓库约定增补 `CHANGELOG.md`。本地验证优先运行现有用例。现有用例缺少必要反例时使用临时 fixture、隔离 Git 仓库或定向的本地合同断言。`skills/**/references/` 下指导与合同属于 Skill 资产。单独的上游文档、上游测试及当前项目的既有用户改动均在导入范围外。

### Sources

- 上游 `EveryInc/compound-engineering-plugin` 固定窗口 `4adfcf48ba6279edef75695608b3aa5ed4b6ad58..2346bcd68bb2958fc6404e894ecf1f98ceb44e45`。36 个提交、209 条净变更路径中，有 `skills/` 57 条、`scripts/` 1 条及上游自用 `.agents/skills/` 1 条进入逐项裁决。[上游提交对照](https://github.com/EveryInc/compound-engineering-plugin/compare/4adfcf4...2346bcd) · [逐文件合并裁决](../reviews/2026-12-02-ce-2346bcd-sync-design-review.md#逐文件合并裁决)
- 目标以 `264a49f363aa2924fb36660d0ed34d473053ef5e` 与规划时工作树为基线。历史提交 `c9a92a51e`、`c3181e384` 记录了相应 Compound Engineering Skill 的迁移。本轮以上游增量为来源，以 `spec-first` 的现行合同为目标。[项目角色契约](../methodology/结构化项目角色契约.md) · [核心 Skill 交接计划](2026-11-27-001-refactor-core-skill-handoffs-plan.md)

---

## Planning Contract

### Key Technical Decisions

- KTD1. 管理源放在 `skills/` 和已有 `scripts/`。实现前记录目标 HEAD 和实际受影响文件的内容摘要。对于并行编辑，先比较当前内容和基线，再按 hunk 合并。共享参考通过现有同步脚本分发。需要验证宿主投射时在获准的隔离目标通过 `spec-first init` 生成。覆盖 R1、R6。
- KTD2. 监看入口先证明逻辑检查与 run 是不同层次的身份。对证实属于同一检查的记录选定同一个有效 run，再从它派生 action、pending、green 与 `sourceObservation`。歧义输入沿用 `snapshot-invalid`。监看调用方将被拒的观测视为连续性中断，状态脚本在下一次有效快照中从该次观测时间重计安静窗口。journal 的 CAS、总监看预算和残项私有文件继续由现有实现承担。覆盖 R2。
- KTD3. 文件名和 Git diff 作为 bytes 读取。文件系统 API 使用可往返的解码。脚本负责 Git 命令结果、路径、行号上界和 hash。模型负责判断源码是否真能支撑审查发现或 learning。覆盖 R3、R4。
- KTD4. 明确区分候选文件所在位置、最终发布路径、用于验证源码的固定树。现有发布过程持有候选验证、目标哈希复验和原子替换。过时标记在实际发布和推荐消费者中形成闭环。覆盖 R4。
- KTD5. 语义修复及真实交互复用当前 Debug、Work、LFG 与浏览器入口。保持真实来源身份、独立 guard 证据、外部副作用授权及最终树验收。覆盖 R5。
- KTD6. 条件单元以已复现问题、具名消费者和现有机制的覆盖差额为进入条件。无差额时记录证据并关闭对应候选。覆盖 R6。

### Interface Contracts

- **PR 监看**。`skills/spec-lfg/scripts/pr-watch-state.cjs` 和 `references/pr-watch-loop.md` 持有快照 JSON 与 append-only journal。LFG 采集端提供绑定 PR/HEAD 的结构化事实，监看及 `shipping-tail.md` 消费有效检查和原有终态。保持可比较的旧单记录快照、输出字段和私有决定载体。有效身份语义变化走已有 `observation_policy`。由 U1 验证旧 journal、冲突输入及消费端收尾。降级时用兼容 journal 的旧版本或从当前 PR/HEAD 重新采集完整事实。已记录的人工决定在重新判断前仍须向调用方保留。
- **审查范围**。`skills/spec-code-review/scripts/review-scope.py` 持有 CLI JSON、diff hash 与 scope snapshot。`scope.md`、按范围拆分的参考及派发后的核对消费同一份路径身份。使用现有 `unknown` 或失败结果承接不可往返的路径。保持原有字段及兼容 hash 规则，由 U2 校验 CLI 输入和 snapshot 写读两端。
- **知识候选**。Compound 与 Refresh 包内 `validate-doc-claims.py` 的 CLI 采用向后兼容的可选代码树参数。U3 分别从 Compound 完整模式、轻量模式和 Refresh 验证版本选择、实际调用及发布判断的依据。两份 `references/schema.yaml` 声明可选 stale 字段，候选发布对本轮写入严格检查。`validate-frontmatter.py` 与 `yaml-schema.md` 的实际验证职责同步。旧文可检索。U4 验证双端 schema、发布与读取。
- **流程交接**。U6 沿用 Debug 的 `fixed-not-pushed`、`blocked`、`fix`、`verification`、`limitations` 与 typed `needs-human`。LFG 收到本地待决的 `blocked` 结果时保留已验证的局部修复和待决证据。第 7.5 步只依据当时已知的待决事项决定是否更新计划。第 9 步监看期间首次出现的待决事项阻断本轮 DONE，保留此前已记录的计划状态。现有可验证来源的结构化决定继续走公共收尾门。U7 保持浏览器 manifest、wrapper 及报告的既有消费字段。以相应合同和同案回放校验新指导。

### High-Level Technical Design

```mermaid
flowchart LR
  Obs["当前 PR HEAD 的结构化快照"] --> Id["证明检查身份和当前 run"]
  Id -->|"可判定"| Watch["待定、失败、通过及决定绑定"]
  Id -->|"歧义"| Unknown["当前观察未知"]
  Unknown --> Resume["下次有效观测重计安静窗口"]
  Resume --> Watch
  Watch --> Tail["LFG 收尾与独立验证"]
```

```mermaid
flowchart LR
  Git["Git 路径记录与原始 patch"] --> Scope["路径身份、统计、原始摘要"]
  Scope --> Snap["范围 JSON 与 snapshot"]
  Snap --> Review["审查取证、写前复验"]
```

```mermaid
flowchart LR
  Tree["本次选定的工作树或固定提交"] --> Check["候选引用的机械校验"]
  Check --> Decision["源码与知识语义复核"]
  Decision --> Publish["目标字节复验与发布"]
  Publish --> Consumer["经验检索和推荐"]
  Consumer -->|"发现证据过时"| Decision
```

```mermaid
flowchart LR
  Debug["Debug 复现与近邻取证"] --> Work["Work 验证独立 guard"]
  Debug --> Handoff["修复与待定决定交接"]
  Work --> Handoff
  Route["浏览器路由和实际覆盖缺口"] --> Handoff
  Handoff --> Ship["LFG 最终树验证和公共收尾"]
```

### Implementation Scope Boundaries

- 上游 Antigravity 派发、Bun 测试映射、堆叠 PR、发布元数据与 `ce-noslop` 全量引入在本计划写集外。三套跨模型 CLI 的现行 receipt 与发送准入是本次约束。若未来有可信宿主生产者和发送阶段证据，可独立规划按结构化拒绝原因的回退。
- 当前没有必须由用户决定的产品问题。U1 的 provider 样本、U2 的宿主路径能力及 U8 的实际差额属于实施取证。没有可信证据时保留该候选的具体缺口，依定义的失败路径处理。出现需要改动共享业务语义或引入新残项类型的情况，先保留拥有者与证据，再由对应决策方处理。

---

## Implementation Units

### U1. PR 检查重跑状态

**Goal**　让同一次有效 run 控制该检查的等待、修复、就绪及人工决定归属。

**Requirements**　R2，KTD1、KTD2。**Dependencies**　无。

**Files**　`skills/spec-lfg/scripts/pr-watch-state.cjs`、`skills/spec-lfg/references/pr-watch-loop.md`。验证 `tests/unit/spec-lfg-pr-watch-state.test.js`、`tests/unit/spec-lfg-contracts.test.js`。

**Approach**　先从监看入口取一组脱敏的真实 rollup 形状或现有可信 fixture，并在临时 state dir 回放。当前 `normalize` 拒绝重复 key，`derive` 与 `sourceObservation` 各自读取记录。结合采集端核对 workflow、check suite/app、matrix 维度及 run 标识。可证明同一逻辑检查的多次执行时，在快照归一化形成唯一有效记录。run ID 用于等值绑定，顺序取可比较的 attempt 或时间证据。采集已明确去重时优先复用其事实。保留 review items 的重复校验，歧义 check 继续返回受控失败。选择语义改变时走已有 `observation_policy` 迁移入口，复验旧决定与新观察。

调用方收到观测被拒结果时记录中断，并在下一次提交有效快照时把中断事实传给状态脚本，同一次 CAS 写入记录重置的原因和新的起算时间。重试期间保留中断事实，直至有效观测成功入 journal。重启后若无法证明观测连续，从下一次有效观测起算。失败时的 `read` 只能用于取 journal 和 CAS 信息，旧快照不能触发当前行动或就绪。安静窗口重置仍按原首次观测计算总监看预算。

**Test scenarios**

- 旧失败与新 queued 同存，当前 check 进入 pending。另一 key 的真实失败仍 actionable。调换输入顺序结果一致。
- 新 run 成功后，旧失败退出该 key 的判断。连续观察、base/head 和 mergeable 仍满足才可 `looks-ready`。新 run 失败时重新产生一个 actionable。
- 同名但独立的 workflow 或 matrix、缺失身份、冲突时间或不可排序标识都不能制造通过。未能证明同源的重复检查保留现有明确失败。
- 用连续成功样本积累 270 秒安静时间。第 300 秒发送被拒的歧义快照，第 330 秒恢复与第 270 秒相同的成功记录。两次有效观测只间隔 60 秒，仍应因中间拒绝而从第 330 秒起重新计时。验证恢复时安静时间为零且维持 `watching`，连续有效观测满五分钟后才可就绪。恢复写入发生 CAS 冲突时重试同样保留中断事实。
- 旧 run 的决定无法覆盖新 run。回放旧 journal、CAS 冲突及观察间隙，验证失败不生成新状态且旧静默窗口不误续。

**Verification**　从 `snapshot`、`read` 到 LFG 消费端取得同一身份的证据和预期收尾。对无法取得代表性 provider 样本的宿主记录覆盖缺口。

### U2. 审查文件路径与补丁身份

**Goal**　使审查文件身份经 Git、Python 和下游 snapshot 往返。

**Requirements**　R3，KTD1、KTD3。**Dependencies**　无，可与 U1 独立实施。

**Files**　`skills/spec-code-review/scripts/review-scope.py`。读取现有 `skills/spec-code-review/references/scope*.md` 与 `validation-and-apply.md` 的当前合同。验证 `tests/unit/spec-code-review-scope-routing.test.js`、`tests/unit/spec-code-review-mechanics.test.js`、`tests/unit/spec-code-review-contracts.test.js`。

**Approach**　用已有 `git_bytes()` 获取 `--show-toplevel`、NUL 路径和 numstat。先拆 Git 记录再还原路径，仓库根只移除末尾单条记录分隔符。机器字段按明确编码解析，文件系统边界使用 `os.fsdecode`，实际调用验证 `os.fsencode` 往返。snapshot 与 JSON 必须交给实际消费者反序列化。消费链不能安全表示时，沿用现有控制性失败。保留原始 patch hash、唯一 merge-base、显式本地文件纳入和普通文件防漂移检查。

**Test scenarios**

- 临时仓库包含中文、空白、制表符和换行名称，同时含 rename、binary 与删除。核对路径、计数和 raw patch hash。
- 固定提交模式用 `git mktree -z` 构造含非 UTF-8 文件名的树，通过 `--base`、`--head` 验证路径身份。工作树模式在支持此类名称的文件系统创建文件与仓库根路径，核对字节往返。两种结果分别记录。
- 固定远端提交范围排除本地未跟踪文件。工作树范围只纳入明确授权的本地路径。snapshot 写后篡改、非法 numstat 和不唯一 merge-base 均能接受正确失败分支。

**Verification**　本地和固定提交两种入口保持正常路径的既有合同，特殊路径能往返或得到现有明确未知结果。

### U3. 知识引用绑定代码树

**Goal**　引用的文件存在性和行号范围由实际被解释的代码树证明。

**Requirements**　R4，KTD3、KTD4。**Dependencies**　无。可参考 U2 的字节边界验证。

**Files**　两包 `skills/spec-compound{,-refresh}/scripts/validate-doc-claims.py`，`skills/spec-compound/references/{research,assembly,lightweight,grounding-validation}.md`、`skills/spec-compound-refresh/references/{investigate,publication}.md`。验证 `tests/unit/compound-candidate-claims.test.js`、`tests/unit/spec-compound-reference-contracts.test.js`、`tests/unit/compound-promotion-contracts.test.js`、`tests/unit/spec-compound-refresh-reference-contracts.test.js`、`tests/unit/remaining-script-defenses.test.js`、`tests/unit/skill-script-mirror-parity.test.js`。

**Approach**　沿用 `--repo-root`、`--target-path` 与默认工作树调用。增加可选代码树参数，入口解析后固定到完整 commit。选定树中的普通文件 blob 用于路径与行号判定。链接仍按候选的最终发布位置及相关发布树验证。限定根目录与对象类型，同一文件多条引用复用读取，确认空文件和无尾换行的行数约定。新引用优先写符号及路径，历史行号保留原证据树。未提交的混合内容无法还原时，记录对应断言的证据缺口。

新建知识时，完整模式在 `research.md` 生成第一条行为声明前选定源码，把完整提交 ID 或工作树文件摘要随草稿交给 `assembly.md`。后者沿用该版本执行校验，轻量模式在 `lightweight.md` 首次提取行为声明时采用同一选择规则，随后将版本传入机械校验和发布判断。两处都在执行校验命令前确定版本。对已确定的提交传入完整对象 ID。若行为依据是本次未提交且归属清楚的工作树，沿用工作树调用，并核对从研究取证、机械检查到语义复核各阶段引用文件的内容摘要。Refresh 在 `investigate.md` 记录调查所查版本，由 `publication.md` 在候选验证前复核同一版本，依据明确时使用已解析的默认分支提交，并传入同一对象 ID。完整模式与 Refresh 用所选源码复核语义。轻量模式由当前执行者在发布判断时核对同一份源码，即使机械校验没有告警也要核对。若对象缺失、归属不清或工作树内容漂移，留待复核对应断言。远端合并与发布事实依现有独立证据核对。

**Test scenarios**　同一仓库的两个提交在同一路径定义同一个符号，其行数和行为不同。完整模式先读回研究草稿，核对草稿引用的路径、定义符号及行为与所选版本一致。设工作树为其中一个版本，从完整模式、轻量模式和 Refresh 的正常入口分别选择另一个固定提交，核对实际参数、行号结果及发布判断引用的内容。轻量模式另选两个版本都存在的行号，使机械检查均无告警，仅选定提交的行为支持候选声明。验收时读回实际传入的完整提交 ID 和执行者引用的源码，任一处用了工作树版本即判失败。对工作树模式模拟两次读取之间发生改动，验证对应断言留待复核。另覆盖边界和越界行、空文件、无尾换行、临时草稿位置、相对发布链接、缺失 ref、symlink 和目录。两份脚本的默认调用及既有退出约定同时回归。

**Verification**　完整模式、轻量模式、Refresh 各自提供实际调用及发布判断的证据。固定提交的机械检查和语义复核指向同一个对象，完整模式的研究草稿也须指向该对象。对工作树模式，核对各阶段引用文件的摘要一致。

### U4. 过时知识写入、查询与清除

**Goal**　过时条目可追溯，推荐或恢复由当前证据独立支持。

**Requirements**　R4，KTD1、KTD4。**Dependencies**　U3。

**Files**　直接修改 Compound 和 Refresh 两包的 `references/schema.yaml`、`scripts/validate-frontmatter.py`，以及共享说明源 `skills/_shared/references/yaml-schema.md`。使用 `npm run sync:shared-references` 生成两包的 `references/yaml-schema.md`。Refresh 的 `references/{classify,investigate,per-action-flows,publication,report}.md`。`skills/spec-code-review/references/personas/learnings-researcher.md` 和 `skills/spec-{ideate,optimize,plan}/references/agents/learnings-researcher.md`。仅在实际同类推荐消费者证据成立时扩展路径并记录原因。验证 `tests/unit/spec-compound-frontmatter-validation.test.js`、`tests/unit/spec-compound-refresh-reference-contracts.test.js`、`tests/unit/compound-promotion-contracts.test.js`、`tests/unit/agent-persona-template-drift.test.js`。

**Approach**　两包的机器 schema 均声明 `title`、`category` 为可选字符串。逐包读取 `assets/resolution-template.md`，核对标题和知识目录与共享说明中的字段含义一致。新写或改写 stale 标记时严格校验 `status: stale`、非空 `stale_reason` 和合法 `stale_date` 的组合，维持旧文可读。检索允许观察和引用历史线索，显示原因与日期，缺字段据实报告。作为当前建议应补独立源码或合同证据。已证实的 Keep 清除三字段走候选发布。Update 及有效后继同样经过重新验证。证据不足保留历史元数据。迁移两份可分发资产及真实消费者，保留 promotion 的 `source_refs` 与 `invalidation_condition` 验证。

**Test scenarios**　两包各取一份按现有模板生成的候选，核对模板产出的字段在相应 schema 中有声明。再用缺少 `title` 和 `category` 的历史文档确认仍能读取。旧无标志或不完整标志仍可读取。新写半组字段及非法日期受控拒绝。未有当前依据的 stale 结果只作线索。Keep 经独立核实后可清除。模拟候选构成、目标 hash 漂移与写入失败，验证旧文可恢复且未报发布成功。

**Verification**　同步后核对两份说明均包含可选字段和过时标记规则，再运行 `npm run sync:shared-references -- --check` 确认副本与共享源一致。从候选到发布再到检索复演一次 stale 标记与确认恢复。前期回退可保留既发文档的三字段并继续保守使用，避免批量重写历史。

### U5. 术语关系进入条目

**Goal**　让术语条目自身写清相关概念的所有权、包含、依赖或限制。

**Requirements**　R4，KTD1、KTD4。**Dependencies**　无。

**Files**　`skills/_shared/references/concepts-vocabulary.md`、两个同名 Compound 与 Refresh 分发副本、`skills/spec-brainstorm/references/plan-write.md`，实际引用存在差额时补 Refresh 的 `references/vocabulary-refresh.md`。验证 `tests/unit/shared-reference-contracts.test.js`、`tests/unit/spec-brainstorm-contracts.test.js`。

**Approach**　复用 `scripts/sync-shared-references.js`。新条目及实质修订时将关系写入定义或行为段。历史独立关系段保持可读，只有对应两端经授权刷新并核实已迁入时才移除重复项。Brainstorm 交接候选和来源，知识维护路径负责发布。仓库根 `CONCEPTS.md` 属于独立知识维护范围。

**Test scenarios**　旧格式可读取。新条目用句子写出关系。复制同步后两个包内引用有效。只做 Brainstorm 或 Plan 时，源词表保持原字节。

**Verification**　共享源、副本与写入权限一致。

### U6. 同根因修复与独立验证

**Goal**　同类已证实问题一起修复，待决问题与真实证明继续交给调用方。

**Requirements**　R5，KTD5。**Dependencies**　LFG 回放取 U1 的当前快照合同。Debug 和 Work 的初始编写可独立进行。

**Files**　`skills/spec-debug/references/{fix,pipeline-return}.md`、`skills/spec-work/references/{implementation-loop,feedback-and-tests}.md`、`skills/spec-lfg/references/{pr-watch-loop,shipping-tail}.md`。验证 `tests/unit/spec-debug-fix-reference-contracts.test.js`、`tests/unit/spec-work-implementation-quality-contracts.test.js`、`tests/unit/spec-work-lfg-recovery-contracts.test.js`、`tests/unit/pipeline-mode-contracts.test.js`、`tests/unit/spec-lfg-contracts.test.js`。

**Approach**　按失败假设和触发条件检查近邻。每处绑定证据、权限和给定测试。多 guard 的承诺安排能分别打红的输入，需要时在忠实隔离快照逐一移除 guard，恢复后复验。已有可信来源才构造 typed `needs-human`。Work 与 Debug 的验证事实供最终树复验。

只有本地实例且缺可验证来源 ID、仍需人工作决定时，Debug 用现有返回合同的 `status: blocked` 表达本轮结果，在 `summary` 和 `limitations` 保留待决问题、源码位置、证据、选项及影响，并在 `fix`、`verification` 中如实保存已完成的局部修复和证明。触发后的 LFG 调用方接收并保留这一结果，可继续独立且已获授权的工作。`shipping-tail.md` 在第 7.5 步消费此时已知的待决事项，并在最终收尾时消费截至当时收到的结果。即使跳过监看或仅在本地收尾，也要交接已知待决事项及恢复条件。可验证的远端来源仍沿用现有结构化残项和 journal 合同。

**Test scenarios**　同案包含一个同根因点、一个外观相似但触发条件不同的点、一个用户混合编辑点。覆盖单个 guard 失效、主报点不可分离及有可验证来源的结构化残项。对已验证局部修复且仍有本地待决契约的情形，分别回放两个发现时点。

- 第 7.5 步前调用方已持有待决结果。从 `active` 计划开始，分别走跳过 PR 监看和仅本地收尾，核对未调用计划完成命令，计划仍为 `active`。
- 第 7.5 步已合法将计划记为 `completed`。第 9 步由 CI 失败触发 Debug，首次发现缺少远端来源 ID 的本地待决事项。核对先前完成记录保留，当前交付返回 `blocked` 并展示新增待决事项。

**Verification**　两个时点都须读回 `fix`、`verification`、待决问题及恢复条件，顶层返回 `blocked`，本轮不输出 DONE。分别核对第 7.5 步的实际状态和最终交付结果。

### U7. 浏览器验证覆盖缺口

**Goal**　从已有断言定位需要真实交互的行为并保留逐路由观察结果。

**Requirements**　R5，KTD5。**Dependencies**　无。

**Files**　`skills/spec-test-browser/references/route-and-report.md`。读取 `skills/spec-test-browser/SKILL.md` 与 `skills/spec-lfg/references/stage-routing.md` 的入口及消费约定。验证 `tests/unit/spec-test-browser-contracts.test.js`、`tests/unit/spec-test-browser-manifest-permission.test.js`、`tests/unit/spec-test-browser-conformance-cleanup.test.js`。

**Approach**　记录既有断言文件、触发条件和 mock 边界。为每条适用路由保留实际渲染观察，在 wrapper 执行前选定未获相同证据的交互。报告分别展示既有覆盖证据、实际 wrapper 结果和剩余缺口。使用已有 origin、用户授权与持久副作用准入。

**Test scenarios**　同一页面分别有真实 E2E、mock 截断或没有关键断言。缺 origin 时实际执行数为零。跨 origin、持久写入与人工步骤由原有准入或明确 `not-run` 处理。逐路由核对渲染、清理和 LFG 消费。

**Verification**　隔离用例验证执行准入与报告。声明真实 UI 行为还须绑定实际路由执行证据。无法运行时维持缺口。

### U8. 条件性提交与按需指导

**Goal**　只处理当前用户路径已有证据的差额。

**Requirements**　R6，KTD6。**Dependencies**　无。术语关系沿 U5 的现行候选合同。

**Files**　候选写集为 `skills/spec-commit/SKILL.md`、`skills/spec-commit-push-pr/references/commit-and-push.md`、`skills/spec-resolve-pr-feedback/references/full-mode.md`、`skills/spec-brainstorm/references/{dialogue,phase-0}.md`、`skills/spec-write-skill/references/evaluation-design.md`。解释问答先定位 Direct Lane 的 `skills/using-spec-first/references/public-route-map.md`、Explain 的 `skills/spec-explain/references/intake.md` 与完整流程的 `skills/spec-explain/references/orchestration.md`，回放后只将实际命中且有差额的指导文件纳入写集。验证 `tests/unit/spec-commit-scope-regression.test.js`、`tests/unit/spec-commit-push-pr-context-contracts.test.js`、`tests/unit/spec-resolve-pr-feedback-contracts.test.js`、`tests/unit/spec-brainstorm-contracts.test.js`、`tests/unit/specialized-skill-calibration-contracts.test.js`、`tests/unit/spec-write-skill-contracts.test.js`。

**Approach**

- 发现固定消息文件复用时改用独占 UTF-8 文件。实际执行器具备结构化 stdin 且兼容现有钩子及索引保护时可采用 `git commit -F -`。核对调用生成的父提交、树和正文。结果不明先读回 Git 事实。
- 术语可改变需求决定且有可核实来源时，优先放进现有对话参考，用户已用精确词时直接沿用。
- 用同一个项目问题分别发起普通 why/how 问答和显式 Explain 请求，记录实际读取的指导、回答引用的历史或调用链，以及是否按请求直接回答或产出解释。两条路径都有充分依据时关闭该候选。只有回放暴露证据缺口时，才在该路径实际读取的指导中补充取证规则，并从原入口重放。
- 若现有 fresh-reader 设计缺可执行复述步骤，将其放进既有按需参考。用同案复述找误解，通过当前源码的行为回放验证实际边界。

**Test scenarios**　适用时在临时仓交错两次提交准备，覆盖中文、多行、特殊 shell 字符和无关预暂存项。术语对照包含口语、准确词、误配与不可打开的来源。解释对照包含缺失历史理由及跨入口行为。复述对照检查理解结果能否发现授权误读，行为证据另验实际动作。

**Verification**　每个启用小项都有本地触发证据和最窄实证。无差额的小项以现有能力的实际入口闭环。需要额外环境、费用或授权的语义评测标注状态。

---

## Verification Contract

### Required Proof

所有结论绑定实际 Git HEAD、相关文件内容摘要、运行入口、输入、退出码和可检查的产物。先保存变更前的最小反例，再在隔离目录验证候选，最终从当前交付树重放。测试矩阵与已有用户失败分别记录。计划阶段仅执行源码和文档检查，以下命令归实施阶段。

| 范围 | 命令或证据 | 可证明的边界 |
| --- | --- | --- |
| U1–U8 的本地合同 | 每单元列出的测试用 `npx --no-install jest --runInBand --runTestsByPath <该单元列出的测试文件>`。实际修改引用、脚本副本或投射路径时，搜索静态引用它们的合同测试并补跑。 | 证明已有断言与指定 fixture。真实 provider 的 rollup 形状、宿主行为和模型理解需要对应证据。 |
| U1–U4 的确定性反例 | U1 以私有 state dir 回放 `node skills/spec-lfg/scripts/pr-watch-state.cjs snapshot` 及 `read`。U2 在临时 Git 仓执行 `python3` 调用 `review-scope.py` 与 `--snapshot-out`、`--verify-snapshot`。U3–U4 按两个包的实际入口调用 `validate-doc-claims.py`、`validate-frontmatter.py`，完整模式从研究草稿追到发布判断，以同路径同符号的两个版本核对证据。U4 按两份 schema 对照模板和缺字段旧文。按现有调用合同补齐参数。 | 证明所测输入和失败路径。真实 PR 发布及实际知识语义由对应消费者验收。 |
| U4、U5 的共享说明及入口治理 | `npm run sync:shared-references -- --check`、`npm run lint:skill-entrypoints`。变更入口读集时运行 `npm run lint:workflow-entry-budget` 并核对当前工作树相应实现。 | 证明登记、源副本和已声明的加载预算。实际模型读量与交接理解另验。 |
| 写集与投射 | `git diff --check` 并检查新文件。涉及分发文件或路径时运行 `npm run build`，按支持宿主的当前投射合同检查隔离生成结果。 | 证明差异格式、包内容与所测投射。实际宿主缓存和会话使用须另外确认。 |
| U6–U8 语义及现场行为 | 用 fresh-source、隔离仓库或当前本地真实入口执行各单元指定的同案反例。真实浏览器动作由 wrapper 实际结果和清理收据佐证。U8 用普通问答和显式 Explain 的实际读取记录及回答判定是否需要修改。 | 证明选定宿主、当前源码与测试场景的行为。真实收益、广泛模型或宿主效果须另有数据。 |

如果现有 Jest 用例没有覆盖新增反例，优先用临时输入捕获复现。若需要长留回归，沿目标仓库既有用例添加最小的本地断言并在写集中说明。关键证据不可得时列出失败条件与影响的 U-ID。

### Rollback

按独立实施单元或同一合同文件组回退，并在当前工作树复验。U1 保全 journal 与已绑定决定，切换版本前用私有副本测试可读性。U2 保留原 scope 快照并在当前目标重新取证。U3–U5 先保护既有知识内容与目标 hash，恢复兼容读取或发布路径后再重做候选。U6–U8 回退对应参考段，复跑调用方和报告合同。已执行的现场动作按其真实收据处理，无法撤销的动作由相应 owner 继续处置。

---

## Definition of Done

- R1 的 59 条裁决在实施范围记录中全部有去向。每个必做单元能从正常入口重放，条件单元有触发和采纳、维持或延期的证据。领域术语和试读结论以对应样本为限。
- 最终树各单元所需证明已对账。未经验证的能力、未测试宿主、缺失来源以及待人工决定的事项留在交接中，依当前 LFG 收尾核对。
- 差异只含批准范围内的本地改动，移除废弃尝试和临时副本，保留必要验证证据与 Changelog。由执行 owner 更新计划生命周期。

---

## Appendix

### Review Record

`review_source: producer-self-review`。`review_status: degraded`。`reason_code: dispatch_authorization_missing`。`independent_review: not_run`。目的是核对需求、写集、反例和交接是否自洽。独立审查能力及其覆盖数未知。

历轮审查发现的方案问题已归入对应实施单元。U1 验收观测中断与恢复，U2 区分 Git 对象和工作树路径，U3 跟踪从首次源码取证到发布的版本，U4 复核共享说明、两份机器 schema 和旧文兼容性，U6 核对两个发现时点的收尾结果，U8 按实际问答路径决定是否调整指导。逐文件裁决、实施前已复现的行为和宿主覆盖限制见[同步技术方案的检查记录](../reviews/2026-12-02-ce-2346bcd-sync-design-review.md#交付检查记录)。实现结果由各单元在交付树上验证。
