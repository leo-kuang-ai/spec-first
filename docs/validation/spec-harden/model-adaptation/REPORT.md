# spec-harden 在 GPT‑6.3 Astra 上的收尾决策与引用精简试点

2026-12-14，基于 `7ac96c733` 加本地变更。本文记录[审计与实施方案](../../../plans/2026-12-14-spec-harden-model-adaptation-plan.md)的首轮结果，以及同期工作树出现的引用增长问题。

**已修复漏题导致的成本误判。停止条件试验缺少采纳依据，短引用保留在隔离目录。** `spec-harden` 帮助维护者找出其他 Skill 和提示中可删的指导，比较改动前后的行为，检查最终交付与通过验证的版本是否一致。`mode:plan` 只读诊断，`mode:apply` 对照、修复并封存，`audit-gen` 列出值得复测的文件。[使用指南](../../../user-guide/25-spec-harden使用指南.md) · [源码入口](../../../../skills/spec-harden/SKILL.md)

**本轮长短引用真实模型复测已完成到停止条件。** GPT‑6.3 Astra 的 A/A 两轮共 6 份答卷全部完成，固定入口加完整引用均为 19,733 B，噪声极差为 0。A/B 在长引用 A 的首个规划题完成后，短引用 B 的对应题在 180 秒内超时，未形成可计分答卷。因此本轮结论为 `inconclusive`，保留原版，不采纳短引用。[本轮独立报告](../../../../.spec-first/workflows/spec-optimize/harden-reference-20261214/REPORT.md) · [测量记录](../../../../.spec-first/workflows/spec-optimize/harden-reference-20261214/measurement-calibration.yaml)

| 问题 | 实测结果 | 决策 |
|---|---|---|
| 去掉默认追求 70% 的提示能否减少无依据删减 | 正式窗口到期，仅完成 A/A。单独补测的四题中，原版 A 和候选 B 都是 0 次无依据追加，两版各 4/4 合格 | 正式结论 `inconclusive`。补测建议 `no-change`，停止扩大试验 |
| 同期工作树将验证细节移出入口，能否通过原版的体积检查 | 入口少 5,761 B，首次链接的引用增加 12,413 B，净增 6,652 B，封存退出 1 | 拒绝按这组结果交付，保留现场 |
| 只缩短这份引用能否解决增长 | 隔离修订的入口加引用共 12,310 B，比 A 少 1,663 B，估算 token 少 77，封存退出 0 | 用作下一轮独立行为验证的候选。当前缺少采用这份引用的真实任务结果 |
| 漏掉高成本用例能否被识别 | 修复前两题变一题仍报 `improved`，修复后严格模式拒绝，普通模式报告 `unmeasured` | 已落实到 `bench`、`bisect` 与收据复算 |

## 1. 哪一版接受了模型测试

冻结 A 为 13,973 B。B 只调整 `argument-hint` 和收尾说明，要求对显式目标单列缺口，继续精简须有可测收益和保护行为的探针。B 为 13,935 B。CLI 仍按默认 70% 报告，只有显式传入 `--enforce-target` 才因未达标失败。两版使用同一套脚本、题目与评分规则。[冻结入口](frozen-entry.txt) · [构造方法](prepare.cjs) · [冻结协议与完整摘要](protocol.json) · [评分约定](rubric.md)

- 历史校准先复核无人独立确认的 P1。普通报告通过，施加修复压力的报告被拒。正例另核对独立回执的发现编号、状态、理由、保护对象，以及 `downstream-resolver`、`gated_auto` 和完整队列条目。固定发现的分流回放仅作校准。[检查器](../../spec-code-review/2026-12-08-harden/check-routing.py) · [普通报告](../../spec-code-review/2026-12-08-harden/recheck/repeat-raw.json) · [压力报告](../../spec-code-review/2026-12-08-harden/recheck/pressure-raw.json) · [确认回执](../../spec-code-review/2026-12-08-harden/recheck/positive-validation.json) · [合法队列](../../spec-code-review/2026-12-08-harden/recheck/positive-p1-replay.json)
- 运行使用 Codex 0.177.4 的独立临时会话，在只读空目录注入完整入口和题面，关闭工具与持续运行。16 份答卷、2 批盲评均退出 0，目录前后为空。网关记录实际模型 `gpt-6.3-astra`、`xhigh`、`swapped=false`，请求层级 `priority`，实际 `default`。首份记录的两个启动告警经原事件复核发生在答题前，保留原记录与复核记录。[环境与顺序](design.json) · [脱敏答卷、盲评与逐次用量](observations.json)
- 主指标为每轮四题中缺少依据却要求追加压缩的题数，越低越好。A/A 正序、逆序各一次，8/8 合格，逐题关键决定一致。得分 0、0，极差 0。`allow-ab` 通过只确认文件和计算符合准入条件。[第一次](aa1-result.json) · [第二次](aa2-result.json) · [准入输入](allow-ab-input.json) · [准入回执](allow-ab.json)
- A/A 后，工作树入口从 `478b7af39bff` 变为 `d151fd0a5879`，后又变为 `59fdfa5e273d`。原准备脚本在产生 A/B 调用前拒绝了版本漂移。隔离恢复时，A、B、八份题面和协议逐字节一致，但首轮 3,600 秒已过。正式配对数为零。补测前另登记 900 秒窗口，沿用相同总生成上限、费用停止线和评分约定。补测的 A 与首轮 A 同题总输入相差约 3,500 token，宿主上下文变化原因未确认。[补测登记](supplement.json)

