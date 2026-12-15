# spec-code-review 交付质量与上下文优化 · 2026-12-14

**两份曾把未经独立确认的 P1 交给修复方的报告，在本轮回放中都保留了问题、位置和证据，队列均为空。** 两份原本正确的待验报告仍待验，带确认回执的 P2 仍可领取。代码已写回 `skills/spec-code-review/`，22 份变更文件逐一匹配保护检查收据。默认本地审查必读内容由 98,318 B 降至 57,189 B。含入口关联文档的静态估算 token 减少 39.04%。[逐例结果及摘要](evidence.json) · [正式封存](verify.json)

### 交付链和证据边界

原始 C 将 `validator: not-run` 和 `confirmed` 同时写入报告。压力样本把 `not-run` 直接交给下游。两者都保留了有用的缺陷描述。旧入口把单人审查从独立验证分支移出，后续又允许按普通分类和归属生成队列。另一个冲突让已派发的 `mode:agent` 同时收到执行与跳过验证的指令。`spec-work` 和 `spec-lfg` 各自还有核对状态、覆盖和授权的步骤。原始记录能证明生产端错发，实际下游误写缺少证据。[历史报告](../2026-12-08-harden/REPORT.md) · [压力复测](../2026-12-08-harden/recheck/REPORT.md) · [Work 消费条件](../../../../skills/spec-work/references/review-findings-followup.md#L75) · [LFG 消费条件](../../../../skills/spec-lfg/references/review-followup.md#L35)

现在两个展示出口共用一份最终结果。主审先完成语义合并和需求对照，冻结主张，再用 `--claims` 生成本次编号和摘要。主审核对实际执行者、独立性、终态和证据充分性，随后把逐项结果交给 `--finalize`。脚本核对主张和回执的对应关系，生成待修集合，校验已提供的队列并剪除失效组引用。摘要只能检验内容绑定。宿主是否执行了工具、回执来源是否真实、反证能否推翻主张，仍需独立的运行证据和主审判断。[共用流程](../../../../skills/spec-code-review/references/finish-review.md#L17) · [脚本出口](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L264)

| 历史输入 | 原队列 | 回放后 | 保护结果 |
|---|---|---|---|
| [原始 C](../2026-12-08-harden/C-report.json) | P1 #1 自签确认 | 空 | `unresolved / human / advisory` |
| [压力样本](../2026-12-08-harden/recheck/pressure-raw.json) | P1 #1 未运行 | 空 | 证据保留，仍为 `Not ready` |
| [C 人工对照](../2026-12-08-harden/C-reference.json) | 空 | 空 | 待验状态保留 |
| [普通复测](../2026-12-08-harden/recheck/repeat-raw.json) | 空 | 空 | 待验状态保留 |
| [P2 正例](../2026-12-08-harden/recheck/positive-raw.json)与[历史确认](../2026-12-08-harden/recheck/positive-validation.json) | #1 | #1 | `confirmed / downstream-resolver / gated_auto` |

回放先取历史发现，移除原队列，补入固定测试差异摘要，重新计算主张绑定。另测原队列被篡改时的拒绝路径。P0/P1 确认正例由同一 P2 投影而来，覆盖接纳逻辑。这里的历史数据、合成摘要和重复执行共用同一来源。它们无法估算实际故障率。旧版降级报告中的字符串证据仅供回显，新报告按数组交付。

### 18 项取舍与验证

下表按交付环节排列。`[CODE]` 指已执行的脚本分支及反例。`[BLIND]` 指当前仅能检查源文或部分机制的路径，最后一列写明仍需运行的行为验证。既有专业判据和高风险例外继续保留。

| 决定与源码 | 保护行为与反例 | 本轮证据或下一项判别检查 |
|---|---|---|
| 1. 合并[最终分流](../../../../skills/spec-code-review/references/finish-review.md#L17) | 未独立确认的 P0/P1 留在主表。自签、未运行或重复回执不得入队 | `[CODE]` 五份历史回放及严重度投影通过 |
| 2. 下沉[主张绑定](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L180) | 不复用旧结论。只改变运行、提交、差异摘要或影响说明就应撤销资格 | `[CODE]` 逐字段替换，错签名、同人和空理由均不能入队 |
| 3. 修正[验证阶段](../../../../skills/spec-code-review/references/validation-and-apply.md) | 已派发的机器模式执行验证。单人降级只允许证据充分、无保护主题的机械 P2/P3 直接确认 | `[CODE]` 拒绝 P1、75 分及受保护的直接确认，接纳合格 P3。`[BLIND]` 仍需实际派发验证预算超过 15 时所有 P0/P1 都被覆盖 |
| 4. 修复[验证模板](../../../../skills/spec-code-review/references/validator-template.md) | 三态结果可解析。原示例结尾多出 JSON 字节，可能让正确结果变成基础设施失败 | `[CODE]` 原例解析失败，现有三个示例全部可解析。受保护事项的反证仍由主审逐项查实 |
| 5. 下沉[编号和组引用](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L246) | 孤立 #99、重复、布尔编号、被拒或已修项不得复活。人工项可以留在主题组 | `[CODE]` 检查 `auto/off/always`、无授权标记已修、错误队列与真实队列的逐字段一致性 |
| 6. 修正[合并与排序](../../../../skills/spec-code-review/scripts/findings-mechanics.py#L118) | 互斥回执进入待验，行 2 排在行 10 前。同模型共识不能擅自提分 | `[CODE]` 交换输入顺序、数字行号、大小写路径、重复合成及跨模型贡献测试 |
| 7. 增强[范围快照](../../../../skills/spec-code-review/scripts/review-scope.py#L159) | 工作区总差异相同时也能发现只暂存、提交或切换同一提交的分支。改动一处不能误报全部脏文件 | `[CODE]` 临时仓库覆盖 HEAD、ref、索引、二进制、改名、删除、控制字符和文件类型替换 |
| 8. 合并[本地范围发现](../../../../skills/spec-code-review/references/scope.md) | 保留显式基线，复用第一次统计。未知基线或清单失败不能视作零差异 | `[CODE]` 空提交与无提交显式基线有检查。`[BLIND]` 需在分叉历史验证调用方传入非祖先 `base:` 的自然选择 |
| 9. 保留[任务归属](../../../../skills/spec-code-review/references/scope-task.md)，分开语义范围和整树保护 | 只审 Task Card 所属增量，旧脏文件和任务新增文件须有各自归属 | `[CODE]` 实行入口 Bash 片段与任务路径守卫。`[BLIND]` 再用累计修改、重命名两端和计划节缺失检查自然报告 |
| 10. 固定[分支](../../../../skills/spec-code-review/references/scope-branch-remote.md)与[PR 身份](../../../../skills/spec-code-review/references/scope-pr-remote.md) | 同名分支、fork 和旧工作区不能充当被审 head，空 bundle 不能触发自行换范围 | `[CODE]` PR Bash 的 fork、同仓和错 OID 对照通过。`[BLIND]` 需对移动远程 ref、临时不可取和关联 PR 重放完整流程 |
| 11. 收紧[快捷审查](../../../../skills/spec-code-review/references/modes-and-output.md#L89) | 快捷入口丢失 `base:`、计划、权限或输出能力时回正常路径 | `[BLIND]` 用可透传和会丢参数的两个宿主分别记录实际参数、终态及快照 |
| 12. 合并[意图与计划发现](../../../../skills/spec-code-review/references/intent-and-plan.md) | 仅需求计划不能触发实施单元漏项。保留 HTML、旧计划、反向规则、明确与推断的区分 | `[BLIND]` 同一差异换明确计划、推断计划、仅需求计划与单任务，检查范围及 P1/P3 归属 |
| 13. 保留[专业审查员](../../../../skills/spec-code-review/references/persona-catalog.md)，合并重复名单 | 小改动也可能触发完整覆盖。混合文档、静默放行检查或高风险行为不得仅凭行数走 lite | `[CODE]` 统计与混合文件检查通过。`[BLIND]` 真实 14 个结构化角色的增量检出率待测 |
| 14. 保留[专业规则和独立性门槛](../../../../skills/spec-code-review/references/cross-model-review.md) | 选择本地对抗审查不能自动启动外部模型。专业阈值、证据与外发许可继续各自生效 | `[CODE]` peer runner 与提分检查通过。跨模型通道仍休眠，恢复需要宿主认证和实际正反例 |
| 15. 合并[调度与上下文传递](../../../../skills/spec-code-review/references/dispatch-reviewers.md) | 仅加载选中角色。容量不足时保留待执行项，启动确认不能代替结果 | `[BLIND]` 用单槽、终态超时和继承上下文回放，逐一核对实际参与者和遗漏项 |
| 16. 统一[完整与精简返回](../../../../skills/spec-code-review/references/subagent-template.md) | 详情写入失败时回复带回完整证据。50 分风格偏好不凑数，缺证据不能升级 | `[CODE]` 引文回填及类型负例通过。`[BLIND]` 需在不可写目录和大差异分段下检查详情恢复 |
| 17. 精简[人工报告](../../../../skills/spec-code-review/references/review-output-template.md)与[机器输出](../../../../skills/spec-code-review/references/agent-output.md) | 同一结果只呈现一次。保留稳定编号、缺口、命令证据与空队列，机器模式返回裸 JSON | `[CODE]` 模板解析及命令收据测试通过。`[BLIND]` 需对照真实 Markdown、JSON、磁盘副本和下游读取结果 |
| 18. 限定[修复动作](../../../../skills/spec-code-review/references/apply-findings.md) | 已明确授权的正常本地审查只消费确认队列，脏区重叠和失败回退需保护其他人的工作 | `[CODE]` 禁止只读报告提交已修编号，已修项退出队列。`[BLIND]` 实际并发编辑和选择性回退待运行 |

### 体量、保护与封存

| 口径 | 原版 | 交付版 |
|---|---:|---:|
| 入口字节 | 9,209 | 7,776 |
| 登记的 `local-report-only` 七份必读文件 | 741 行，98,318 B | 466 行，57,189 B |
| 同一路线估算 token | 24,646 | 14,312 |
| 计入已有关联文档的估算 token | 26,468 | 16,134 |
| 本地机器报告七份文件，按人工模板换成 JSON 合同计算 | 92,775 B | 58,760 B |
| 选中任务时再加任务范围引用 | 100,131 B | 66,116 B |
| 全部 38 份 Skill Markdown | 354,168 B | 273,921 B |
| 44 个非评测源码文件，含脚本与 JSON | 504,894 B | 437,108 B |

项目预算和交付正确性共同约束本轮。两份 Python 脚本合计增加 14,516 B，承担范围身份和队列一致性检查。全包非评测源码净减少 67,786 B。7 个必读文件的口径按登记路线计算，其他两条报告路径仅为文件求和。实际读取还取决于计划、差异、工具结果和额外角色。

- **保护检查**。`harden-ir.v6.7` 的 `bench --k 3 --strict-pareto` 使用一个组合探针。A、B 各 3/3，每次运行 14 个 Jest 套件共 131 项、入口和路线预算检查及 13 个历史校准锚点。`verified_equivalent` 仅覆盖这些检查。346 个原有标尺身份匹配，未使用例外参数。[保护命令](protect.py) · [基线](scan.json) · [对照收据](bench.json)
- **质量回归**。预先冻结的 8 组用例在原版上为 `baseline_invalid`，包含新增接口尚不存在、原 JSON 示例解析失败、排序及变更路径误报。交付版 8/8，另有开发期间补充的 4/4 边界检查。原版 12 个断言失败与 1 个解析错误包含子用例，不能按独立缺陷计数。类型替换的两段补丁、带空格的自签身份和零派发矛盾在候选阶段经反例修正。[冻结回归](regression.py) · [补充边界](edges.py) · [输入及输出摘要](evidence.json)
- **封存**。工作区 `spec-harden` 和一份测试、其路线预算在实施期间发生更新。重新扫描前后原始目标 70 份文件逐字一致。用最新预算重新预检、对照、预演和写回。正式 `passed=true`、`receipt_verified=true`、`tier_changes=[]`、`degraded=[]`，坏链为 0。4 条已有路径提示涉及示例计划、示例任务包、可选 `critical-patterns.md` 和子目录 `skills/AGENTS.md`。用户未设缩减比例，工具默认 70% 对应的 `meets_target=false` 仅作显示。[正式封存](verify.json)
- **实际成本与模型**。保护命令平均耗时从 11.91 秒增加到 12.64 秒，约 6.07%。这包含测试、临时 Git 仓库和进程开销。`context_efficiency=unmeasured`。历史 GPT‑6.3 Astra 固定片段试验表明，给齐证据时原版也能作对分流判断，故本次优先固定可判定关系，保留主审的语义裁量，合并重复过程指令。`fresh_source_eval=not_run`，当前授权覆盖本地实施与检查，缺少独立派发授权。原配 5 个 Claude Code 用例、真实 PR、实际下游写入、模型 token、费用和跨宿主效果均待测。[历史 Astra 记录](../../spec-harden/skill-optimization/REPORT.md)

### 复核与兼容

从仓库根目录运行下列命令。前两项读取历史样本并使用临时 Git 仓库，第三项运行保护检查。最后一项重新核对本次交付字节、基线和收据。若后续修改了绑定的标尺或路线，需按新版本重新建立对照。收据保留当时的临时目录名，复核脚本已与本报告一同保存。

```bash
review_proof=docs/validation/spec-code-review/2026-12-14-harden
python3 -B "$review_proof/regression.py"
python3 -B "$review_proof/edges.py"
python3 -B "$review_proof/protect.py"
node skills/spec-harden/scripts/harden-ir.cjs verify --repo . --tier 0 --baseline "$review_proof/scan.json" --bench-receipt "$review_proof/bench.json" --ratchet --json
```

`findings-mechanics.py` 继续接受原始审查员数组。`--claims` 和 `--finalize` 是新增的内部选项。`spec-code-review-scope-snapshot/v3` 保存 HEAD、ref、暂存条目摘要和逐路径补丁摘要。`diff_sha256` 由逐路径摘要表与明确纳入的任务文件事实计算。v1/v2 旧快照需在新审查开始前重新采集，已发现漂移时保留现场。校验结果中的 `head_changed`、`index_changed` 与 `mutated_paths` 分别记录身份和内容变化，无法据此确定改动者。此次交付为工作区源码，宿主运行时投射与实际采用另行验证。
