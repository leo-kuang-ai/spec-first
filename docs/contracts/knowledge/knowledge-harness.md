# Knowledge Harness 合同

`knowledge-harness.md` 是 spec-first Knowledge Harness 的轻量地图。它把 SCALE 集成父方案 §5.3 的六层知识闭环内化为 file-first、summary-first、recall-as-advisory 的合同边界。它不是新的 workflow、状态机、知识引擎、schema 总线或外部 memory 平台。

## 目标

- 让 `Codebase -> Spec -> Plan -> Tasks -> Code -> Review -> Knowledge` 的最后一环可发现、可回源、可失效。
- 把 context budget、artifact summary、docs/solutions recall 和 verified promotion 放到明确的 source/runtime/provider 边界内。
- 保持 scripts enforce deterministic invariants、scripts prepare facts、LLM workflows decide semantic adequacy above that floor：脚本强制可机械判定的不变量并准备路径、budget、reason code 和校验事实；LLM 判断是否相关、是否需展开、是否可确认。

## 非目标

- 不引入向量库、SQLite 或外部 memory 平台作为默认 source truth。
- 不把 `docs/solutions/` recall 当作 confirmed truth。
- 不新建 `docs/contracts/knowledge/solution-promotion.md` 或 `docs/contracts/knowledge/solution-promotion.schema.json`；`docs/solutions/` frontmatter 的 canonical 合同仍是 `skills/spec-compound/references/schema.yaml`。
- 不让 promotion gate 充当反注入防御。promotion gate 的定位是噪声/质量控制，不是反注入防御。

## 六层 Map

| Layer | 职责 | 可用 skill / artifact | v1.15 状态 | 边界 |
| --- | --- | --- | --- | --- |
| L1 Project Context | 保留项目角色、source/runtime 边界、host 指令和需求上下文 | `docs/methodology/结构化项目角色契约.md`, `AGENTS.md`, `CLAUDE.md`, `spec-prd` | L1 已由现有 `spec-prd`/host docs 覆盖 | host docs 是 source 指令，不是 workflow 状态 |
| L2 Context Budget | 用最小高信号 token 集传递上游 artifact、相关路径和验证路径 | `context-bundle.v1`, `artifact-summary.v1`, `spec-plan`, `spec-work`, `spec-code-review` | L2 是 v1.15 completion gate | context budget 复用 `related_paths` / `evidence_paths` / `excluded_context` / `budget_used`，不新增 included/omitted 字段 |
| L3 Code Intelligence | 帮助定位影响面、调用链和候选测试 | external providers, direct `rg`, ast-grep | L3 归 v1.16 capability-aware 协同 | provider 只提供 advisory navigation，不拥有 scope/finding/root-cause authority |
| L4 Memory / Prior Decisions | 从 `docs/solutions/` 召回历史经验和已拒绝方案 | `spec-plan`, `spec-debug`, `spec-learnings-researcher`, `docs/solutions/**` | L4 是 v1.15 completion gate | recall 命中是 advisory candidate，必须回源到 source/test/doc 确认后才可升为 confirmed |
| L5 Skill / Tool Capability | 提醒当前任务可用的 skill、MCP、CLI 和 degraded capability | `tool-facts`, runtime capabilities, skills registry | L5 是 advisory follow-up | setup facts 不替代语义判断；无干净 consumer gate 时不计入 v1.15 completion |
| L6 Evidence / Promotion | 只把已验证、可复用、可失效的经验沉淀进 durable store | `spec-compound`, `spec-compound-refresh`, `skills/spec-compound/references/schema.yaml` | L6 是 v1.15 completion gate | 未验证经验不进 durable knowledge；legacy docs 可 recall 但保持 advisory |

L2/L4/L6 是 v1.15 completion gate。L5 是 advisory follow-up。L1 已覆盖，L3 延后到 v1.16。

## Summary-First Handoff

`artifact-summary.v1` 是 workflow handoff 的默认入口。Producer 应先输出 goal、scope、non-goals、key conclusions、changed facts、evidence paths、limitations 和 `full_artifact_read_triggers`；consumer 先读 summary 和精确 path，只有 trigger 命中时才展开 full artifact。

可断言信号：

- `summary_missing`：上游没有可消费 summary，consumer 必须记录这个信号，并读取最小 explicit path。
- `full_artifact_read_reason`：consumer 展开完整 artifact 时必须记录触发原因，原因必须对应 `full_artifact_read_triggers`。

Expand-on-trigger 条件：

- summary 缺少下游所需的 requirement/task/finding/evidence detail。
- reviewer 需要精确 prose 或 line reference 才能形成 finding。
- 互依赖任务的下游输入依赖上游具体实现细节，而不是只依赖上游结论。

Context budget accounting 复用 `context-bundle.v1`：included 语义映射到 `related_paths` / `evidence_paths`，omitted 语义映射到 `excluded_context` 及其 `reason_code` / `reason`，budget 映射到 `budget` / `budget_used`。不新增 bundle schema 字段。

## Recall Trust Boundary

`docs/solutions/**` recall 只产生 advisory candidate。Consumer 必须把 recall 命中当成候选线索，回到 learning frontmatter 的 `source_refs` 或 evidence summary 的 `source_reads_required`，用当前 source/test/doc、确定性校验或人工 reviewer 确认后，才能把结论升为 confirmed。

这条边界复用 `provider_untrusted` advisory 语义，不新建第二套 evidence enum。回源过程不依赖模型自评；LLM 可以判断要读哪些源、比较是否仍适用，但 confirmed 依据必须来自 source/test/doc、验证命令、review finding 或人工确认。

