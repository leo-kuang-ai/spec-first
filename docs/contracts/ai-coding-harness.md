# AI Coding Harness 合同

`spec-first` 的定位是 **AI Coding Harness for spec-driven software engineering**。本文是 `docs/contracts/` 的轻量目录级地图：它命名 Harness 分层、主要 owner 和边界规则，让 workflow 可治理、可观察、可验证，同时避免把 spec-first 变成中心化流程引擎。

本文不是新的 workflow、command、state machine、universal schema，也不替代 `docs/methodology/结构化项目角色契约.md`。角色契约仍是系统演化判断基线；本文只映射实现、审查和后续 contract 变更需要遵守的 durable contract surface。

## Lifecycle scope

`spec-first` 当前属于 **AI-enhanced SDLC / SDD workflow harness**。它以需求到可信变更为核心，覆盖意图、规格、计划、任务、代码、审查和知识沉淀；它不是完整的 AI-DLC 生命周期平台。

当前核心链路不承诺统一负责：

- 团队组建、跨团队交付治理和发布排期；
- 基础设施部署编排、生产环境变更和回滚；
- SLO、错误预算、事故响应和持续运营反馈。

这些能力可以由现有 DevOps / SRE / 产品系统或显式接入的外部 workflow 承担。新增能力若要扩大到这些范围，必须先有明确 consumer、ownership、artifact contract、授权边界和现场验证，不得仅通过改名把 supporting workflow 描述成完整 AI-DLC。

## 核心链路

```text
Codebase -> Spec -> Plan -> Tasks -> Code -> Review -> Knowledge
```

Contract 变更应服务这条链路中的某个节点，或让上下文、证据、执行交接、评估、治理、知识复用更可重复。如果某个 contract 不改善这条链路，应留在核心路径之外，或设计成 opt-in / session-local capability。

用户决定交付到方案、本地可验收变更还是整条 PR 流程。模型在委托范围内选择工程方法。清晰小改可直接验证一个可观察行为。跨会话的变更则要让接手者从项目产物找回已定行为、关键取舍、依赖和验收依据。[需求澄清合同](workflows/requirements-clarification.md) · [交接摘要合同](artifact-summary.md)

### quality-adjusted-throughput

在约定的观察期内，先核对哪些变更满足承诺的行为、授权、工程审查与必要验证，再结合用时、人工复核、返工、回滚与维护成本判断交付效率。现场评测中的 `trusted-change-gate` 统计符合条件的运行中有多少满足预先声明的来源、授权和验证要求。这个比例只衡量这些要求的达成情况。判断是否提升整体效率还要比较可比任务及其成本，缺少观察时保留 `not-run`。

## Harness 分层

| Harness layer | 职责 | 主要合同 |
| --- | --- | --- |
| Context Harness | 给 LLM 有界、相关、可追溯的上下文；用入口与必读路线预算门禁及共享参考同源同步防止膨胀与静默截断，不广播整个 repo、generated runtime、raw MCP dump 或长 artifact | `context-governance.md`, `context-bundle.md`, `artifact-summary.md`, `src/cli/contracts/workflow-entry-budget.json`, `scripts/sync-shared-references.js` |
| Execution Harness | 在 plan/task/work/review 间传递 scope、task identity、repo scope 和 handoff evidence，但不变成状态机 | `workflows/spec-id-traceability.md`, `workflows/spec-work-run-artifact.schema.json` |
| Evidence Harness | 保留 provenance、freshness、source reads、limitations、redaction，让结论可质疑、可验证 | `project-graph-consumption.md`, `workflows/review-finding.md`, `verifiers/verification-evidence.schema.json` |
| Evaluation Harness | 用聚焦检查、advisory quality gate、Before-vs-After 正负例双轨 A/B 对照（Recall × Precision × Cost）与 decision-linked metrics 记录系统是否真的变好，而不是只看使用次数 | `quality-gates/*`, `verifiers/verification-evidence.schema.json`, `workflows/self-reflection-capability-upgrade.md` |
| Governance Harness | 明确 source/runtime/provider 边界、host delivery（含 fail-loud 投射锚点守卫）、mutation gate、发布连续性、并发和 freshness refresh owner | `source-runtime-customization-boundary.md`, `dual-host-governance/README.md`, `website-sync-contract.md`, `sessions/spec-first-session.md` |
| Knowledge Harness | 只沉淀已验证、可复用的经验，并让它们可发现；不要求每个 workflow 预读知识库 | `knowledge/knowledge-harness.md`, `artifact-summary.md`, `workflows/self-reflection-capability-upgrade.md`, `workflows/review-finding.md` |

## 边界规则

1. Scripts enforce deterministic invariants and prepare deterministic facts：路径、schema validity、hash、readiness、budget、reason code、artifact refs 和 raw-log refs；可机械判定的不变量不通过即 fail closed。
2. 模型在用户授权范围内解释需求，选择架构与任务顺序，并判断证据能否支持发现、根因与完成声明。产品的预期行为来自已确认的需求，实际行为由对应版本的实现与运行结果说明，尚待决定的规则由有权的负责人裁决。
3. External-tool evidence 在 source、test、log、schema、contract 或用户确认前都是 advisory。
4. Durable artifacts 必须 summary-first 且完成 redaction。Raw external-tool output、raw diff hunks、credentialed URLs、tokens、internal hostnames 和完整 private process / route dumps 不进入 durable docs。
5. External tools and providers do not own scope authority, finding authority, root-cause authority, mutation authority, or workflow state.
6. 新 contract 应只增加能关闭重复 handoff、evidence 或 governance gap 的最小 durable mechanism。

审查分别核对约定的行为能否从接口或使用者可观察的结果得到验证，以及实现是否符合项目的工程约束。交付结论说明覆盖的要求、证据所对应的版本和仍有疑问之处。`spec-work`、`spec-debug`、`spec-code-review` 可使用已有校验器核对完成声明与实际运行记录的关联。[审查发现合同](workflows/review-finding.md) · [完成声明合同](workflows/honest-closeout.md)

## Direct Evidence Lanes

spec-first 的默认 evidence lane 是 bounded direct evidence：

| Lane | Sources | 合同边界 |
| --- | --- | --- |
| source-read | focused file reads, `rg`, ast-grep, local package/test metadata | workflow skills decide semantic relevance; source reads remain the confirmation path |
| verification | tests, syntax checks, CLI output, logs, deterministic validators | scripts enforce/record facts and exit codes; LLMs explain whether they satisfy the task |
| handoff-summary | artifact summaries, changed files, review/debug/work summaries | pass compact evidence and limitations; do not broadcast raw dumps |
| external-tool | browser/MCP/package manager/shell outputs when explicitly useful | untrusted until validated, bounded, summarized, and confirmed against source/test/log evidence when material |
| capability-candidate | project-graph/code-graph orientation candidates, consumed through `project-graph-consumption.md` | candidate-only; exploration can guide reads, conclusion claims require source/test/log/doc confirmation |

## Contract 变更检查

修改 contract 时检查：

- 是否服务明确 Harness layer 和核心链路；
- 是否保持 source-of-truth 与 generated runtime 边界；
- 是否区分 deterministic invariants / deterministic facts 和 LLM semantic adequacy judgment；
- evidence 跨 workflow 边界时，是否记录 provenance、freshness、limitations、redaction 和 source-read requirements；
- 是否避免新增第二套 readiness truth、第二套 evidence enum、隐藏 workflow state 或宽泛 external-tool platform；
- 是否为变更的 contract surface 提供聚焦测试或 source check。
