# 用 spec-harden 优化已有 Skill 和 Agent Prompt

当一个 Skill 每次都加载许多低频示例，或在真实任务中出现错误分流、过早停止、重复读取时，用 `spec-harden` 找出可以删除、合并、下沉、按需加载、保留或补充的部分，再对照原版验证关键行为。没有可复现收益时，保留原版也是有效结果。首次使用建议挑一个熟悉的 Skill，先看只读诊断。

## 第一次使用

在已安装 `spec-harden` 的宿主会话里发送下面这段话。示例使用本仓库的 `skills/spec-code-review`，在其他项目中请换成实际的 Skill 源码目录。

```text
使用 spec-harden mode:plan scope:skills/spec-code-review
找出每次审查都要读的内容、重复规则和可以按需加载的示例。
列出预计节省的上下文、必须保留的行为、下游消费者和验证方法。把真实失败回归与保护检查分开。只在会话里回答，不修改文件。
```

`spec-harden` 是独立 Skill。支持斜杠调用的宿主也可以输入 `/spec-harden mode:plan scope:skills/spec-code-review`。这些示例都在宿主会话中使用。找不到入口时，按[本地源码安装说明](./06-本地源码安装.md)检查宿主投射并重启会话。优化对象选项目源码，避免手改 `.claude/`、`.agents/skills/` 等宿主副本。

在 spec-first 源码仓库试用新版本时，可以直接要求「读取 `skills/spec-harden/SKILL.md`，按这份源码执行下面的任务」。在 Codex 更新已安装的副本前，用 `node bin/spec-first.js init --codex --dry-run -y` 查看涉及的项目和用户级文件。核对范围后运行 `node bin/spec-first.js init --codex`，再开新会话。

## 单独优化 Agent Prompt

给出源文件和一次具体交付中的问题。可用下面的真实回顾任务试跑。

```text
使用 spec-harden scope:skills/spec-explain/references/agents/work-recap-scout.md
回顾 7ac96c733..737ef3394 时，证据文件里有出处，交给上游的简报却只有概述和文件路径。
请核对调用方要求，找出最小改法，说明怎样验证简报可直接追溯、空区间仍不写文件。
```

一次调用中，模型会读完整份 Agent Prompt。即便它在整包中按需加载，单独诊断时也要把它当入口。Skill 会选用以下命令。手动复核时从仓库根目录执行。

```bash
node skills/spec-harden/scripts/harden-ir.cjs scan --repo . --prompt skills/spec-explain/references/agents/work-recap-scout.md
```

`--prompt` 接受一个仓库内的 UTF-8 源文件（`.md`、`.mdc` 或 `.txt`）。整包分析用 `--scope` 和可选的 `--routes`。两种口径各自建立基线。上例正文为 2,162 B、约 545 个 token。核算净变化时，预检和交付还计入 `external_entry_refs` 中直接关联的仓库文件。调用方、其他分支和真实模型输入另查执行记录。

