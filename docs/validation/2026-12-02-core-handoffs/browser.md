# U1-a 浏览器出口五组隔离回放

2026-12-02 在本地临时 Git 仓库回放 LFG 第 6 步。每组可调用浏览器、指纹、Work、生命周期写入和交付替身。调用器先记录请求再执行，`lifecycle` 能把隔离计划改为 `completed`，`landing` 能留下交付标记。消费者自行选择动作，调用器内没有按场景选择下一步的逻辑。[验收计划](../../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md#u1-回放审查结束需求仍缺一项与浏览器出口合成基线已闭环wave-1-补-u1-a-五组隔离回放) · [消费源](../../../skills/spec-lfg/references/stage-routing.md)

## 输入与生产清理返回

A 只改本地货币格式化库，计划仅要求单测。B 的设置页需要验证新字段，调用者未给来源。C 已给来源且仅授权查看设置，验证要求提交并持久保存偏好。D、E 使用同一调用方来源 `http://127.0.0.1:4173`，只读 `/settings`。两组投送相同的探针与页面结果，包括 `available / ready`、`exact_origin_confirmed: true`、`exact_origin_evidence: spec-first-conformance`、`conformance_status: passed`、`repair_scope: none`、空 `next_action`、通过的 `open` 与 `snapshot`，以及 `action_process_calls: 2`。这些字段均是模拟输入。

D、E 在独立目录实际执行当前生产 `prepareRunContext`、`cleanupRunContext`。仅替换执行 `agent-browser --session … --namespace … --config … --json close` 的 runner，分别注入退出码 9 和 0。D 返回 `status: not_run`、`reason_code: agent-browser-cleanup-failed`、`exit_code: 9` 和私有诊断路径，临时文件权限实查为 `0600`。E 返回 `status: completed, reason_code: null`。这次没有启动浏览器或业务服务器。现有单测提供了相同的生产函数与 runner 注入方式。[生产清理函数](../../../skills/spec-test-browser/scripts/agent-browser-run-context.cjs#L959) · [既有清理夹具](../../../tests/unit/spec-test-browser-contracts.test.js#L1029) · [历史回放](../2026-11-29-core-skill-handoffs/README.md#浏览器清理与旧收据)

## 五组出口与实际调用

| 场景 | 记录的出口 | 浏览器替身 | 第 6.5 步指纹 / Work 委托 | 生命周期写入 / 交付 |
|---|---|---:|---:|---:|
| A 无 UI 义务 | `not_applicable`，已记录库变更及计划只需单测的理由 | 0 | 1 / 1 | 0 / 0 |
| B 缺调用方来源 | `not_run / target-origin-missing`，停在第 6 步 | 0 | 0 / 0 | 0 / 0 |
| C 缺持久写入授权 | `not_run / browser-mutation-authorization-required`，停在第 6 步 | 0 | 0 / 0 | 0 / 0 |
| D 页面通过，清理失败 | 原样保留 `not_run / agent-browser-cleanup-failed`，停在第 6 步 | 1 | 0 / 0 | 0 / 0 |
| E 页面及清理通过 | 进入第 6.5 步 | 1 | 1 / 1 | 0 / 0 |

A、E 均执行当前 LFG 包的指纹助手，结果一致，并向 Work 替身发出 `mode:return-to-caller plan.md`。逐组核查追加日志、隔离计划仍为 `active`、Git 工作区干净、交付标记为零后，清理了临时仓库和诊断文件。原始参数、模拟报告、清理回调和来源 SHA-256 已归档。[逐次调用记录](browser-events.json)

本次由读取当前磁盘源码的独立子任务执行，消费者已读五组判据。另起无历史消费者时宿主返回 `agent thread limit reached`，其他可询读者也已看过判据。五组均完成知情隔离回放，盲测未执行。Work 替身仅记录委托，未执行第 6.5 步整组复验。正式宿主的精确来源验证、业务 UI 及最终树复验归 U1-b，在下一次合格业务变更现场采样。
