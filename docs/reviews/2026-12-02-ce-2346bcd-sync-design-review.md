---
title: "Compound Engineering 4adfcf4..2346bcd 同步技术方案"
type: design-review
status: draft
date: 2026-12-02
---

# Compound Engineering 4adfcf4..2346bcd 同步技术方案

建议先合并两处可在本地复现的脚本行为差额，即 **PR 检查重跑的状态选择**和 **`review-scope.py` 的路径解码**。随后按各 Skill 的实际调用链合并知识刷新、调试回传和浏览器验证。领域术语提示与稿件试读先作为按需用法，通过对照再决定是否默认开启。三套跨模型脚本保留当前准入状态，等本地有可信的执行身份与发送阶段证据后再评估上游重试。

## 范围与取证

- 上游为用户指定的 `compound-engineering-plugin` 本地 Git 仓库。起点 `4adfcf48ba6279edef75695608b3aa5ed4b6ad58` 是终点 `2346bcd68bb2958fc6404e894ecf1f98ceb44e45` 的祖先。终点等于该仓库当时的 `HEAD`。范围按两棵提交树之间的净差异计算。上游另有未提交的 `.gitignore` 和本地生成的 `spec-*` 副本，它们不参与窗口。[上游提交对照](https://github.com/EveryInc/compound-engineering-plugin/compare/4adfcf4...2346bcd)
- 目标为当前 `spec-first` 仓库，基线 `264a49f363aa2924fb36660d0ed34d473053ef5e`，本地行为以 2026-12-02 的工作树为准。`spec-code-review` 已有入口及报告收尾拆分，工作树还有既有验证资产和核心 Skill 交接方案。实施前对涉及文件重新定基，按 hunk 保留尚未提交的本地改动。[核心 Skill 交接方案](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md)
- 36 个上游提交在两端形成 209 条净变更路径。其中 `skills/` 57 条、`scripts/` 1 条、上游仓库自用 `.agents/skills/` 1 条，在逐文件表中全部裁决。`tests/` 92 条、`docs/` 22 条、其他 36 条在排除范围记录。Skill 内的 Markdown 和 YAML 作为运行指导或合同分析。上游测试与文档可辅助理解改动意图，实施以本地现有验证和临时用例为主。仓库约定的本地 Changelog 记录属于交付记录。[项目源与运行时规则](../../AGENTS.md)
- 以 Git 对象和目标源码支持设计结论。Graphify 查询因缺少 `anyio` 未返回导航结果，CodeGraph 提示索引版本较旧。关键判断已回到目标源码与合同。本文是技术方案草案，已做作者核对与路径覆盖检查。独立评审、实现、回归测试、模型评测、宿主运行时验证和真实任务收益均尚未执行。[项目角色契约](../methodology/结构化项目角色契约.md)

## 详细设计

### A. 脚本结果与状态选择

**A1. PR 检查在重跑期间保持待定。** 上游 `pr-snapshot` 把同一 key 有非终态运行时的旧失败从 actionable failure 中移出。本地对应 owner 是 `spec-lfg/scripts/pr-watch-state.cjs`。当前 `normalize` 在派生状态前就拒绝重复 key。先由采集方证明哪些记录属于同一逻辑检查，再归一化；无法区分的重复记录沿用受控失败。调用方记录此次观测中断，下一份有效快照成功写入时重新计算安静窗口。CAS 重试保留中断事实，总监看预算沿原起点计算。将当前观察、失败候选、待定与全绿统一从同一份每 key 有效记录派生，原始观察继续用于身份复核。有效记录按可比较的运行身份及时间取证，禁止仅以数组顺序或假定可排序的字符串 `run_id` 选择。身份矛盾或顺序无法判定时保留不确定，既不触发该 check 自动修复，也不判绿。检查 key 缺乏区分性时先查 rollup 是否合并了不同 workflow、app 或 matrix 项。保留 PR/HEAD 绑定、观察安静窗口和现有人工决定的新鲜度判定。若有效观察语义变更，采用已有 `observation_policy` 重置入口处理旧观察。[状态脚本](../../skills/spec-lfg/scripts/pr-watch-state.cjs) · [监看合同](../../skills/spec-lfg/references/pr-watch-loop.md)

**A2. 以 Git 原始字节确定文件范围。** `review-scope.py` 已有 `git_bytes()` 计算补丁摘要，路径列表和 `numstat` 仍经 locale 解码。对含路径的 NUL 分隔输出及仓库根目录用 bytes 读取，路径以 `os.fsdecode` 进入本地文件系统 API，机器字段采用明确编码。移除根目录输出的单个记录分隔符，避免 `strip()` 吞掉目录名两端空白。JSON 路径保留可表示的原始身份，对于宿主或下游无法安全往返的路径走现有失败返回。保留 raw patch hash、merge-base 唯一性、远端范围排除本地未跟踪文件，以及 snapshot 的包含路径、普通文件与防漂移检查。对 `numstat -z` 一并核对 rename、换行、制表符和二进制统计，确保解码变化不会更改现有正常文件的 scope 计算规则。[范围脚本](../../skills/spec-code-review/scripts/review-scope.py) · [范围合同](../../skills/spec-code-review/references/scope.md)

### B. 知识发布、刷新和术语

**B1. 机械检查读取明确的树，正文引用采用稳定符号。** 完整模式在 `research.md` 首次生成行为声明前选择源码，将提交 ID 或相关工作树文件摘要随草稿交给 `assembly.md`。轻量模式从首次提取声明到 `lightweight.md` 的机械检查及发布判断使用同一版本。Refresh 在调查时记录引用版本，并在 `publication.md` 核对。单一工作树可用且内容归属明确时用 working tree。混合工作区先确认目标源码快照，若工作区内容未提交且无法从指定 ref 还原，就保留缺口。刷新既存 learning 时确认它所处的仓库和版本，通常为已解析并固定的默认分支 commit。其来源不明或对象缺失时，将对应断言留待复核。合并或发布声明继续另查有权的远端事实。新引用优先 `路径 + 函数/类/配置键`，只有匿名位置保留行号并注明对应树。先检查两份脚本共用的 `git()` 文本解码路径，仓库根和文件身份用文件系统解码，引用的 blob 内容按原始字节检查。脚本提供可选的已解析 Git 代码树输入，维持已有 `--repo-root`、`--target-path` 及旧默认。文件存在和行号上界查询同一棵代码树，Markdown 相对链接仍按候选发布路径及计划发布树判断。对普通文件做有界行数读取，处理空文件、无末尾换行、同一文件多个引用和行区间。对逃逸路径、symlink、目录、读取失败及缺失 ref 提供可判别的结果。`file:N` 路径可解析和行号在范围内属于机械事实，具体符号、行为及历史声明由语义复核确认。代码树读取使用本地对象，发布脚本无需靠 fetch 推断新鲜度。[知识写入](../../skills/spec-compound/references/assembly.md) · [机械检查](../../skills/spec-compound/scripts/validate-doc-claims.py) · [刷新发布](../../skills/spec-compound-refresh/references/publication.md)

**B2. `stale` 从写入贯通到查询和清除。** 本地 `classify.md` 已允许在确认漂移迹象、无法写可信后继时生成 `status: stale` 候选。保留现有判据和 `invalidation_condition`。优先接通四个有确定上游对应的 learnings researcher，再检索其他 `docs/solutions/` 消费者，只有同样将 learning 当作推荐输入的入口需要补齐。可检索且照常排序，展示 `stale_reason` 和 `stale_date`。建议引用到某条 stale learning 时，必须有当前源码或当前合同独立支持对应断言。历史文档缺少原因时明确字段缺失。两包的 `schema.yaml` 各自声明可选的 `title`、`category` 及三个 stale 字段。说明文字修改 `skills/_shared/references/yaml-schema.md`，用现有同步命令生成两包副本，再以 `--check` 核对。在两份模板及缺字段的历史文档上验证兼容性；在新写或重写 stale 标记时校验三字段成组、枚举、非空原因和日期格式。已有无标志或元数据不完整的文档保持可读。已确认仍有效的 Keep 仅在清除旧三字段时进入候选发布流程。Update 在重新核实后同步清除，Consolidate/Replace/Split 后继仅在证据支持其有效性时产出无标记版本。证据不足时保留历史字段及事实，只有本轮掌握新证据才改写原因和日期。依照本地候选校验、语义批准、发布前 hash 复验、原子替换与写后核对处理。验证失败后保留旧文档并报告待处理状态。`source_refs` 和 `invalidation_condition` 的 promotion 要求继续独立生效。[现有 stale 判据](../../skills/spec-compound-refresh/references/classify.md) · [候选发布](../../skills/spec-compound-refresh/references/publication.md) · [检索消费者示例](../../skills/spec-plan/references/agents/learnings-researcher.md)

**B3. `CONCEPTS.md` 在术语条目内写出关系。** 以 `skills/_shared/references/concepts-vocabulary.md` 为规则源，经现有 `scripts/sync-shared-references.js` 同步两个可分发 Skill 副本。新写或实质修订的条目在定义或行为段写出所有权、包含、限制或依赖，首次提及另一个已定义术语可加粗，语义由句子表达。旧独立关系段继续可读。授权刷新触及两端并核实其关系已准确入条目时，才按现有发布流程清理重复旧行。Brainstorm 和 Plan 只给合格术语与关系的建议，由对应知识维护路径确认和发布。`CONCEPTS.md` 本体不进入本窗口的源码写集。[共享规范](../../skills/_shared/references/concepts-vocabulary.md) · [分发映射](../../scripts/sync-shared-references.js) · [Brainstorm 写入边界](../../skills/spec-brainstorm/references/plan-write.md)

### C. 研发流程与发布边界

**C1. 确认根因的同类点与证明强度。** Debug 在开改前按错误假设和触发条件找同类点，列出每处共享的不变量、复现或源码依据、写入归属和回归点。在授权范围内、同一根因且可独立验证的点可一起修复。相似写法但成立条件不同的点给出证据。涉及既定业务行为、用户混合编辑或需要跨边界改动的点，保留为有出处的残项。主报点不可分离时按现有机制阻断对应写入。只需交回已验证修复时可返回 `fixed-not-pushed`。局部修复和仍需决定的本地事项并存时，分别交付修复证据和整轮状态。现有 `needs-human.sources` 只接受已有合同与调用方可验证的来源身份。本地待决事项缺少合法远端来源时，Debug 返回 `blocked`，用 `fix`、`verification` 保留局部成果，在摘要和 `limitations` 中记录决定及恢复条件。第 7.5 步以前已知阻塞时保留 `active`；第 9 步监看期间才发现时保留历史完成记录。两个时点都阻断本轮 DONE。若确需机器消费新的残项类型，先核对 producer、`pr-watch-state.cjs` 和 LFG 消费者，以独立变更评估。[Debug 修复](../../skills/spec-debug/references/fix.md) · [Debug 返回](../../skills/spec-debug/references/pipeline-return.md) · [LFG 收尾](../../skills/spec-lfg/references/shipping-tail.md)

多个独立 guard 共同承担一个风险较高的承诺时，优先为每个 guard 选择可区分的输入及可观察结果。既有用例足以证明的场景直接复用已有证据。需要验证测试会抓漏判时，在忠实的隔离快照逐个移除 guard，观察每次都因预期断言失败，再恢复并确认绿。快照不可忠实复建时报告证据缺口。Work 的 owner 是 `feedback-and-tests.md`，由 `implementation-loop.md` 引用。Debug 将其用于同类根因的红绿证明。Compound 只把能稳定证明的预防检查作为建议或按当前权限发布。CLI/shell 负责保留每次输入、退出及产物，模型判断变异是否命中约定。[Work 验证约定](../../skills/spec-work/references/feedback-and-tests.md) · [Compound 经验来源](../../skills/spec-compound/references/research.md)

**C2. Git 提交路径和消息分别做绑定。** 上游发现复用消息文件导致跨会话串稿，因此改用 `git commit -F -`。本地文档给出 `-F <message-file>`，实施时检查实际执行器创建文件的位置及方式。若每次调用已独占消息文件，用交错提交验证正文与提交树；发现复用才修补对应调用。只有发现固定路径复用、或当前提交执行器可直接传结构化 stdin 时，才改相应载体。载体变化不得改变路径级与混合文件 hunk 级提交方式，继续核对 HEAD、index、hooks、实际父提交、提交树和正文。用参数数组避免 shell 解释消息和路径。PowerShell 若走 stdin 单独验证 UTF-8 与换行，当前实现可先保留文件路径。确定性失败立即停止，未知结果先读回实际 commit 再考虑重试。Work、PR 反馈、提交和发布 helper 共用已有授权与 owner，先改实际发生消息写入的路径。一轮同步不建立 CE 的堆叠 PR 路径。[提交 owner](../../skills/spec-commit/SKILL.md) · [推送与索引保护](../../skills/spec-commit-push-pr/references/commit-and-push.md) · [PR 反馈提交出口](../../skills/spec-resolve-pr-feedback/references/full-mode.md)

**C3. 浏览器验证针对真实缺口。** 先按受影响路由找现有单元、组件、集成和 E2E 断言，记录测试文件、输入、断言结果及真实依赖边界。只有行为、条件和边界都一致时，才把该项记为已有自动覆盖。读到静态测试和断言不代表本轮执行通过。每条适用路由仍需在获准后观察实际渲染。真实交互优先覆盖 mock 后方和未断言的行为，页面证据与已有断言矛盾时回查该交互。计划应在 wrapper 执行前选定步骤，不在执行中偷偷改变已绑定内容。人工操作、跨 origin 和持久化副作用分别保留现有入场判据，第三方网络依赖属于有待说明的覆盖边界。既有 companion Skill 或本地可验证替代路径不足时报告缺口。报告按路由给出既有断言、wrapper 实际结果、缺口与建议的本地回归断言。LFG 原有消费字段继续用于阻断和降级。[浏览器入口](../../skills/spec-test-browser/SKILL.md) · [路由及报告](../../skills/spec-test-browser/references/route-and-report.md) · [LFG 消费](../../skills/spec-lfg/references/stage-routing.md)

### D. 按需指导与宿主边界

- **领域术语。** 先在 `spec-brainstorm` 已有 `dialogue.md` 试验。请求用日常说法描述陌生领域、且找到的惯用术语会改变需求选择时，首个相关问题前给出少量术语、对应原话和一个会改变的决策。用户或仓库已使用精确术语时沿用现有名称，用户纠正后删除误配。保留问题所有权、探索与非软件分流，禁止自动引入架构、需求与新工作量。相近领域举例仅在确实有可转用经验时提供。若要引用外部实例，在有权查看时打开实际页面并核对。搜索摘要仅能定位，打不开的例子省略。真实影响需求的来源入 Product Contract 的已有来源约定。试验如果没有改善用户对决策的理解，就保留当前按需解释。[当前对话路径](../../skills/spec-brainstorm/references/dialogue.md) · [当前范围判断](../../skills/spec-brainstorm/references/phase-0.md)
- **解释短路径。** 路由已将普通 why/how 问答放在 Direct Lane，`spec-explain` 也已有 operational gate。先用同一问题回放普通问答及显式 Explain，核对实际读取的指导和回答证据。现有指导充分时关闭候选，有缺口时仅调整该入口并重放。why 从引入及后续提交、关联决策、可用的只读讨论取作者理由并标记推断，how 沿入口到结果检查源码和测试。只有需要可留存解释、指定变更、需要跨组件追踪才消费完整解释流程。在 `spec-explain` 检查并保留 `scratch-only`、`docs/explainers/`、外部概念和回顾各自现有路径。采用本地现有 artifact root 和私有 scratch。[解释入口](../../skills/spec-explain/SKILL.md) · [证据编排](../../skills/spec-explain/references/orchestration.md) · [选路](../../skills/using-spec-first/SKILL.md)
- **复述试读。** `spec-write-skill` 已要求 fresh reader 与 fresh-source 行为验证。扩充现有 `evaluation-design.md` 的按需方法，用真实请求和编辑后正文让新读者复述「会做什么、在哪停止、什么需要授权」，保留原话并针对出现的软目标硬化、把建议当命令等偏差修改。试读产物是理解结果，实际动作、写入或交付仍由行为评测证明。评测使用本地真实入口与相同任务条件。多模型、多宿主试读及有费用的评测各依本地可用性和授权。[本地评测设计](../../skills/spec-write-skill/references/evaluation-design.md)
- **原生派发与跨模型重试。** Antigravity 的 `invoke_subagent`、tier 值、后台唤醒、工作区模式和禁止提问工具来自上游宿主，目标仓库 `getSupportedPlatforms()` 无 Antigravity。以当前授权、已观测的派发能力与现有串行 fallback 判断。三个跨模型 Skill 的脚本是原生 CLI，现有 file-based `provider-serving-receipt/v2` 未验证，在发布 payload 或启动 provider 前阻断。保留这一点。若未来建立可信 host producer，先证明同一授权接收者、读范围与请求 hash 下可区分 `pre-egress` 和已发送状态。默认模型缺失或默认 effort 拒绝可以成为单独候选，显式 pin 精确匹配。只按可归因的结构化事件及共享 deadline 执行每类最多一次的同接收者回退，记录实际请求、实际选择与未知 effort。读权限拒绝、账号失败、quota、发送状态不明或发送已发生，均不在该重试条件内。独立性结论仍取决于已验证身份、合规结果和清理。[代码审查准入](../../skills/spec-code-review/references/cross-model-review.md) · [文审准入](../../skills/spec-doc-review/references/cross-model-review.md) · [POV 准入](../../skills/spec-pov/references/cross-model-panel.md) · [宿主清单](../../src/cli/adapters/index.js)
- **编辑约束。** CE `ce-noslop` 的写作目录维护和规则编号暂无同名本地 owner。保留可借鉴的编辑原则，即让未命中规则的句子按原字节留存，局部修改保护事实、数量、语气和术语。只有找到实际文本编辑场景与对应 owner，且有反例支持时，才考虑单独采纳。PR 文案的工具归因已有本地模板优先级、品牌和模型标识约束，当前沿用。[PR 文案约定](../../skills/spec-commit-push-pr/references/compose.md)

## 逐文件合并裁决

下表使用完整的上游相对路径。文件名所在行给出该文件的增量、对应本地 owner 和该增量的处置。多个文件共同定义一项行为时按同一批合并，逐行内容仍可独立回查上游提交树。

| 上游变更文件 | 建议及落点 |
|---|---|
| `.agents/skills/ce-skill-work/references/evaluate.md` | 按需吸收。补 `spec-write-skill/references/evaluation-design.md` 的稿件复述方法。原生 CE Bun driver、`agy`/`grok` 环境规则及上游测试目录不移植。 |
| `scripts/test-scope.ts` | 跳过。新增 CE `polish-live` 到四个 Bun 测试的路径映射，依赖上游 CI 和测试目录。目标使用 `package.json` 和 `scripts/run-test-suite.cjs` 的现有检查入口。 |
| `skills/CODING_STANDARDS.md` | 吸收到实际引用点。需要打开一手来源时，候选案例从搜索定位后再打开并核对。先用于术语试验，发现多处相同语义缺口后再评估规则归属。 |
| `skills/ce-babysit-pr/scripts/pr-snapshot` | 适配到 `spec-lfg/scripts/pr-watch-state.cjs`。同 key 的重跑影响旧失败处理，同时统一 readiness 和决策来源选择，见 A1。 |
| `skills/ce-brainstorm/SKILL.md` | 暂缓入口变化。上游把术语提示列为新的阶段读项。本地先在现有对话参考验证触发与收益，若以后外置再登记入口预算及读取时机。 |
| `skills/ce-brainstorm/references/dialogue.md` | 按需试验。在首个相关问题前给出有证据的惯用术语。当地已有 blindspot 或视觉交互路径时，依现有问题优先级给一次可回答的提问。 |
| `skills/ce-brainstorm/references/domain-vocabulary.md` | 按需试验。先将决定性术语、原话、需求含义和可核实实例压入 `dialogue.md` 的触发分支。等待真实读量或维护需要证明独立参考有价值。 |
| `skills/ce-brainstorm/references/phase-0.md` | 条件适配。用领域词缺失作为读源码或在对话里提示术语的信号。只有发现实际需求或边界增量时才调整范围，采用本地既有选路。 |
| `skills/ce-brainstorm/references/plan-write.md` | 适配。将关系信息随合格术语候选交给知识维护。沿用本地以候选交接团队词汇的权限边界。 |
| `skills/ce-code-review/SKILL.md` | 保留本地入口。当前已按 scope 与收尾条件拆分。上游增加 `ask_question` 名称和反应式收集指引，本地以通用的无阻塞询问和有界收集约定覆盖，Antigravity 路由暂缓。 |
| `skills/ce-code-review/references/cross-model-review.md` | 暂缓重试。未来按可验证的原生 CLI 返回记录默认模型或 effort 被拒的事实。上游的 ACP、模型 ID 与配置键不进入本地协议。 |
| `skills/ce-code-review/references/dispatch-reviewers.md` | 保留本地派发。上游 `Model`、反应式一次 deadline 和 `Workspace: branch` 属 Antigravity 能力。本地只有已授权且可绑定所审快照的隔离方式可用于变异验证。 |
| `skills/ce-code-review/references/finish-input.md` | 保留本地 `finish-review.md` 与 `validation-and-apply.md`。上游把等待规则延伸到 leaf 和 validator。本地维持有界收集、实际返回身份校验与失败显式披露。 |
| `skills/ce-code-review/references/personas/learnings-researcher.md` | 适配。抽取 stale 元数据，保留发现并标明失效依据。代码审查建议必须有当前审查树的独立证据。 |
| `skills/ce-code-review/references/subagent-model.md` | 跳过独立参考和宿主值。使用本地 `dispatch-reviewers.md` 的中央派发边界与当前模型选择规则。 |
| `skills/ce-code-review/scripts/cross-model-adversarial-review.sh` | 暂缓。上游通过 ACP 会话事件识别配置拒绝。本地为原生 CLI，receipt 未验证时先阻断，见 D 节。 |
| `skills/ce-code-review/scripts/review-scope.py` | 优先适配。将路径读取得到的原始 bytes 与机器文本分开，验证路径往返并保留 diff hash 和 snapshot 约束，见 A2。 |
| `skills/ce-commit-push-pr/references/commit-and-push.md` | 条件适配。先复查当前临时文件是否每次独占。若有复用点，仅替换该处消息载体，保留已有 hunk、index 和 push gate。 |
| `skills/ce-commit-push-pr/references/stack-submit.md` | 跳过 stack 流程。逐层 stdin 和 `gh stack` 隶属 CE 堆叠 PR，目标当前提交发布路径无此对应参考。 |
| `skills/ce-commit/SKILL.md` | 采纳消息按调用隔离的原则。复用本地 `-F <message-file>` 及 read-back，明确独占临时文件和 UTF-8。仅固定路径有冲突时调整。 |
| `skills/ce-compound/references/concepts-vocabulary.md` | 适配到 `skills/_shared/references/concepts-vocabulary.md` 并同步两个分发副本。条目承载关系，并兼容既存独立关系段。 |
| `skills/ce-compound/references/form.md` | 部分吸收。多个 guard 的预防检查先证实每项能被区分。沿用 `spec-compound/references/assembly.md` 与 `promotion.md` 的候选和证据边界。 |
| `skills/ce-compound/references/grounding-validation.md` | 适配到同名本地参考。分别定义交付源码树、合并声明证据和历史引用例外，同步机械检查与语义复核输入。 |
| `skills/ce-compound/references/refresh/classify.md` | 适配到 `spec-compound-refresh/references/classify.md`。只有证据支持的 Keep 可清理旧标记，未验证的陈述仍按当前不确定性规则处理。 |
| `skills/ce-compound/references/refresh/investigate.md` | 适配到 `spec-compound-refresh/references/investigate.md`。从旧 stale reason 进入调查，固定所查树，从一次新的证据判断是否清除。 |
| `skills/ce-compound/references/refresh/overview.md` | 语义吸收。将默认分支的代码引用核查放入本地调查参考。复用 `scope.md` 的范围职责，避免新的 overview 与现有入口互相重复。 |
| `skills/ce-compound/references/refresh/per-action-flows.md` | 适配到 `spec-compound-refresh/references/per-action-flows.md` 与 `publication.md`。候选 Keep 清标、后继文档稳定引用、验证与发布同时对齐。 |
| `skills/ce-compound/references/refresh/report.md` | 适配到 `spec-compound-refresh/references/report.md`。分别记录保留、重新标记和清除的实际结果，清标写失败继续报未发布。 |
| `skills/ce-compound/references/research.md` | 适配到本地同名参考。行为陈述引用定义符号，调查与评审记录保留树和当时的行号以便复核。 |
| `skills/ce-compound/references/schema.yaml` | 适配到 Compound、Refresh 两份 schema。本地两个 schema 均未列 `title/category`，模板已有对应元数据。以兼容性声明补入可选项，同时核对两个输出模板。stale 新写验证保留现有 v2、来源及失效条件语义。 |
| `skills/ce-compound/scripts/validate-doc-claims.py` | 适配并保持本地两个脚本副本一致。UTF-8 已显式，重点是行号边界检查和确定读取的树，见 B1。 |
| `skills/ce-compound/scripts/validate-frontmatter.py` | 编码部分已覆盖，两个本地副本已显式 UTF-8。若 B2 新写校验需要机械判定，新增独立、可选择的 stale 写入校验范围，保留默认和 promotion 场景。 |
| `skills/ce-debug/SKILL.md` | 适配。复用现有 Fix/Verification/Residuals 输出，在摘要提到经确认的同类点。入口只补必要指针，主要变化落修复参考。 |
| `skills/ce-debug/references/fix.md` | 适配到本地同名参考。同根因查同类点，范围内可证实处一起修，按各 guard 的外部结果选择证明方法。 |
| `skills/ce-debug/references/return-to-caller.md` | 适配到 `spec-debug/references/pipeline-return.md`。保留 `fixed-not-pushed`、本地变更边界和独立提交权，把可验证的待决事项带入现有回传合同。 |
| `skills/ce-doc-review/references/cross-model-review.md` | 暂缓重试。与代码审查基线相同，保留本地最多一个 report-only 整文 peer 和执行身份准入。 |
| `skills/ce-doc-review/references/dispatch.md` | 跳过 Antigravity 示例。复用本地宿主原生派发、已验证返回格式和串行 fallback。 |
| `skills/ce-doc-review/references/subagent-model.md` | 跳过 CE 默认 tier 与 Antigravity 枚举。由本地 `dispatch.md` 消费用户或项目的显式选择与有效工具能力。 |
| `skills/ce-doc-review/scripts/cross-model-doc-review.sh` | 暂缓。先有可信的原生 CLI 未发送证明，再设计固定接收者的默认值回退。当前不改变进程准入。 |
| `skills/ce-explain/SKILL.md` | 复用现有短问分流。经两条实际路径回放发现缺口后，才补历史依据或代码流程举证能力，保持 durable explainer、指定 diff 和 recap 模式的目标。 |
| `skills/ce-explain/references/artifact-root.md` | 保留固定的本地产物位置，由 `spec-explain/references/destinations.md` 及现有入口管理。跳过 CE `docs_root` 与配置层。 |
| `skills/ce-explain/references/orchestration.md` | 条件吸收。对已有工作回顾和 diff 模式保留空范围、证据职责与 inline 降级。只有本地存在 scratch owner 重复再收敛，沿用现有私有路径与分发约定。 |
| `skills/ce-ideate/references/agents/learnings-researcher.md` | 适配。过时条目提供研究线索和原因，直接支持新方向的建议需要当前证据。 |
| `skills/ce-noslop/references/patterns.md` | 暂缓。源差异包含逐句保护、引用标题和真实客套豁免、普通标题句式、开场/收尾与无语义强化词。场景有合适编辑 owner 后，先单独试验保真规则。 |
| `skills/ce-optimize/references/agents/learnings-researcher.md` | 适配。过时条目可以形成待验证假设，不能成为已验证的优化依据。 |
| `skills/ce-plan/references/agents/learnings-researcher.md` | 适配。保留相关但 stale 的历史证据链接，任何负载规划决策仍回到当前源码或项目约定。 |
| `skills/ce-plan/references/final-review.md` | 保留规划出口约束。关系写入知识维护 owner，`spec-plan` 不把上游静默改词汇表作为规划步骤。 |
| `skills/ce-plan/references/research.md` | 跳过 Antigravity tool 名称。沿用本地对 research 目的、授权、源范围与文件证据的派发约定。 |
| `skills/ce-pov/scripts/cross-model-pov.sh` | 暂缓。该上游脚本只补 Codex effort 回退。后续即便接入也按固定 peer 约定逐项验证，不继承审查脚本的模型替换。 |
| `skills/ce-prototype/references/scoping.md` | 跳过 `invoke_subagent`。本地保留原生/串行调查选择及是否需要调查的判断。 |
| `skills/ce-resolve-pr-feedback/references/full-mode.md` | 条件适配消息载体，复用 C2。保护混合 hunk、完整 index 检查、各出口授权、评论和 thread 新鲜度。 |
| `skills/ce-resolve-pr-feedback/scripts/pending-feedback.py` | 无同名脚本。现有本地 publication proof 用 `execFileSync` 显式 `utf8` 并与修复 SHA 绑定。核对其他实际承载评论和 JSON 的脚本，仅对确认的 locale 差额局部修复。 |
| `skills/ce-simplify-code/SKILL.md` | 跳过 Antigravity tool 名称，保留已授权的派发及 inline fallback。 |
| `skills/ce-simplify-code/references/reviewer-dispatch.md` | 跳过 `flash`/`flash_lite` 映射。已支持宿主继续依据明确模型选择与实际工具参数。 |
| `skills/ce-test-browser/SKILL.md` | 适配。仅在现有范围确定处连接自动覆盖缺口和逐路由渲染，wrapper、origin、效果许可由现有入口持有。 |
| `skills/ce-test-browser/references/route-and-report.md` | 适配。按期望、断言、mock 截止点筛选真实交互，在报告中增加既有覆盖和建议回归，保持原报告消费字段。 |
| `skills/ce-work/references/implementation-loop.md` | 适配 guard 证明到 `feedback-and-tests.md`，由当前 loop 引用。提交消息只随实际提交 owner 的载体变化对齐。 |
| `skills/lfg/references/debug-return.md` | 适配到 `spec-lfg/references/pr-watch-loop.md` 与 `spec-debug/references/pipeline-return.md`。核对已修复局部状态和待决残项可以共存，验收 Gate 仍消费完整验证。 |
| `skills/lfg/references/shipping.md` | 复用 `spec-lfg/references/shipping-tail.md` 的共同待决 Gate。补验证例证明局部修复、watch opt-out 或 local-only 均无法吞掉残项。 |

### 其余 150 条路径的范围检查

| 路径集合 | 数量 | 裁决及相关依赖 |
|---|---:|---|
| `tests/**` | 92 | 排除。含 ACP stub、Bun 分组、场景编排、fixtures 和跨宿主模型测试。有关用例行为可从固定补丁查验，并在本地合适的测试入口重建最小反例。 |
| `docs/**` | 22 | 排除。含 Antigravity 安装、领域词汇方案、ACP 说明、学习和 Skill 指南。 |
| `src/**` | 10 | 排除。CE TypeScript 的 Antigravity converter/target/types 删除，以及 install/convert/detect/resolve 和 release metadata 更新均与本地 Node CLI 及八宿主 adapter 无同构写入目标。 |
| `.github/**` | 5 | 排除。release-please、ACP canary、Bun CI 顺序调整与 PR 模板在上游自己的发布体系。PR 只标记工具的意图已纳入本地文案约束核对。 |
| `.agy/**`、`.antigravity-plugin/**` | 4 | 排除。原生安装、symlink 和插件 manifest 对应未支持的宿主。 |
| 其余插件 manifest 与 marketplace | 7 | 排除。`.claude-plugin`、`.codex-plugin`、`.cursor-plugin`、`.devin-plugin`、`.grok-plugin`、`.kimi-plugin`、`.omp-plugin` 只参考上游版本边界。 |
| 根目录及 `site/index.md` | 10 | 排除。`AGENTS.md`、`CODING_STANDARDS.md`、`CONCEPTS.md`、`CONTRIBUTING.md`、`GEMINI.md`、`README.md`、`compound.yaml`、`package.json`、`plugin.json`、`site/index.md` 属于上游治理、品牌或发布面。Python 解码原则、知识生命周期和术语关系已进入具体本地候选。 |

## 实施顺序、验收与回退

整段移植能最快取得上游目录一致性，却会覆盖已有的本地责任边界，并带入对 ACP、Bun CI 和未支持宿主的依赖。仅同步脚本则足以处理近期机械差额，但会遗漏 stale 消费和 Debug 回传所需的上游/下游约定。按实际行为成组移植可以先把确定性差额交付，再独立判断 Skill 语义改动是否有效。

| 顺序 | 建议交付 | 关键验收 |
|---|---|---|
| 1 | 在当前工作树重新取证，分别实现 A1、A2。保存现有目标文件字节与当前 owner，先用本地 fixture 复现，再确认最窄修补。 | A1 用现有 `spec-lfg-pr-watch-state.test.js` 加临时输入推演。旧失败+新 queued 只得到 pending，同 key 新成功解除旧失败干扰，新失败发出一个 actionable，另一个 check key 的真实失败仍可行动，缺少可比较身份不判绿。将输入和 key 顺序打乱得到一致结果，绑定旧 run 的人工决定不能替新 run 生效。A2 用 `spec-code-review-scope-routing.test.js` 及临时 Git 仓库验证 NUL 路径、中文、空白、rename、binary、非 UTF-8 POSIX 路径，以及远端 scope、本地未跟踪文件和 patch hash。 |
| 2 | 完成 B1，再完成 B2 的 schema、候选发布和读取端。B3 用现有共享副本机制单独提交候选。 | B1 以 `compound-candidate-claims.test.js` 和临时双分支对象重放，证明不同树的同名文件不会互为引用证据。覆盖越界与边界行、空文件、无末尾换行、临时发布路径、工作树和固定 ref 各自变动、符号与历史行号。B2 用 `spec-compound-frontmatter-validation.test.js` 与 `spec-compound-refresh-reference-contracts.test.js` 复核。普通旧文保留可读，stale 未证实不得作推荐，确认 Keep 才清三字段，模拟 hash 变化后原文仍在。检查两个 schema/脚本副本。B3 核对历史关系段兼容、两个分发副本一致及规划阶段的写入范围。 |
| 3 | 完成 C1、C3，其间以已存在调用链确认 C2 是否有差额。每组将 producer 和实际 consumer 一起审查。 | Debug 源码近邻含一个相同错误、一个表面相似但输入不同点及一个混合编辑。只修获授权并握有证据的点，无法修的保留来源，在 `spec-debug-fix-reference-contracts.test.js` 和 LFG 监看/收尾合同上核对未吞残项。对两个独立 guard 逐一证明。浏览器验证用 `spec-test-browser-contracts.test.js` 和 `spec-test-browser-conformance-cleanup.test.js` 保护现有准入，评审三个场景分别为真实 E2E 已测、mock 截断、无测试。缺 origin 保持零执行，适用路由全有结果，外部动作等待授权或记录未运行。若 C2 触及消息文件，临时仓交错两次提交准备，包含中文、多行、`$`、反引号和预暂存无关文件，逐个核对实际正文与树。 |
| 4 | 完成 D 中有事实差额的按需指导，跨模型和新宿主留作后续独立评估。 | 术语以「俗语描述陌生问题」「已有准确术语」「术语误配」「参考来源打不开」作分辨样本。why 引用真实引入理由，史料缺失时保留未知，how 跨入口到结果。复述评测相同输入分别观察理解偏差和最终实际行为。用本地入口和 scope 检查发现新增必读或运行时资源后，再检查包投射与适用宿主能力。 |

实施验证可使用 `npm run test:jest -- --runInBand --runTestsByPath <已有本地测试路径>`，入口或引用变化另检查 `npm run lint:skill-entrypoints` 及当前工作树有该命令时的 `npm run lint:workflow-entry-budget`。先核对本地测试断言是否已经覆盖场景，缺证时用目标仓库已有 runner 的临时输入、隔离 Git 仓库或授权的 fresh-source 任务补证。现有用例遗漏关键反例时，按实施单元列出的本地测试路径增加最小断言，保留其归属和触发条件。所有检查须绑定合并后的源码树。静态 guard 与目录覆盖证明合同，隔离模拟证明指定脚本行为，真实宿主和模型结果只由实测支持。

实施时用可分别回退的源码变更组保护已有工作。PR 监看无法确认 run 身份时维持观察，避免误触发修复或提前判绿。知识候选发布失败遵循原发布协议保留旧文及恢复依据，先读回再重试。Skill 语义样本若表现倒退，撤销对应指导，保留已证实且独立的脚本修补。发现产品合同、外发权限或数据来源需要额外承诺时单独处理该变更组。生成资产由本地安装链从源生成，按未来实际变更验证适用宿主。Git 提交、发布、环境改造和真实模型调用依各自的执行授权处理。

## 交付检查记录

上游两端的路径集合与 59 行裁决已逐项对账。源码核对期间曾在隔离环境复现三项现状：被拒的观测可让下一次成功快照沿用旧安静时间；固定 Git 提交中的非 UTF-8 文件名触发 `UnicodeDecodeError`；只编辑共享规范副本时，同步命令会将它恢复为共享源的内容。当前 macOS 临时文件系统无法创建该非 UTF-8 工作树文件，工作树往返须在支持此类名称的文件系统上验收。以上回放用于确认实施前基线。代码、Skill、宿主运行时及修订后的行为仍待实施验证；独立审查尚未执行。各项验收和回退入口见[正式实施计划](../plans/2026-12-02-001-fix-compound-engineering-sync-plan.md)。
