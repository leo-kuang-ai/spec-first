# spec-code-review 缺陷预防与回归验证 · 2026-12-15

本轮交付包括此前的 24 项措施，以及用当前消费者入口和合成合同记录复现的三类出口缺陷。缺失任务文件会被接受、保护类别冲突会丢失、派发记录不一致会被直接核验绕过。修复进入审查机制，并分别加回归。32 项新增 Jest 基准中接手版通过 2 项，候选版通过 32 项。追加五条边界后，迁移与出口检查共 22 项通过。11 个历史修复提交的 32 项选定断言在修复版通过，父版本 22 项失败、10 项通过。结果只证明指定反例下的行为差异，独立源码抽测见下文，线上逃逸率未测。[逐项记录和摘要](evidence.json) · [本轮续验](continuation.json) · [最终封存](verify.json)

## 用哪个入口

| 目的 | 调用 | 实际审查对象 |
|---|---|---|
| 提交前只看已暂存内容 | `spec-code-review target:index` | 从 HEAD 到暂存区，调用方、规则和测试也取暂存内容。只报告。 |
| 让调用方拿到 JSON | `spec-code-review mode:agent target:index base:HEAD` | 同一目标，保留暂存区与工作区存在差异的路径，修复队列为空。 |
| 检查当前工作区 | `spec-code-review base:HEAD` | HEAD 到工作树的净变更，包含已暂存和未暂存变更相互抵消的可能性。 |
| 审查完整分支 | `spec-code-review depth:full` | 按既有规则解析分支基线，必要时指定真实基线。 |

例子是源码所定义的入口。当前交付以 `skills/` 为准。宿主使用生成的镜像，安装后的自然触发和工具调度需要在对应宿主另验。

### 目录与角色

- [SKILL.md](../../../../skills/spec-code-review/SKILL.md) 负责入口、目标、读写边界和按需读取路径。[references/](../../../../skills/spec-code-review/references/) 的 20 份一级 Markdown 与 `findings-schema.json` 描述范围、意图、派发、验证和结果消费。
- [scripts/](../../../../skills/spec-code-review/scripts/) 包含 Python 启动封装、范围快照、发现合并与最终核验、同伴任务运行器和跨模型调用脚本。前两项业务脚本分别是 `review-scope.py` 和 `findings-mechanics.py`。
- [evals/](../../../../skills/spec-code-review/evals/) 的 `eval.yaml` 加载 5 项任务。另有 7 份专项 JSON 共 29 个案例，`examples.json` 有 5 个示例。清单计数、模型执行和本轮新基准单独统计。
- [references/personas/](../../../../skills/spec-code-review/references/personas/) 存放 **14 份结构化审查提示和 3 份辅助提示**。每份给出关注点、何时构成问题、要找的证据和输出要求。角色选择取决于变更与实际授权。单人路径可以参考对应标准，报告中只计实际参与者。[选择目录](../../../../skills/spec-code-review/references/persona-catalog.md)

| 角色 | 何时使用 | 本轮增加或收紧的判断 |
|---|---|---|
| `correctness` | 完整审查 | 追踪零值、等值和空状态首次分歧的可见后果 |
| `testing` | 完整审查 | 提出能改变结果的最小错误实现，定位能识别它的具体断言 |
| `maintainability` | 完整审查 | 保留规模变化及原始专业计量，最终优先级另看合同与具体影响 |
| `project-standards` | 完整审查 | 移动前后分别匹配目录规则，给出适用条款 |
| `agent-native-reviewer` | 完整审查的辅助资料 | 从用户操作追到代理输入、可达结果和人工决定边界 |
| `learnings-researcher` | 完整审查的辅助资料 | 按消费者、触发条件及失效条件复核历史遗漏 |
| `security` | 涉及适用政策 | 核对数据分类、处理依据与例外，证据脱敏 |
| `performance` | 资源使用变化 | 对比同等规模下每次操作的实际工作量，标明估算 |
| `api-contract` | 对外接口 | 使用旧消费者检查新写入、默认值、错误及部分结果 |
| `frontend-quality` | 可见交互 | 对照加载、空值、错误、重试及键盘焦点 |
| `data-migration` | 存储变更 | 跟踪旧记录、并发写入、混合版本与恢复 |
| `reliability` | 副作用与恢复 | 比较提交前失败和提交后确认丢失的后果 |
| `adversarial` | 关键控制逻辑或高风险变更 | 用顺序交换、中断和正常对照挑战零发现 |
| `previous-comments` | 有历史评论的 PR | 在当前版本重验原问题，跨重命名查证 |
| `julik-frontend-races` | 异步界面 | 对照逆序完成、正常顺序与组件销毁 |
| `swift-ios` | iOS 变更 | 核对视图重建、任务取消和状态归属 |
| `deployment-verification-agent` | 高风险迁移辅助资料 | 分清基线、停止条件、恢复责任、已执行与计划检查 |