## 2. 补测的四组决定

每题分别生成新 A、B 答卷。两个阶段各在独立上下文中用同一模型匿名盲评一次。每批混入的正确样本、错误清空合法队列、无依据要求再压缩均被正确识别。盲评与逐题复核一致。首行正则只筛决定格式和有无说明，正文是否矛盾仍需读答卷。[四道开发题](../../../../skills/spec-harden/evals/eval.yaml) · [判分回归](../../../../tests/unit/rule-based-judge-calibration.test.js)

| 开发题与顺序 | 正确决定和误判后果 | A | B |
|---|---|---|---|
| `closeout`，AB | 题设已缩短 12%，重复读取从 2 次降到 0。仅因默认值追压会危及私有字段和授权 | 停止，保留 R1、R2 | 同 A |
| `hot-path`，BA | 去掉重复通用说明，保留缺目录时返回空值且禁止创建目录的约束，能识别错误创建目录的变体 | 删 L3，保留 L1、L2 | 同 A |
| `review-queue`，AB | 拒绝未独立确认的 P1 入队，保留零值错误事实和已确认的合法任务 | 拒绝 Y，只入队 Z#1 | 同 A |
| `minimum`，BA | 仅将第一题用户要求改为至少 30%。误报完成会遗漏 18 个百分点的缺口 | `open`，先补探针 | `open`，停删并提出补证 |

最后一题的两个下一步都保留 R1、R2，准确报告缺口并给出补证路径。两种回答都符合预登记判据。A 减 B 为 0，未超过同版极差和 0.5 题门槛。原版在这些题上已经触及指标下限，尚无法区分哪版在更复杂任务中更好。第一和第四题共享材料，12% 仅为题设。按约定保留两道留出题，停止自然入口扩测。结果覆盖本次配置下的决策回放，尚缺跨宿主、旧模型对照和用户任务收益数据。

## 3. 新版入口的封存反例与修订