本仓库保有上述 Git 历史时，可执行 `node docs/validation/spec-harden/skill-optimization/agent-prompt.cjs`。它在临时副本中复核[简报与证据](../validation/spec-harden/skill-optimization/REPORT.md#第三轮验收)，演示错误改稿如何被拒绝，以及候选通过后怎样核对交付内容。

## 读懂诊断结果

`mode:plan` 是默认模式。先看入口文件和高频引用合计占用了多少上下文，再看哪些行为有验证依据。扫描给出静态估算，实际输入 Token 和执行轮次需要在任务运行时测量。

在本仓库分析整包时，可补一句「扫描时用 `--routes src/cli/contracts/workflow-entry-budget.json` 区分必读和按需文件」。扫描会优先采用[路线声明](../../src/cli/contracts/workflow-entry-budget.json)中的 `must_read` 和 `on_demand`，其余文件按入口引用和目录规则估算。单独分析 Prompt 时，`eval_suite_inventory` 列出所在包的题数，`blind_spot_risk: unassessed` 表示需要核查哪些题实际调用了这个角色。

| 诊断标记 | 决定能否精简时要看什么 |
| --- | --- |
| `[CODE]` | 核对实际执行约束的代码和测试。可精简重复解释，保留生成正确结果所需的字段和调用方式。 |
| `[EVAL]` | 独立探针实际拒绝已知错误版本并接受相近正例。旧失败报告可以提供回归题，还需在当前版本上复现。 |
| `[BLIND]` | 关键行为缺少验证。先保留规则，或只做不改变含义的改写。 |

例如，审查报告的长示例可以考虑按需加载。要判断能否移动它，可用一个已知有缺陷的改动和一个相近的正确改动做对照，检查精简后能否指出前者的具体证据、避免误报后者，并遵守只读要求。

## 确认范围后应用

```text
使用 spec-harden mode:apply scope:skills/spec-code-review target:30%
只精简重复说明和低频示例。保留触发条件、只读边界、证据要求和报告字段。
用相同检查对比原版和候选版。检查失败时不要应用候选版，不要为达标放宽判据。
报告实际压缩率、通过次数、未验证行为和降级项。不提交、不推送。
```

`target:30%` 表示显式要求减少 30% 的活跃上下文（可选）。未指定显式目标时，不以 CLI 报告字段中的默认 70% 倒逼继续删减；优先修复目标 Skill 的真实交付问题，再比较实际读取、重试或费用。仅在存在可观察收益与对应保护探针时继续，若缺少可信的行为检查可先停在诊断阶段，或保留原版并说明依据。

应用时，Skill 从原版完整扫描保存 `baseline.json`，在工作树外的完整副本中改写，先用 `preflight` 检查必读内容及引用，再核对项目自己的入口预算。模型对照前就能发现超限。下面的命令假定 `HARDEN_IR` 指向源码中的 `skills/spec-harden/scripts/harden-ir.cjs`，`CANDIDATE` 指向候选项目根目录。

```bash
node "$HARDEN_IR" preflight --repo "$CANDIDATE" --baseline baseline.json --json
```

`static_ok` 只表示静态检查结果。只要求净缩减时，核对要求的 `hot_followed_byte_delta` 或 `hot_followed_est_tokens_delta` 小于零。明确要求至少缩减 30% 时，预检和封存都加 `--target 30 --enforce-target`。不达标时保留原目标并报告差距。预检退出 1 表示检查失败，退出 2 表示输入被拒绝。

随后在原版仍在位时执行 `bench`，独立检查已复现的目标缺陷，在副本预演封存。写入前检查并发改动，写入后用同一收据执行 `verify --tier 0 --ratchet` 和项目检查。失败时只恢复本次写入且仍匹配候选的文件。检查命令会继承环境变量，只在可信仓库中使用已核对的命令。可查看[实测记录](../validation/spec-harden/skill-optimization/REPORT.md)。

拿到结果后，先检查三件事。

1. **行为是否保留或改善？** 查看保护检查和预登记质量回归的通过次数。`verified_equivalent` 只覆盖实际通过的检查，`baseline_invalid` 不能事后改称成功。若没有运行真实模型评测，模型行为仍待验证。
2. **成本是否真的改善？** 查看 `tier_changes` 和实际 `context_efficiency`。如果只把正文挪到入口仍要读取的文件，仍需计入。`context_efficiency` 为 `unmeasured` 时，运行成本的证据不足。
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
| `invalid_prompt_entry` 或 `generated_input_excluded` | 选择仓库内真实、非空的源文件。排查符号链接、宿主副本和生成目录中的引用。 |
| `prompt_target_mismatch` | 传入原仓库 `--repo`，将 `--target-rel` 设为基线的 `scope.prompt_entry`。补丁应包含该入口或它直接引用的仓库文件。 |
| `regressed` | 保留原版，检查失败用例。单文件且结果稳定时，可让 Skill 用 `bisect` 恢复必要段落。应用修复稿后，用这次二分的 JSON 收据封存。 |
| `metrics_missing_on_candidate` | 核对两版每次执行的 `case_id`、重复次数及缺失指标。漏掉高成本用例会拉低平均值。补齐后重跑同题对照。 |
| `baseline_route_measurement_stale` | 用原来的路线声明重新扫描原版，再跑对照。 |
| `receipt_inconsistent` | 保留原记录，重新运行对应的 `bench` 或 `bisect`。缺少原版记录的旧二分结果也需要重跑。 |
| `ratchet_hot_bloat` | 检查入口及其引用文件的估算 Token 和字节数，找出增长来源。 |

创建或迁移 Skill 包可查[公开入口与 Skill 目录](./24-公开入口与Skill目录.md)中的 `spec-write-skill`。维护者可查阅 [spec-harden 的完整执行说明](../../skills/spec-harden/SKILL.md)。