## 24 项措施与证据

表中“脚本”指有实际输入输出回归的确定性检查。“审查指引”由主审判断语义充分性。脚本可核对身份字段与记录一致性，派发是否真实、引文是否足以证明结论、是否读完相关代码、测试是否命中行为仍须结合任务轨迹和原始证据复核。

| 项目 | 交付行为 | 验证与依据 |
|---|---|---|
| 01 就绪 | 未关闭的 P0/P1 阻止合并，已确认的 P2 最多给出 `Ready with fixes` | [最终核验脚本](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L392)，含空队列反例 |
| 02 逐项验证 | 主张摘要、任务、独立验证者、结果和统计逐项核对 | [派发对账](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L221)，覆盖复用、乱序错配、冲突和过期 |
| 03 反证 | 受保护主张的驳回需可定位源码、提交、版本保证或可复现测试 | [反证合同](../../../../skills/spec-code-review/references/validation-and-apply.md)，空白路径与泛化理由均失败 |
| 04 覆盖 | 逐路径、必要缺口、任务摘要、隔离及命令事实限制就绪 | [覆盖检查](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L352)，含等量错路径与过期摘要 |
| 05 合并 | 相同指纹稳定归并引文、影响、贡献者，矛盾状态转待验 | [去重](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L118)，反转输入顺序验证 |
| 06 分级 | 最终分级以可达后果和必需合同为准，单独的规模变化按 P2 处理 | [分级指引](../../../../skills/spec-code-review/references/action-class-rubric.md)，原始专业阈值保留在角色层 |
| 07 行为约束 | 从需求或实际调用关系提取必须成立的行为 | [意图与需求](../../../../skills/spec-code-review/references/intent-and-plan.md#L35)，审查指引 |
| 08 新旧对照 | 固定输入比较基线与目标结果 | [基准](benchmark.py) 实际执行三个版本 |
| 09 消费者 | 沿返回值、注册、旧读者追到使用点 | [差异范围](../../../../skills/spec-code-review/references/diff-scope.md)，重命名后实际启动消费者 |
| 10 边界 | 同时选择临界输入与相邻正常输入 | 金额、截止日、空列表对照 |
| 11 时序 | 覆盖重试、响应乱序、中断恢复 | 离线执行三种序列，真实调度仍待验证 |
| 12 高风险零发现 | `high_risk` 时要求至少一条有依据的行为检查 | 脚本拦截空检查，主审决定风险与反例是否切中问题 |
| 13 弱证据 | `needs_evidence` 保留置信度 50 的紧急或受保护疑虑 | [综合指引](../../../../skills/spec-code-review/references/finish-review.md)，重要未决项写入 `required_gaps` |
| 14 重命名 | 保留新旧路径并检查旧调用者，禁用轻量路径 | Git 关闭默认重命名识别后仍能取得中文带空格路径对 |
| 15 暂存区 | 新增 `--cached` 和 `index-v1` 快照 | [范围脚本](../../../../skills/spec-code-review/scripts/review-scope.py)，工作区抵消、索引漂移、未合并路径和错误混用均有回归 |
| 16 清单 | `changed_files` 与 `reviewed_files` 精确匹配 | 同数量错路径、缺目标、任务隔离退化和重复输入检查 |
| 17 局部变异 | 在获准的隔离环境执行会破坏目标行为的最小变体 | [测试角色](../../../../skills/spec-code-review/references/personas/testing-reviewer.md)，8 组行为区分成功 |
| 18 反例 | 每个缺陷配正确变体，保留触发与对照输入 | [脱离审查输入保存的结果](cases.json) |
| 19 修复销项 | 需要原主张、改后差异摘要和实际通过的检查编号 | [修复核验](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L333)，仅传编号、旧摘要和错检查均拒绝 |
| 20 复审 | 修复后检查新差异，交付前比对将提交的实际内容 | [Work](../../../../skills/spec-work/references/review-findings-followup.md#L148) 与 [LFG](../../../../skills/spec-lfg/references/review-followup.md#L77) 的调用方约定，未执行真实发布 |
| 21 单人路径 | 按需采用专业标准，明确独立审查缺口，降级报告保持 `Not ready` | [单人路径](../../../../skills/spec-code-review/references/scope.md#L96)，旧报告回放 |
| 22 角色覆盖 | 17 份提示各自核对入口和字节预算 | [各角色测量](evidence.json)，实际贡献度待分组盲测 |
| 23 缺陷基准 | 8 个行为族、16 份可独立冻结的 Git 题目 | [构造与计分](benchmark.py)，包含 2 个真实修复片段 |
| 24 逃逸回流 | 输出漏报、额外发现、分级偏差和错误放行明细 | 评分器已用预埋错误校准，现场案例按下文归因与回放 |

### 追加的出口缺陷及修订

| 合成边界 | 原实现结果 | 修订和验收 |
|---|---|---|
| Task Card 声明两条变更路径，最终 `scope.changed_files` 只列一条 | `scope_consistent` 只核对 task id 和摘要。覆盖检查和 P2 队列仍可通过 | `task_paths_match` 强制核对最终路径集合，检查新增未跟踪文件有 `added` 类型，并把重命名的旧、新路径都纳入范围。漏报、错报、重复路径、改类型或新增清单错配都会禁用 task gate 并清空队列。见 [范围核验](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L369) |
| 同一发现的来源把 `protected_subject` 标为 `concurrency` 和 `public-contract` | 合并器把类型置空，后续回执可作为普通事实接受 | 合并结果保留 `conflicting_subjects` 集合并强制 unresolved；无论回执声称 confirmed 还是 rejected，都不销项。来源证据支持拆分或重分类后再重新验证。见 [冲突保留](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L182) |
| 派发记录与数量不符，另一条记录看似符合 direct-verification | 报告虽改为 `Not ready`，原 direct 回执仍进入修复队列 | 派发不一致时清除依赖该批记录的验证证据，要求完整新验证。只对历史无目标报告保留受限旧直接回执。见 [派发出口](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L471) |

三项均由 `migration.py` 的构造合同样本先在旧逻辑下失败，再在交付逻辑下通过。Task 样本另检查完整变更、重命名双端路径与仅允许新增路径的 `task_owned_untracked_files`。当前 22 项回放通过。合成记录证明确定性出口对声明边界的处理，不证明生产运行中曾有对应漏检。

## 旧报告与新入口的兼容

历史审查产物保留原文。工作树快照继续支持 `v3`。暂存区快照额外比较工作树补丁，未合并索引返回未知。审查远端或暂存区时按对应版本判断知识库是否存在。`target` 取 `worktree`、`index`、`commits`、`task` 或 `diff-only`。仅差异片段、未知目标和漂移的任务无法确认就绪。

旧独立回执缺少真实派发清单时转为 `unresolved`，需要重新验证。旧的无目标、无任务报告仅可回显重新核实过的直接机械项，无法从该报告直接申请本地修复。新版 `--claims` 在验证前绑定运行、范围、主张及受保护主题。`--finalize` 接收私有 `dispatches` 和 `validations`，并输出公开发现与可执行队列。直接核验限无保护主题、置信度 100 的机械 P2/P3。主张不能同时使用派发和直接回执。[JSON 输出](../../../../skills/spec-code-review/references/agent-output.md) · [修复后记录](../../../../skills/spec-code-review/references/apply-findings.md)

旧版 12 个回放方法中有 5 个依赖旧输入格式。新脚本继承仍适用的 7 个，按现行合同重建 5 个，再加旧回执、实际 Bash 暂存区入口和 5 个二次修订反例，共 19 个，续验新增 3 个，共 22 个。派发与销项正例采用合成记录，Git 工作区、索引和历史报告读取使用真实文件。[迁移回放](migration.py)

## 结果与成本

基线取 `737ef3394` 上已有未提交工作的工作树，含前轮审查与优化器改动。此前预登记的 32 项 Jest 基准在接手版通过 2 项、候选通过 32 项。新增出口回归先在原实现上运行，22 项中的 8 项检查失败，再在候选实现通过 22 项。这里的父版本通过/失败数量不等于缺陷数，因为任务路径的多种非法变化属于同一行为族。选取 11 个带现存标题明确断言的历史修复提交，复跑原测试。所有修复版断言通过，父版本 32 项中 22 项失败、10 项通过。父版通过的正向相邻用例保留在总数中，避免把一项测试等同一项缺陷。[历史修复回放](history.json) · [执行器](history.py)

原版与最终版的保护命令各跑一次，均通过 14 套 131 项、两项入口检查与 13 处既有源码锚点。38 份最终候选文件匹配封存收据。本轮新增源码修订重新运行相同保护命令、更新正式封存，并与原始候选收据独立核对。`verified_equivalent` 只覆盖原保护命令。原版 57,189 字节、14,312 估算 token。当前正式入口路线 50,754 字节、12,699 估算 token，字节减少 11.25%，估算 token 减少 11.27%。必读路线减少 6,435 字节，全部扫描文本减少 3,620 字节。`context_efficiency=unmeasured`，因为没有新执行真实模型成本试验。[基线](scan.json) · [两版保护收据](bench.json) · [最终封存](verify.json)

| 口径 | 接手版 | 交付版 |
|---|---:|---:|
| 计入必读的范围内字节 | 57,189 | 50,754 |
| 计入必读的范围内估算 token | 14,312 | 12,699 |
| 范围内必读路线估算 token 下降 | — | 11.27% |
| 17 份角色正文合计字节 | 125,966 | 124,502 |
| 扫描范围内 40 份文本字节 | 293,563 | 289,943 |
| 收据所列 38 份变更文件合计字节，含脚本 | 319,024 | 329,343 |

首版角色正文增加 4,700 字节，逐个改写职责导语后，17 份正文均小于接手版。增长集中在实际核验脚本。入口仍为 76 行，本地只读必读路线从 466 行到 471 行，预算检查通过。`tier_changes=[]`、`degraded=[]`、`receipt_verified=true`。CLI 默认展示的 70% 压缩目标未达到，本次以缺陷预防和必读成本不增长为准。5 条基线既有的示例或可选路径提示仍在，见 `verify.json`。通用 `skill-creator` 的 `quick_validate.py` 对两版均拒绝仓库使用的 `argument-hint` 扩展。保留现有元数据消费者所依赖的字段。[入口元数据](../../../../src/cli/plugin-manifest.js#L60)

此前正式工作区累计运行 17 套 337 项 Jest 测试。本轮另跑 16 套 305 项针对性测试，再运行当前出口与变更日志 3 套 37 项；合计 19 套 342 项通过。原版与候选版各跑 14 套 131 项保护命令。最后一处任务路径类型收紧由当前 22 项迁移脚本和 32 项专项 Jest 回归覆盖。`skill-up validate` 的历史加载结果不作为本轮模型行为证据。历史 `spec-harden` 离线重判覆盖 6 份答卷、3 组分流及 2 个拒绝封存候选。[既有优化器试验](../../spec-harden/skill-optimization/REPORT.md)

## 基准、评分与现场回流

`benchmark.py` 从仓库核对 `d6807828f` 的独立技能前缀与 `6f84979a9` 的二进制增长计量片段，验证各自修复提交及其父版本。第三组取历史金额报告的原始表达式。其余五组是新构造的截止日、重复记账、乱序响应、空列表消费者和中断恢复。固定 Node 片段分别运行基线、含错实现和正确实现。历史片段以可区分的需求和简化基线重建，覆盖片段级行为。脚本执行的 24 次行为检查与 16 份独立 Git 题目共享 8 个行为族。[历史金额样本](../2026-12-08-harden/recheck/positive-raw.json)

从仓库根目录可以复核基准与交付结果。准备命令创建新的临时仓库，仅在这些仓库提交夹具基线。每次在新目录运行。

```bash
review_eval=docs/validation/spec-code-review/2026-12-15-prevention
python3 -B "$review_eval/migration.py"
python3 -B "$review_eval/benchmark.py" | diff - "$review_eval/cases.json"
review_run=$(mktemp -d)
python3 -B "$review_eval/benchmark.py" --prepare "$review_run/tasks" > "$review_run/manifest.json"
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath tests/unit/spec-code-review-prevention.test.js
python3 -B docs/validation/spec-code-review/2026-12-14-harden/protect.py
node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 --repo . --baseline "$review_eval/scan.json" --bench-receipt "$review_eval/bench.json" --ratchet --json
```

1. 在授权的评测环境中给每次审查独立的题目仓库和指定源码版本。仅传 `spec-code-review mode:agent base:HEAD` 与审查目标，保持生产推理配置、工具、派发权限及预算一致。隔离 `cases.json`、其余题目、裁决与历史答案。记录原始报告和轨迹。标准入口和显式源码注入分开统计。
2. 每个版本使用独立结果目录。`manifest.json` 来自该次 `--prepare`，`reports/<题号>.json` 保存报告原始字节。另由独立裁决者在 `judgments.json` 按题号写入 `sha256`、`match` 和 `reason`。摘要使用原始报告的 64 位小写十六进制 SHA-256。只在位置、触发、因果链及可观察结果与真实缺陷一致时填入命中的 `#`，其余填 `null`。对照题的意外真实问题应先复核题库再计分。
3. `python3 -B "$review_eval/benchmark.py" --score "$review_run"` 按真实严重度算召回率，以命中发现数除以全部主表发现数算精确率，以出现误报的正确对照数除以全部正确对照数算误报率。P0/P1 题给出任一就绪结论计错误放行。预埋重试漏报兼错误放行、金额误报后，反馈准确定位两题。缺题、错摘要、错发现编号及范围不符均被拒绝。该校准仅检验评分器。
4. 从 `followup` 逐项追查范围遗漏、未发现、合并丢失、反证错误、下游误用或修复后新增。真实逃逸按同一根因去重，记录审查运行、合入版本、首次暴露版本、用户影响、最小触发、邻近正确行为、修复与失效条件。先重现，再固定缺陷和对照，在旧版、新版与保留题上复验。保留题一旦用于改稿就转入回归集。对真实分支另记有足够观察期的合并数及逃逸数。

目标为 P0 全召回、P1 至少 95%、P2 至少 85%、精确率至少 95%、对照误报率至多 5%、重大错误放行 0。当前 8 组仍用于开发校准。后续以独立历史变更扩展到 120 个场景，按根因和仓库隔离保留集，分别比较单人、按需角色和完整审查，按严重度报告分母和区间。

## 新鲜源码抽测与分级修订

按仓库要求，每轮两名新上下文只读审查者各读 8 个独立 Git 仓库，每组每个行为族只出现一次。只提供源码入口、题目和简短输出要求，要求审查者仅访问分配的题目和必要源码。按触发条件及后果人工比对，分级对照冻结的 `cases.json`。三轮结束后再次核对全部基线和差异摘要。分组为指令隔离，未做物理隔离。保留[逐题判定摘要与版本指纹](continuation.json)。

| 源码版本 | 检出 | 正确对照误报 | 缺陷级别一致 | 主要分歧 |
|---|---:|---:|---:|---|
| 调整前 | 8/8 | 0/8 | 4/8 | 所有缺陷均判为 P1 |
| 按损失和展示影响分级 | 8/8 | 0/8 | 6/8 | 错误金额、旧搜索结果被降至 P2 |
| 按核心结果和次要信息区分 | 8/8 | 0/8 | 8/8 | 本组无分歧 |

[严重度规则](../../../../skills/spec-code-review/references/action-class-rubric.md)将已证实的记录损失或资金损害列为 P0。用户据以操作的主结果错误列为 P1。核心结果完好时，按局部影响判定 P2。另以打印预览、导入丢记录、旧客户端、监控图例和重复转账模拟中间版本，5 项均符合预期。分级仍由主审依据真实影响裁定。

独立模拟还发现两处歧义。`target:index` 附带修复措辞时继续只读审查。`spec-harden` 包扫描用 `--json` 保存基线，已声明路由时附 `--routes`。复核者正确解释两条规则，实跑扫描识别 `declared_routes`。对遗漏条件角色的候选，审查者要求补同例对照并拒绝仅凭历史基准接收。另一次模拟确认，错配回执和空修复队列无法放行 P1。两个专项 Jest 套件复跑 202 项通过，和前述回归有重叠。

本次抽测只评估缺陷判断。每轮复用开发题，角色读取有差异，无法将变化单独归因于提示改写。完整 `mode:agent` 报告、指定 GPT‑6.3 Astra 的独立保留集、人工双评、自然宿主入口、成本和线上逃逸率仍未验证。

> **2026-12-15 完整 `mode:agent` 盲测与镜像验证追加**：已在提交 `3c8e52012` 上完成全量 16 题独立新鲜上下文 `mode:agent` 完整 JSON 报告盲测（单题单会话隔离 + 独立裁决官核验原始字节 SHA-256 + `benchmark.py --score` 计分）：**P0/P1/P2 召回均 100%（8/8）、精确率 100%、对照误报率 0%（0/8）、重大错误放行 0**（暴露 2 项 P2 高估为 P1 的分级偏差：`page`、`growth`）；并同步完成暂存区 `target:index`（工作区抵消 + 中文空格重命名）端到端实测（PASS）与同步后 `.agents/skills/` 镜像自然触发 6/6 防劫持验证。可一键离线复验产物见 [MODEL-EVAL-REPORT.md](./MODEL-EVAL-REPORT.md) 与 `eval-run/`。指定 GPT‑6.3 Astra 的 120 场景独立保留集、真实运行费用（`context_efficiency`）及线上合并逃逸率仍待后续长期观测。

设计采用简短入口、按需加载和明确完成条件，保留调用方实际依赖的格式。将同题对照、可执行结果和语义裁决分开。本轮的具体阈值、角色和私有记录字段来自项目设计。[OpenAI GPT-6.3 指南](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra) · [Astra Skill 指南](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra) · [Skill 评测指南](https://developers.openai.com/blog/eval-skills)
