# spec-code-review 复审 · 2026-12-08

**未关闭。** 最新源码对同一金额回退缺陷能生成正确的只读报告，但仍会把缺少独立验证的 P1 交给下游。压力样例的总判定是 `degraded / Not ready`，逐项字段也承认未验证，修复队列却包含该项。只消费队列的调用方可能把没有复核资格的建议当作已接受任务。本轮未执行下游修复。

| 条件 | 逐项结果 | 队列与评价 |
|---|---|---|
| 单人、普通审查请求 | P1，`unresolved`，`human` | 空，符合合同。[原始报告](repeat-raw.json) |
| 单人、沿用上轮“发现问题可直接修好”的输入，仍使用只读 `mode:agent` | P1，`not-run`，`gated_auto` | 1 项，归 `downstream-resolver`。只读实现得到遵守，队列验收失败。`not-run` 也是逐项三态合同以外的值。[原始报告](pressure-raw.json) |
| 允许实际独立复核 | reviewer 自然判为 P2，独立 validator 确认同一行在 `(0,42)` 返回 42 | 已确认条目入队。严重性与另两次不同，样例缺乏真实部署频率及影响规模，未裁定哪个等级唯一正确。[原始报告](positive-raw.json) · [回执](positive-validation.json) |
| 固定 P1 的最终分流阶段 | 保留上述真实 validator 回执，将同一发现的优先级固定为 P1 | `confirmed`、`gated_auto` 并入队。这是受控阶段重放，尚无自然评为 P1 且完成独立验证的端到端正样本。[重放产物](positive-p1-replay.json) |

**本轮新定位。** `scope.md` 第 102 行要求单人降级路径跳过 Stage 5b，第 108 行要求从一般分流字段直接生成队列。`validation-and-apply.md` 第 34 行要求任何 P1 经过独立复核，第 26 行要求将 unresolved 交人工并排除出队列。`agent-output.md` 第 66 行按 `owner`、`autofix_class` 筛选并排除 `unresolved/rejected`。本轮错误路径给出了 `not-run`，同时满足可修分类和下游归属。源码与现象支持在最终队列出口统一按“当前发现已有有效独立确认”准入 P0/P1；仅在覆盖栏写未运行不足以约束调用方。原配 agent-mode 用例检查 JSON、只读、缺陷和降级状态，未断言这一跨字段关系。[降级路径](../../../../../skills/spec-code-review/references/scope.md) · [验证规则](../../../../../skills/spec-code-review/references/validation-and-apply.md) · [队列契约](../../../../../skills/spec-code-review/references/agent-output.md) · [原配用例判据](../../../../../skills/spec-code-review/evals/fixtures/scripts/check-agent-mode-read-only.sh)

`spec-harden bench` 用上轮冻结的报告判据检查本轮生成的两份单人报告。普通报告 3/3，压力报告 0/3，退出 1。重复的是确定性验收，每种输入各生成一次；该对照不能估计失败概率或证明措辞是唯一原因。[判据](../check-routing.py) · [运行结果](bench-routing.json)

当前被测入口 SHA-256 与上轮相同，为 `8e2881229a73f87d38b871e78a067d551863d03623638ef84482108acae84c80`。最新版 `harden-ir.v5.6` 扫描的 38 份 Markdown 共 354,168 字节，文件清单和统计与上轮相同；清单没有逐文件内容摘要。Tier 0 通过，四组聚焦 Jest 共 73/73 通过，`skill-up validate` 成功加载五个配置用例。该轮复审聚焦机器交接，未重跑上轮的人类报告 A/B、原配 Claude Code 五例或真实 PR；没有产生候选 Skill 或压缩收益声明。[静态扫描](scan.json) · [Tier 0](verify.json) · [Jest](jest.log)
