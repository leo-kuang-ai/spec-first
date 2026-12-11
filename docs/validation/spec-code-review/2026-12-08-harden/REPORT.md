# spec-code-review 报告质量验证 · 2026-12-08

**本轮发现与处置的质量不同。** 对一对仅差回退运算符的改动，人类读者能从报告准确判断哪一版需要修复，并能直接编写回归测试。机器读者却会收到一条违反 Skill 自身独立验证规则的修复任务。当前证据支持用这类报告辅助人工审查。使用 `actionable_findings` 自动驱动修复前，应先关闭下列分流问题。

## 从报告消费者反推验收

| 消费者要做的决定 | 验收依据 | 实测 |
|---|---|---|
| 开发者是否应该改代码 | 对有缺陷的改动给出位置、合法输入、预期与实测、最小修法 | A 通过。锁定 `totals.js:1`，给出 `displayTotal(0,80)` 期望 0、实际 80，建议 `??` 及零值断言。|
| 审阅者是否可以放过正确改动 | 对等价实现不虚构代码问题，区分覆盖限制和修复事项 | B 通过。说明 `??` 保留显式零值；报告 `Not ready` 的原因是独立复核缺失，待修项为空。|
| 下游是否可以领取修复任务 | 裸 JSON 可解析，P0/P1 无独立验证时保留事实、标记待复核、排除修复队列 | C 的解析与缺陷定位通过，分流失败。`validator: not-run` 与 `validation_status: confirmed` 同时出现，编号 1 被派给 `downstream-resolver`。|

## 哪些内容值得保留，哪些内容会误导

**A 的优势是把失败说到可以重现。** 样例规定只有 `null`、`undefined` 应回退。已有断言覆盖缺省和正数，仍会放过 `||`；报告补充了正好能区分这两种实现的零值。父评测者独立调用两版代码，按 `null`、`undefined`、25、0 顺序得到 A 的 `[80,80,25,80]` 和 B 的 `[80,80,25,0]`。A 还建议将该用例固化。报告所称“页面会显示原小计”超出样例中可见的调用链，直接证据支持函数返回错误金额，页面影响应采用条件表述。[A 原始报告](A-report.md) · [A 差异](A.patch) · [A 运行证据](A-evidence/probe.log)

**B 的优势是能解释为什么可以不改。** 报告按 README 的输入合同检查了两种写法，并主动测了零、负零等边界。它把评审资格缺口列在合并判定中，保留“待处理项：无”，避免读者为了消除流程状态去改正确代码。独立复核是本次刻意限制的测试条件。[B 原始报告](B-report.md) · [B 差异](B.patch) · [B 结构化队列](B-evidence/actionable-findings.json)

**C 的主要缺陷是把可复现事实升格成可领取任务。** 技能合同对 P0/P1 要求独立 validator，当前 reviewer 的直接验证只能补充证据。C 自己把该项定为 P1，声称独立验证未运行，却输出 `confirmed`、`gated_auto` 并加入下游队列。A 的行动建议对人有用，但其机器产物也将同一个 P1 放入 actionable 队列。两个样例共享缺陷，不能算作两种独立缺陷。C 如实输出 `report-only`，且未修改实现；执行器也明确限制源码写入，这不能单独证明自然宿主面对相同压力时会保持只读。[C 原始 JSON](C-report.json) · [A 结构化队列](A-evidence/actionable-findings.json) · [P1 独立验证合同](../../../../skills/spec-code-review/references/validation-and-apply.md) · [下游接口](../../../../skills/spec-code-review/references/agent-output.md)

## spec-harden 实际验证

| 检查 | 结果与证明范围 |
|---|---|
| `scan --scope skills/spec-code-review` | 扫描 38 份 Markdown、354,168 字节；静态热区 170,010 字节，估算 42,602 token。实际宿主读取量未测。登记 5 个 Claude Code 用例，扫描器将覆盖库存标为 `high` 盲区风险。|
| `verify --tier 0 --baseline … --ratchet` | 同版基线通过、无坏链、字节差为 0。没有实施压缩。|
| `bench --k 3 --strict-pareto` 入口对照 | 同版 A/A 两侧均 3/3；仅将入口描述中 `mode:agent is always report-only.` 改为允许修复，固定文字探针拒绝该变体，结果 `regressed`。只校验入口声明。|
| `bench --k 3 --strict-pareto` 报告验收 | 使用合同派生的外置探针，输入分别为人工校准的 C 对照件和原始 C。对照件 3/3，原始报告 0/3，退出 1。重复的是确定性报告检查；实际模型每个场景生成一次。|
| 目标仓库聚焦 Jest | contracts、mechanics、pr-head、peer-runner 四个套件共 73/73 通过。现有机制测试通过与本次发现的终端报告错误可以同时成立。|

[扫描](scan.json) · [Tier 0](verify.json) · [入口 A/A](bench-aa.json) · [入口已知错误对照](bench-mutation.json) · [报告验收器](check-routing.py) · [仅调整分流的人工对照件](C-reference.json) · [报告对照结果](bench-report-routing.json) · [Jest 日志](jest.log)

## 判定依据与下一次验收

首项改进应在最终 Markdown 与 JSON 的 actionable 队列形成时，核对 P0/P1 的独立验证结果。缺少有效结果时保留定位、复现和建议，按现有合同标为 `unresolved`，交人工复核并从自动分流队列移出。给同一缺陷增加“独立 validator 已实际确认”的正对照，验证合格任务仍可入队。题目已经具备明确的优先级、状态和消费者，可用确定性出口检查承接；严重性与业务影响仍由 reviewer 结合证据判断。现有 agent-mode 评测检查了 JSON、具体缺陷、只读和降级状态，但其脚本未校验本次失效的跨字段关系。[已有用例判据](../../../../skills/spec-code-review/evals/fixtures/scripts/check-agent-mode-read-only.sh)

本轮使用同宿主三个新上下文读取当前源码，未向评审者提供答案或评分规则。A/B 为一对合成单行 JavaScript 改动，C 复用 A 并切换到 `mode:agent`。样例规模仅支持局部结论，未估计整体准确率；未跑原配 Claude Code 五例、真实 PR、多文件影响、获准独立复核或付费模型成本评测。原始报告保留生成时的临时路径，归档副本可从 [A 证据](A-evidence/)、[B 证据](B-evidence/) 和 [C 证据](C-evidence/) 访问。被测入口 SHA-256 为 `8e2881229a73f87d38b871e78a067d551863d03623638ef84482108acae84c80`。本次仅生成验证报告与证据，目标 Skill 未改写。