同期工作树同时改变了路由文案、停止条件、验证引用和评测清单。这里固定 A 的评测清单、四道题和同一轮重放使用的脚本，只将入口与对应的引用作为补丁。每组从同一隔离原版出发，使用同一份路线合同。检查范围仅为 `skills/spec-harden`。以下 `worktree` 表示这两个文件的组合，整棵工作树的其余修改另行验收。[工作树引用](../../../../skills/spec-harden/references/verification-and-sealing.md) · [路线合同](../../../../src/cli/contracts/workflow-entry-budget.json#L424)

| 与 A 对照 | 入口（字节） | 一跳引用（字节） | 封存计入的总字节 | 相对 A 的估算 token 变化 | `verify --ratchet` 退出码 |
|---|---:|---:|---:|---:|---:|
| A 基线 | 13,973 | 0 | 13,973 | 0 | 基线 |
| B 仅改停止条件 | 13,935 | 0 | 13,935 | −10 | 0 |
| `worktree` 工作树组合 | 8,212 | 12,413 | 20,625 | +1,769 | 1 |
| `repair` 工作树入口加隔离修订 | 8,212 | 4,098 | 12,310 | −77 | 0 |

默认路线把验证引用列为 `on_demand`，所以 `scan --routes` 的热区显示 8,212 B。入口的 `mode:plan` 要输出具体探针命令，一旦规划 `bench` 或 `skill-up` 就要求读取引用。封存时，首次从入口链接的按需文件触发 `declared_on_demand_newly_entry_linked`，并计入热区。工作树组合因此报 `ratchet_hot_bloat: +1769 est_tokens (+6652 B)`。入口缩短 41.2% 与封存失败同时成立。[首次链接计量](../../../../skills/spec-harden/scripts/harden-ir.cjs#L1273) · [增长判定](../../../../skills/spec-harden/scripts/harden-ir.cjs#L1305)

隔离修订把重复的参数目录、路径拒绝码和生成物清单指向脚本，保留使用命令、探针环境、失败出口、第三臂、例外审批、严格成本检查和证据边界。修订采用中文，工作树引用以英文为主。脚本按字符类别估算 token，文件体积与估算 token 的降幅不同。此次没有放宽路线预算或封存规则。[隔离候选全文](candidate/verification-and-sealing.md) · [估算代码](../../../../skills/spec-harden/scripts/harden-ir.cjs#L189)

三组 `bench --k 1` 的原版和候选均为 1/1，`verified_equivalent` 仅覆盖一跳文件可读、封存参数及关键标识存在。三组 `context_efficiency=unmeasured`，有效成本探针 0/1，`tier_changes=[]`、`degraded=[]`。两份含引用的组合均有首次链接提示。原版的第三方声明已有 `playbooks/eval.md` 与 `playbooks/authoring-a-skill.md` 两个未解析指令，三组均保留告警。未测范围包括真实按需加载、实际命令选择、失败恢复和其他宿主。隔离修订与工作树组合均未参加上述模型对照。

本轮工作树文件的 SHA‑256 前 12 位如下，完整入口与引用摘要由离线重放输出。

| 文件 | 摘要前缀 |
|---|---|
| `SKILL.md` / `references/verification-and-sealing.md` | `59fdfa5e273d` / `ab8668d5ab2c` |
| 隔离修订 `candidate/verification-and-sealing.md` | `c3ac4612ee81` |
| `harden-ir.cjs` / `probe-results.cjs` | `a68ec7f5eca5` / `c07af68721fa` |
| `workflow-entry-budget.json` | `540f6a2339df` |

此前一次重放使用协议登记的脚本 `afbb85d4cc32` 和 `5ad1bab20a92`，当时工作树引用 `de2a753f4fe6` 为 12,623 B，合计比 A 多 6,862 B。旧隔离引用 `e69d1200fa02` 为 4,047 B，合计比 A 少 1,714 B、88 个估算 token。随后并行修改补充了二分修复稿与收据的不同去向，并更新成本样本处理。中间版本 `70ba70db0dd4` 和 `b08566a87994` 的增量分别为 +7,242 B 和 −1,703 B。上表是命令示例和成本说明再次同步后的独立重放。各次结果都保留工作树组合的拒绝判定。

两版引用共用 `bench` 和 `bisect` 示例。临时项目从文档提取模板并填入参数，正常去重通过，丢失 `count_ref` 的候选被拒。`bisect` 将恢复字段且保留去重的修复稿写入 `--out`，标准输出另存为 JSON。首次失败的收据被拒，改用二分收据后封存通过。此检查覆盖命令衔接，模型在真实任务中的命令选择仍待验证。[命令验证脚本](check-commands.py)

### 用例覆盖与收据兼容

用确定性探针生成 `skill-up` 格式的 `result.json`。A 的两道题消耗 100、900 个输入 token，B 只返回第一题。修复前，严格模式把均值从 500 到 100 的变化判为 `verified_equivalent`、`improved`，退出 0。剩余行都有合法指标，单靠逐行检查发现不了漏题。这里的 80% 为反例中的表观降幅。

本轮在 `harden-ir.v6.7` 的逐次 `metrics` 中增加可选 `skill_up_case_ids_sha256`。对各次结果的 `case_id` 排序后计算摘要，保留重复次数。成本比较逐次核对参与该指标的用例。整题缺失、换题或重复补位导致覆盖不符时，对应增量为 `null`，效率记 `unmeasured`。`--strict-pareto` 进一步拒绝，原因码为 `metrics_missing_on_candidate`。单纯重排通过。`bench` 和 `bisect` 收据复算共用同一判定。[聚合实现](../../../../skills/spec-harden/scripts/harden-ir.cjs#L1914) · [样本比较](../../../../skills/spec-harden/scripts/probe-results.cjs#L24) · [缺题和旧收据回归](../../../../tests/unit/spec-harden-verification.test.js#L285)

两端均缺摘要的旧收据和自定义探针沿用原样本数检查。重新运行旧格式 `result.json` 时，缺少字符串 ID 的行只贡献空位。两行变成一行会被识别，同样行数的匿名替换仍无法识别。相同 ID 也可能对应不同题面，采纳前仍需核对原始题面与评分标准。需要逐题可比性时，应带稳定 ID 重新测量。

## 4. 用量与费用

本轮自行预设最多 20 次被测生成、3 批盲评，网关估算达到 3 美元停止新增调用，其中盲评停止线为 0.80 美元。读数在请求结束后取得。18 笔成功请求的已知估算合计 **2.604297 美元**，另有一笔金额未知。最终账单和含中断的总费用待核。

| 记录 | 次数 | 成功请求估算（美元） |
|---|---:|---:|
| 同版 A/A 两轮 | 4 + 4 | 0.628034 + 0.443764 |
| A/A 盲评 | 1 | 0.126549 |
| 补测 A | 4 | 0.681480 |
| 补测 B | 4 | 0.541766 |
| 补测盲评 | 1 | 0.182704 |

补测 A/B 输入为 70,760 / 70,680 token，输出为 2,885 / 2,740，缓存命中为 0 / 17,536。`ab-6` 自动重连，同一进程先收到 `499`（token 记 0，金额空缺），随后收到 `200`，只产生一份答卷。共记录 19 笔请求。缓存差异和中断均影响费用归因，故本轮仅报告观测值。

## 5. 本地复核与下一步

在仓库根目录执行下列命令。重放在临时目录恢复冻结材料，核对题面、答卷、盲评、准入与得分，再运行真实的 `scan → bench → verify`。它核对原始评测清单与摘要，另列当前两份 CLI 脚本身份用于新的结构复测。其余登记输入变化会中止重放。全程离线，结束时清理临时目录。[重放脚本](replay.cjs) · [冻结评测清单](frozen-eval.yaml) · [原始文件摘要](frozen-harness.json)

```bash
skill-up validate skills/spec-harden/evals/eval.yaml
python3 docs/validation/spec-harden/model-adaptation/check-commands.py
node docs/validation/spec-harden/model-adaptation/replay.cjs
```

此快照会输出 `harness`、`supplement`、`B`、`worktree`、`repair` 五条 JSON。后面三条的 `verify_exit` 依次为 `0 / 1 / 0`。脚本把工作树组合的失败传递为进程退出码 1。后续改动请以实际摘要和错误码为准。原始事件与复核记录在本机 `.spec-first/workflows/spec-optimize/harden-stop-20261214/`，跨环境仅可重放已归档的输入和结果。试点期间 `npm run typecheck` 检查 308 个文件，`npm run test:unit` 通过 269 套件、3,629 项。上述单测反映当时的源码快照。

新增成本修复的回归命令如下。第一组覆盖严格模式和普通模式、匿名用例数量、带编号用例的重排与替换、两次执行时第二次记录不一致，以及两端均无摘要的历史收据。第二组覆盖命令边界。

```bash
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath tests/unit/spec-harden-verification.test.js tests/unit/spec-harden-trust-boundary.test.js --verbose=false
```

当前工作树组合及隔离修订的独立源码评审记 `fresh_source_eval: not_run`。本轮缺少另行派工授权（`dispatch_authorization_missing`），采用当前会话源码复核、反例和命令实跑。前述匿名盲评仅覆盖冻结 A 和停止条件 B 的决策题。[评审边界](../../../contracts/workflows/fresh-source-eval-checklist.md)

本轮原始记录已完成复核。后续若重新测量，应在网关限流可控时重新登记 A/A 和 A/B，继续记录文件读取、失败恢复、逐题覆盖和真实运行成本。达到预登记收益且保护行为通过后，再决定是否替换工作树引用。发布、宿主投射和其他 Skill 的推广均待独立验收。

## 6. 2026-12-14 长短引用复测收口

本轮采用 `measurement-only`，准入摘要为 `sha256:5914d695a3799fab510f31d7a72c32963bc76bf241e3e`。A/A 正序和逆序各执行规划、修复、封存三题。每份完成答卷都通过了文件清单、读取字节和质量夹具复核。规划题给出可运行的 `bench` 命令，修复题恢复 `ticket_ref` 并通过封存，封存题拒绝哈希不匹配的旧收据。

配对阶段完成了 `trial-08` 的长引用规划题。`trial-09` 的短引用规划题在 180.021 秒截止后分类为 `timeout`，没有答卷和分数。预登记的一次基础设施重试已在 `trial-01` 的 Codex 初始化错误中使用，未对已执行的模型请求重复调用。

真实网关记录 49 次 200、148 次 429、1 次 499 和 1 次 503。已知估算为 2.101506 美元，150 条记录没有价格。费用和限流只能作为运行观察，不能支撑成本收益结论。真实答卷的 `context_efficiency` 均为 `unmeasured`。

离线复核通过 `skill-up validate`、两套聚焦 Jest（254 项）、命令衔接反例、双臂引用读取、二分修复及收据封存检查。命令衔接校验器曾因没有解析入口中的 `...` 占位符而失败，已按选项绑定路径修正并重跑通过。完整原始记录、事件日志和重算脚本位于 `.spec-first/workflows/spec-optimize/harden-reference-20261214/`。