现有缺少 promotion exit 字段的 solution 是 `legacy_unstructured_advisory`：可以被 recall，但不能因存在于 durable store 就被视为 verified structured knowledge。只有在文档被 materially rewritten 或 replacement 时，才最小回填非空 `invalidation_condition` 和 `source_refs` 并重新通过 promotion gate；untouched legacy learning 不做批量迁移。

判断一条经验是否在后续任务中发挥作用，查看使用者根据它采取的动作及可核对的结果。例如，某次修复发现，撤销请求虽返回过期错误却恢复了对象。接手同类任务的人据此补上“拒绝后对象仍处于删除状态”的接口断言，并留下测试结果。如果业务已经允许到期后恢复，接手者也可以根据 `invalidation_condition` 跳过旧结论，并指向新的行为约定。引用次数只说明经验被找到。要判断它是否节省返工，还需要可比的现场记录。

## Promotion Boundary

新的或 materially rewritten `docs/solutions/**` learning 必须走 `skills/spec-compound/references/schema.yaml` 的 `promotion_required_fields`：`source_refs` 是 recall 回源抓手，`invalidation_condition` 是失效边界。`spec-compound` Full、Lightweight 与 `spec-compound-refresh` Replace / Consolidate material rewrite 均消费同一合同。

Promotion gate 的最小机制是 candidate -> review -> promote。Candidate 必须先留在 owner-private scratch，最终 `docs/solutions/**` 路径在机械校验、可选候选稿复核和语义 promotion decision 完成前保持不变；批准后才通过同目录临时文件与原子 rename 逐目标发布。更新既有 learning 时还必须绑定原文件的 existence/SHA-256，发布前发生漂移就重新生成和审查，不能覆盖并发新事实。每个目标替换可原子化，但同时更新 learning 与 `CONCEPTS.md` 不是跨文件事务：必须先准备全部临时文件，先发布可选 vocabulary、最后发布主 learning；中途失败要报告精确 partial publication，保持 run incomplete，不得声称整体原子或 `Documentation complete`。只有 verified learning 进入 durable store；未验证的 session notes、raw tool output、raw diff hunks 或未确认 recall 不写入 `docs/solutions/**`。

此 gate 分成确定性地板与语义判断两层：producer 必须先对 owner-private candidate 运行 `validate-frontmatter.py --promotion <candidate-path>`；脚本除 parser safety 外，只机械检查字段存在、顶层类型形态、非空与重复键，缺任一字段时拒绝 promotion。引用是否可信、是否足以回源，以及失效条件是否语义充分，仍由 LLM / human 判断。默认 validator 模式继续只做 parser safety，避免 untouched legacy learning 被迫批量迁移。

Full、Headless 和 Lightweight 都遵循上述 publication boundary；它们的差别是研究和语义复核强度，不是 promotion gate 强度。Lightweight 仅适用于 low-risk、bounded、source-grounded 且已有验证证据的 learning；上下文压力本身不能覆盖这四项。错误结论可能实质削弱 security/authorization、data integrity、migration/release safety、privacy/compliance 或 irreversible mutation 边界时，必须进入 Full；剩余上下文不足则 handoff 或 `Documentation skipped`，不得降级写入 durable knowledge。

独立 semantic reviewer 不是所有普通 learning 的普遍硬要求：有明确 dispatch authorization/capability 时可作为高风险复核增强；否则 Full/Headless 使用同一 validator prompt inline 并标记非独立，Lightweight 由 orchestrator 作显式语义 promotion decision。无论哪种路径，脚本都不判断问题是否真的解决、引用是否相关或 learning 是否值得复用；只有语义判断通过后才能发布。

Refresh 的本地执行引用为 `skills/spec-compound-refresh/references/publication.md`：Replace、Consolidate、Split 及实质性缩写均先准备私有候选，连同入链、目录和词汇变更验证后再发布；同路径 Replace 不删除存续路径，异路径删除必须等待 successor 与引用迁移验证。工具提供 hash、路径、校验及实际写入事实，LLM 裁决指导是否仍有效与内容是否可恢复；当前没有独立事务式 runtime gate，不把 hash 复查表述为并发锁或跨文件原子保证。普通 refresh 不因实现偏离就改写仍有独立证据支持的规范；可选 worth audit 要逐 claim 给出存续材料的原文证据，并按实际授权决定是否删减，非交互模式仅建议 worth-based 操作。

## Open Questions / Resolved

- OQ-1 summary-first expand-on-trigger：使用语义触发而不是行数阈值。summary 缺少下游所需的 requirement/task/finding/evidence detail、reviewer 需要精确 prose/line reference、或互依赖任务需要具体实现细节时，consumer 展开 full artifact 并记录 `full_artifact_read_reason`。
- OQ-2 file-first 转 hybrid 信号：v1.15 不实现 hybrid。当前规模远低于需要索引平台的量级；当 grep 召回精度持续下降、单关键词命中过多需多轮过滤，或语义近但用词不同的 recall miss 反复发生时，再评估 hybrid。不得声称 embeddings 已过时。
- OQ-3 recall 回源操作化：recall 命中标 advisory candidate，consumer 使用 `source_refs` / `source_reads_required` 回源到权威 source/test/doc 或人工 reviewer，不依赖模型自评。
- OQ-4 promotion gate 最小机制：结构化 frontmatter + verified gate。`invalidation_condition` 和 `source_refs` 对新写入、material rewrite 与 replacement successor 必填；现有 validator 的 `--promotion` 模式负责机械负向 gate，LLM / human 负责 provenance 与 invalidation 的语义充分性。不引入额外可选 frontmatter 字段、签名、沙箱或第二套 validator。

## Package Delivery

本合同是 packaged contract surface。`package.json` 的 `files` 必须包含 `docs/contracts/knowledge/knowledge-harness.md`，安装合同测试必须断言 npm pack 包含该路径。
