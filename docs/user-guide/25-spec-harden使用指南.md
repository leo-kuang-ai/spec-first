# 用 spec-harden 精简已有 Skill

当一个 Skill 每次都加载许多低频示例，或多处重复同一条规则时，用 `spec-harden` 找出可以精简的部分，再对照原版验证关键行为。首次使用建议挑一个熟悉的 Skill，先看只读诊断。

## 第一次使用

在已安装 `spec-harden` 的宿主会话里发送下面这段话。示例使用本仓库的 `skills/spec-code-review`，在其他项目中请换成实际的 Skill 源码目录。

```text
使用 spec-harden mode:plan scope:skills/spec-code-review
找出每次审查都要读的内容、重复规则和可以按需加载的示例。
列出预计节省的上下文、必须保留的行为和验证方法。只在会话里回答，不修改文件。
```

`spec-harden` 是独立 Skill。支持斜杠调用的宿主也可以输入 `/spec-harden mode:plan scope:skills/spec-code-review`。这些示例都在宿主会话中使用。找不到入口时，按[本地源码安装说明](./06-本地源码安装.md)检查宿主投射并重启会话。优化对象选项目源码，避免手改 `.claude/`、`.agents/skills/` 等宿主副本。

## 读懂诊断结果

`mode:plan` 是默认模式。先看入口文件和高频引用合计占用了多少上下文，再看哪些行为有验证依据。扫描给出静态估算，实际输入 Token 和执行轮次需要在任务运行时测量。

本仓库可在请求中补一句「扫描时用 `--routes src/cli/contracts/workflow-entry-budget.json` 区分必读和按需文件」。扫描会优先采用[路线声明](../../src/cli/contracts/workflow-entry-budget.json)中的 `must_read` 和 `on_demand`，其余文件按入口引用和目录规则估算。

| 诊断标记 | 决定能否精简时要看什么 |
| --- | --- |
| `[CODE]` | 核对实际执行约束的代码和测试。可精简重复解释，保留生成正确结果所需的字段和调用方式。 |
| `[EVAL]` | 确认检查能识别一个已知错误的版本，再用同一检查比较原版和候选版。 |
| `[BLIND]` | 关键行为缺少验证。先保留规则，或只做不改变含义的改写。 |

例如，审查报告的长示例可以考虑按需加载。要判断能否移动它，可用一个已知有缺陷的改动和一个相近的正确改动做对照，检查精简后能否指出前者的具体证据、避免误报后者，并遵守只读要求。

## 确认范围后应用

```text
使用 spec-harden mode:apply scope:skills/spec-code-review target:30%
只精简重复说明和低频示例。保留触发条件、只读边界、证据要求和报告字段。
用相同检查对比原版和候选版。检查失败时不要应用候选版，不要为达标放宽判据。
报告实际压缩率、通过次数、未验证行为和降级项。不提交、不推送。
```

`target:30%` 表示显式要求减少 30% 的活跃上下文（可选）。未指定显式目标时，不以 CLI 报告字段中的默认 70% 倒逼继续删减；仅在存在可观察收益与对应保护探针时继续，若缺少可信的行为检查可先停在诊断阶段，或保留原版并说明依据。

应用时，Skill 先扫描原版并保留基线，在工作树仍为原版时对比候选版。通过后才应用改动，再核对交付文件与本次测试记录。检查命令会继承环境变量，只在可信仓库中使用已核对的命令。

拿到结果后，先检查三件事。

1. **行为是否保留？** 查看每项检查的通过次数。`verified_equivalent` 只覆盖实际通过的检查。若没有运行真实模型评测，模型行为仍待验证。
2. **上下文是否真的减少？** 查看 `tier_changes`。如果只把正文挪到入口仍要读取的文件，仍需计入。`context_efficiency` 为 `unmeasured` 时，运行成本的证据不足。
3. **有哪些例外？** 逐项查看 `degraded` 和 `[BLIND]`。若出现 `external_ref_unbound`，先确认哪些引用没有纳入验证，再决定是否接受改动。

## 批量诊断与模型升级后复测

| 目的 | 在宿主会话中发送 |
| --- | --- |
| 比较两个 Skill | `使用 spec-harden mode:plan scope:skills/spec-plan,skills/spec-work，比较两者的必读内容和验证覆盖。` |
| 选择首个试点 | `使用 spec-harden mode:plan scope:skills，按预计收益和验证难度推荐一个试点。` |
| 模型升级后复查旧规则 | `使用 spec-harden audit-gen scope:skills，列出优先复测的文件及理由。` |

`audit-gen` 统计带关键锚点或至少 8 KiB 的候选文件。`total_candidates` 是总数，`retest_queue` 最多展示 25 条，带锚点的文件优先。即使新模型不加载 Skill 也能通过一个任务，删除旧规则前仍要用正反例检查它原本保护的行为。

## 验证没通过怎么办

| 提示 | 下一步 |
| --- | --- |
| `regressed` | 保留原版，检查失败用例。单文件且结果稳定时，可让 Skill 用 `bisect` 恢复必要段落。应用修复稿后，用这次二分的 JSON 收据封存。 |
| `metrics_missing_on_candidate` | 核对两版每次执行的 `case_id`、重复次数及缺失指标。漏掉高成本用例会拉低平均值。补齐后重跑同题对照。 |
| `baseline_route_measurement_stale` | 用原来的路线声明重新扫描原版，再跑对照。 |
| `receipt_inconsistent` | 保留原记录，重新运行对应的 `bench` 或 `bisect`。缺少原版记录的旧二分结果也需要重跑。 |
| `ratchet_hot_bloat` | 检查入口及其引用文件的估算 Token 和字节数，找出增长来源。 |

创建或迁移 Skill 包可查[公开入口与 Skill 目录](./24-公开入口与Skill目录.md)中的 `spec-write-skill`。维护者可查阅 [spec-harden 的完整执行说明](../../skills/spec-harden/SKILL.md)。
