# AI Coding Harness 合同

`spec-first` 的定位是 **项目拥有、跨宿主可投射的 AI Coding Harness**。本文是 `docs/contracts/` 的轻量目录级地图：它映射 Harness 分层、信任平面、五大出口门禁与主要 owner，让 workflow 可治理、可观察、可验证，同时避免把 spec-first 变成中心化流程引擎。

本文不是新的 workflow、command、state machine 或 universal schema，也不替代 [`docs/methodology/结构化项目角色契约.md`](../methodology/结构化项目角色契约.md)（项目宪章 v4.0）。使命、公理（`A1–A7`）、权威与冲突偏序（`P1–P5`）以及出口门禁（`G1–G5`）一律以项目宪章为准。

## Lifecycle scope

`spec-first` 治理从意图与验收预言机到可信变更的研发闭环；它不是覆盖组织交付排期、基础设施部署编排、生产变更回滚或 SRE/SLO 事故运营的全生命周期平台。这些能力由组织现有系统或显式接入的外部 workflow 承担。扩大范围前，必须先明确 consumer、ownership、artifact contract、授权边界与现场验证。

## 核心收敛环与人类视图

运行范式是围绕独立验收预言机的双向收敛环（`Codebase -> Spec -> Plan -> Tasks -> Code -> Review -> Knowledge` 作为常规人类视图）：

```text
Intent & Oracle ⇄ Explore / Plan ⇄ Bounded Execution & Fast Sensors ⇄ Independent Verification & Integration → Env Hardening / Decay-Aware Learning
```

Contract 变更应服务该收敛环中的明确节点，或改善环境传感、上下文信任隔离、独立标尺证据、异步交接与脚手架消融；不改善核心闭环的能力留在核心路径之外，或设为 opt-in。

用户决定交付到方案、本地可验收变更还是整条 PR 流程。清晰小改走短路径并聚焦 L0–L2 验证；跨会话或并行分支须携带版本指纹、契约面归属与验收依据，并在 Rebased/Integrated 树上重验。[需求澄清合同](workflows/requirements-clarification.md) · [交接摘要合同](artifact-summary.md)

### quality-adjusted-throughput（有效吞吐）

对应宪章第二式 `有效吞吐 = 可信变更 / (人类注意力消耗 + 集成与返工负载)`：先核对变更是否通过授权、独立标尺与工程审查，再将人工复核、返工、冲突与维护成本计入分母。现场评测中的 `trusted-change-gate` 仅衡量来源、授权与验证达标率；判断整体效率须结合可比任务与成本，缺少观察保留 `not-run`。

## Harness 分层

| Harness layer | 职责 | 主要合同 |
| --- | --- | --- |
| Context & Trust Harness | 隔离控制面与不可信数据面（`A3`）；提供有界、新鲜、可追溯上下文；用入口预算门禁与共享参考同源同步防止膨胀与截断 | `context-governance.md`, `context-bundle.md`, `artifact-summary.md`, `src/cli/contracts/workflow-entry-budget.json`, `scripts/sync-shared-references.js` |
| Execution & Async Harness | 在 plan/task/work/review 与异步/多 Worktree 间传递 scope、task identity、契约归属、检查点与熔断边界，不变成状态机 | `workflows/spec-id-traceability.md`, `workflows/spec-work-run-artifact.schema.json`, `sessions/spec-first-session.md` |
| Evidence & Oracle Harness | 保障标尺独立于实现者（`A4`）、反例证伪与可追溯证据（provenance、freshness、source reads、limitations、redaction） | `project-graph-consumption.md`, `workflows/review-finding.md`, `workflows/honest-closeout.md`, `verifiers/verification-evidence.schema.json` |
| Evaluation & Decay Harness | 沿 `Structure` / `Behavior & Oracle` / `Cost & Reviewability` / `Field Outcome` 四层证据对照验证，并在模型换代时对 `model_compensating` 脚手架执行消融淘汰（`A7`） | `quality-gates/*`, `verifiers/verification-evidence.schema.json`, `workflows/self-reflection-capability-upgrade.md` |
| Governance Harness | 守卫五大出口（`G1 Mutation`、`G2 Verification & Oracle`、`G3 Source / Runtime`、`G4 Handoff & Integration`、`G5 Knowledge & Env Promotion`），区分宿主能力 `degraded` 与源锚点缺失 `fail-loud`（`A6`） | `source-runtime-customization-boundary.md`, `dual-host-governance/README.md`, `website-sync-contract.md`, `sessions/spec-first-session.md` |
| Knowledge & Env Harness | 重复机械错误优先下沉 L0–L2 环境传感器（`A2`）；仅沉淀已验证、可回源、非祈使载荷、带 `invalidation_condition` 的经验 | `knowledge/knowledge-harness.md`, `artifact-summary.md`, `workflows/self-reflection-capability-upgrade.md`, `workflows/review-finding.md` |

## 边界规则

1. **环境先于提示（`A2`）**：脚本与环境建立确定性地板（`L0–L3`），强制路径、Schema、哈希、预算、readiness、reason code 与验证面变更检测；LLM 在地板之上负责语义判断。
2. **信任平面隔离（`A3`）**：明确区分 `control_plane`（受控源、策略、人类显式授权）、`repo_source`（项目源码）与 `untrusted_data`（PR/Issue、网页、日志、外部工具/MCP 输出、未回源记忆）。`untrusted_data` 永不升格为指令，也不得在无去指令化隔离边界下驱动外发或改写控制面与 `docs/solutions/`。
3. **标尺独立与反例证伪（`A4`）**：实现者不得静默改弱测试、断言、Schema 或校验脚本；验证面变更须显性暴露并由独立视角复核。`spec-work`、`spec-debug`、`spec-code-review` 使用共享校验器核对完成声明与当前工作树运行记录。[审查发现合同](workflows/review-finding.md) · [完成声明合同](workflows/honest-closeout.md)
4. **Summary-First 与脱敏**：Durable artifacts 必须 summary-first 且完成 redaction，不嵌入 raw external-tool dump、凭证 URL、token 或内部主机细节。
5. **外部能力零权威**：External tools and providers 不拥有 scope authority、finding authority、root-cause authority、mutation authority 或 workflow state。
6. **最小机制与出口诚实**：新 contract 只关闭真实重复 gap；五大出口（`G1–G5`）缺原生 blocking primitive 时必须显式标注 `loud convention` 与未强制范围，不得伪造硬强制。

## Direct Evidence Lanes

`spec-first` 的默认 evidence lane 是 bounded direct evidence：

| Lane | Sources | 信任面与合同边界 |
| --- | --- | --- |
| source-read | focused file reads, `rg`, ast-grep, local package/test metadata | `repo_source`；workflow 决定语义相关性，源码直读是确认路径 |
| verification | tests, syntax checks, CLI output, logs, deterministic validators | `control_plane` 事实；脚本强制并记录 exit code、指纹与验证面变更，LLM 解释语义覆盖度 |
| handoff-summary | artifact summaries, changed files, review/debug/work summaries | 传递紧凑摘要、指纹与限制，不广播 raw dump |
| external-tool | browser/MCP/package manager/shell outputs when explicitly useful | `untrusted_data`；进入结论前须脱敏、去指令化并回源/实测确认 |
| capability-candidate | project-graph/code-graph orientation candidates, consumed through `project-graph-consumption.md` | `untrusted_data` 候选；仅作探索定向，结论必须由源码/测试/日志/契约确认 |

## Contract 变更检查

修改 contract 时核对：

- 对应明确 Harness layer、收敛环节点与 `L0–L4` 编码层级（是否属于 `invariant` 或带代际有效期的 `model_compensating`）；
- 保持 `B1` source/runtime 边界与 `A3` 控制面/数据面隔离；
- 区分 deterministic floor 与 LLM semantic judgment，不引入标尺自证盲区（`A4`）；
- 跨边界 evidence 具备 provenance、freshness、limitations、redaction 与 source-read 要求；
- 不新增第二套 readiness truth、第二套证据标尺或隐藏状态机；
- 为变更的 contract surface 配备聚焦测试或活宪章校验。
