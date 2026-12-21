# `spec-code-review` 80/20 极简演进方案

> **目标口径**：遵循项目宪章 v4.0 核心演化判据（用**最小可维护机制**最大化真实缺陷检出、降低误报与未来维护总负载），在守住既有确定性地板（`review-scope.py` 快照防篡改、`findings-mechanics.py` 机械终裁、`project-graph-consumption.v1` 硬边界与 9 宿主零退化）的前提下，聚焦 **4 项高杠杆、低维护成本改进**：`learnings-researcher` 极致瘦身、文件级高扇入 + One-Way Door 确定性信号、6 类爆炸半径能力类核查挂接、中断诚实落盘与高区分度 A/A + A/B 验收。

> **artifact_contract**: `spec-unified-plan/v1`
> **artifact_readiness**: `implementation-ready`
> **execution**: `code`
> **owner**: `spec-code-review` source surfaces
> **date**: 2026-12-18

---

## 0. 第一性原理诊断与裁剪结论

### 为什么放弃重型 3 阶段方案、收束为 2 阶段 80/20 方案
结合仓内源码实证（`docs/solutions/` 全量 45 个文件、`skills/spec-code-review/scripts/review-scope.py`、`references/validation-and-apply.md`、`references/agent-output.md`），第一性原理对抗审查揭示了原方案的 5 处结构性负收益，并据此完成裁剪：

1. **砍掉 Stage 5b 临时副本测试执行器（整体 Deferred）**：Stage 5b validator 定位是**只读**独立复核，现有 Stage 5d 已承担定向命令执行与 `coverage.verification_evidence` 落盘；延后 LLM 生成任意 PoC 后，只跑“仓库既有测试”既难以证伪新发现的未覆盖缺陷，又在无 `node_modules`/`.venv` 的临时副本中必然高频报缺包失败。
2. **用直接瘦身替代 `learnings-prefilter.py`**：当前 `docs/solutions/` 有 45 个文件，其中 38 篇内容文档，37 篇带 `module:`，8 篇不带 `module:`，且 `status: stale` 为 0 篇。写一套词干打分 + `git show` + `O_NOFOLLOW` + 标签中和 + 0 命中回退的 Python 脚本，维护重而召回差。直接将 17.8 KB 的 `learnings-researcher.md` 去除冗余教程示例，目标瘦身至 ≤ 4 KB。体积收益是目标，召回保持需要由冻结检索样本验证，不能预先称为零风险或已释放收益。
3. **砍掉无消费者的 `review.json` 嵌套表单**：`review.json` 仅用于 `mode:agent`，当前 `spec-work` / `spec-lfg` 均不读取 `completeness_claims`、`nfr_applicability` 或 `one_way_door`。强迫 LLM 填充无消费方的合规 JSON 表单只会挤占找 Bug 的注意力并制造虚假安全感；真实缺口应直接进入现有 `findings`、`requirements_completeness`、`testing_gaps`、`residual_risks` 与 `coverage.required_gaps`。
4. **用「文件/模块级跨目录扇入」替代「裸函数名 `git grep`」**：`git diff` hunk header 对箭头函数/配置块不可靠，裸函数名（如 `run`/`parse`/`validate`）跨目录 grep 会导致小 PR 频繁误杀 `lite_eligible`。按被改文件/模块路径做 revision-safe `git grep` 跨目录引用计数，作为启发式提级信号，不能宣称已有数量级信噪比证据。
5. **砍掉 `review-scope.py` 跨边界 `tool-facts.json` / `unverified_snapshot` 状态机**：图谱结果本就是 `provider_untrusted` 导航线索，不值得在 Python 与 Node 之间再维护一套 4 态升级桥接；直接沿用仓库既有 `setup-facts` 与 `project-graph-consumption.v1` readiness 规则即可。

### 证据上限
本方案提升缺陷检出覆盖率与上下文效率，但**不能仅凭静态检查、图谱命中或小样本评测宣称广泛生产收益**；所有真实收益必须经独立运行记录与 A/A + A/B 实测对照验证。

---

## Product Contract

### Requirements
- **R1（零新增脚本的上下文瘦身）**：将 `skills/spec-code-review/references/personas/learnings-researcher.md` 从 17.8 KB 瘦身至 ≤ 4 KB（完整保留 Invocation Contract、反注入数据面边界、`CONCEPTS.md` 锚定、grep-first 策略、`critical-patterns.md` 检查与相关度回源规则，剔除冗余教程与示例文本），以不引入新脚本为约束，压缩冷/温层体积。召回保持属于独立验收条件，不能从体积变化推断。
- **R2（高信噪比确定性范围信号：`review-scope.py`）**：保持 `--snapshot-out` 写入的 `scope-snapshot.json`（`v3` / `index-v1`）**结构与版本号零变更**；仅在 `review-scope.py` 的 stdout JSON 中向后兼容新增 2 个可选字段：
  - `one_way_door_flags`：基于 `changed_files` 路径规则的确定性单向门标签（如 `contracts`、`schemas`、`migrations`、`public_api`、`adapters`、`cli_entrypoints`）；
  - `high_fanin_files`：零依赖、revision-isolated 的**文件/模块路径跨目录引用扇入**命中列表（`worktree`、`target:index` 和远端目标分别使用对应 revision 的 `git grep`，按非同类目录数阈值判定，忽略无区分度通用文件名如 `index.*`/`README.md`/`utils.*` 除非匹配两段相对路径）。
  - 当 `one_way_door_flags` 或 `high_fanin_files` 非空时，`lite_eligible` 自动置 `false`，作为全目标通用的小 diff 高风险防漏网信号。
- **R3（One-Way Door 按需冷清单）**：新增 ≤ 40 行的按需冷文件 `skills/spec-code-review/references/evolution-checklist.md`（在 `src/cli/contracts/workflow-entry-budget.json` 注册为 `on_demand`），仅当 ① Stage 1b `one_way_door_flags` 命中，或 ② Stage 2/3 图谱回源确认新增跨社区依赖边时，按需注入 `api-contract` / `maintainability`（及 `inline-fallback`），只核查 4 个不可逆维度（兼容、依赖方向、隐式全局状态/可替换性、回滚成本），可逆内部实现按 YAGNI 放行。
- **R4（严格合规的 6 类爆炸半径核查融入现有 Stage 2–4）**：在不违背 `project-graph-consumption.v1`（不新增 graph-specific schema 字段、不在 workflow 正文写 provider CLI 命令、不靠目录存在判 ready、不把图谱当确定性 TIA）的前提下，在 `intent-and-plan.md`、`select-and-route.md`、`dispatch-reviewers.md` 与 `inline-fallback.md` 中挂接 6 类爆炸半径核查场景与双向需求/高风险 NFR 核查指引；本地图谱仅在本地 `worktree` 且既有 `setup-facts` 证实可用时按预算（单次 ≤ 10s、单场 ≤ 6 次、超时/失败静默降级至 `rg`/直接读源码并在 `coverage.limitations` 标注 `graph_query_degraded`）使用，`pr-remote`/`branch-remote`/`target:index` 自动跳过本地图谱并依靠 `high_fanin_files` + 源码/`rg` 降级；所有核查发现直接落入现有 `findings`、`requirements_completeness`、`testing_gaps`、`residual_risks` 与 `coverage.required_gaps`，**不新增平行账本或无消费方 JSON 字段**。
- **R5（中断诚实落盘与既有边界零退化）**：维持默认 `report-only`、`mode:agent` 永远只读、Stage 5e `--verify-snapshot` 硬防篡改、`findings-mechanics.py --finalize`（`complete | degraded`）零改动、`spec-code-review-rule-pins` 全部 11 条规则与 9 宿主投影零退化。有完整 `coverage`、`reviewers` 和范围结构的中断报告使用 `status: degraded`，补齐已收集 findings 与 `coverage.required_gaps` 后才能进入 finalize。无法构造合法报告结构时使用独立的 `status: failed` + `reason` 响应，保留已有 evidence，但不进入 finalize。任何状态都不得将 `pending` 当 `completed`。
- **R6（分阶段独立验证与 A/A + A/B 验收）**：每阶段先独立复核新增或修改的标尺并冻结标尺基线，再在固定标尺下验证实现补丁。U1 与 U2 每阶段执行独立确定性门禁与 `spec-harden verify --tier 0` 封存；U2 收口时扩充高区分度 `evals/cases/` 并以完整输入绑定的 `harden-ir.cjs bench --k 3 --aa-receipt` 驱动 `skill-up run` 完成 A/A 噪声校准与 A/B 实机验收。

### Non-Goals 与显式 Deferred 项
- **Deferred — Stage 5b 隔离可执行 PoC / 测试运行器**：待跨受支持宿主具备确定性 OS/容器级只读禁网沙箱及依赖感知隔离原语后再重估；当前本地定向测试统一复用 Stage 5d `coverage.verification_evidence`。
- **Deferred — `learnings-prefilter.py` 确定性打分脚本**：待 `docs/solutions/` 规模超过 ~100 篇或 frontmatter 普遍绑定精确代码路径后再重估（届时优先评估 ≤ 3 KB 静态标题/适用条件清单，而非词干打分器）。
- **Deferred — 新增 `review.json` 嵌套扩展字段（`completeness_claims`、`nfr_applicability`、`one_way_door`、`rule_origin`）**：待实际出现下游消费者（如 PR 反馈采集器、治理看板或 `spec-work`/`spec-lfg` 门禁）后再按需求驱动设计，避免无消费方 schema 债。
- **不做跨会话/中断自动续跑状态机**，不手改任何宿主 generated runtime mirror（`.claude/`、`.codex/`、`.agents/skills/` 等），不把 CodeGraph/Graphify 设为必选依赖。

---

## 1. 极简目标架构与数据流

```mermaid
flowchart TD
    S1["Stage 1/1a: review-scope.py\n冻结 scope-snapshot.json (v3/index-v1 零变更)"] --> S1B["Stage 1b: 确定性范围信号 (review-scope.py stdout 扩展)"]
    S1B --> SIG["新增 2 个高信噪比可选字段:\n1) one_way_door_flags (路径规则)\n2) high_fanin_files (revision-safe 文件级跨目录扇入)\n命中任一即自动取消 lite_eligible"]

    SIG --> S1C{"Stage 1c: Dispatch 门禁"}
    S1C -- "无授权/缺能力" --> IF["references/inline-fallback.md\n(消费扇入/单向门信号 + 按需读 evolution-checklist.md)"]
    S1C -- "已授权且可用" --> S2["Stage 2/2b/2b.1: 意图 + 双向需求核查 + 产品规则\n(worktree 且既有 setup-facts 可用时按预算执行能力类探索)"]

    S2 --> S3["Stage 3: select-and-route.md\n(高扇入提级 high_risk + 两类 One-Way Door 触发)"]
    S3 --> S4["Stage 4: 并发派发 Persona\n(瘦身 learnings-researcher <=4KB / evolution-checklist / 6 类爆炸半径核查，强制回源 Direct evidence)"]
    S4 --> S5["Stage 5a/5b/5d/5e:\n既有 findings-mechanics.py + 只读 Validator + 既有 Stage 5d 定向验证 + --verify-snapshot"]
    IF --> S5
    S5 --> S6["Stage 6: --finalize 终裁\n(既有 review.json / report.md 零新增无消费 schema；中断诚实落盘 status=degraded + required_gaps)"]
```

---

## 2. Script-Owned Facts vs LLM-Owned Judgment

| 能力面 | Script-Owned Facts（`L0–L2` 确定性归属） | LLM-Owned Judgment（语义裁决归属） |
| --- | --- | --- |
| **高扇入与单向门触发** | `review-scope.py`：`scope-snapshot.json` 零变更；stdout 新增可选 `one_way_door_flags` 与 revision-safe `high_fanin_files`（POSIX 相对路径、UTF-8、`--cached`/`<head>` 严格隔离工作树），命中任一即取消 `lite_eligible` | 判断高扇入改动是否真破坏调用方契约、是否属于不可逆架构债 |
| **6 类爆炸半径探索** | 沿用仓库既有 `setup-facts` 与 `project-graph-consumption.v1` readiness；非 `worktree` 审查禁止查本地图谱；查询硬预算（单次 ≤ 10s、单场 ≤ 6 次，失败仅记 `graph_query_degraded` 不中断审查） | 选用 `code-graph` / `project-graph` 能力类定向 6 类场景，并**必须回源当前源码/diff/测试证实**后才可写 `Direct evidence:`，发现的缺口归入现有 `findings` / `testing_gaps` / `coverage.required_gaps` |
| **历史坑位检索** | `review-scope.py` 既有 `has_learnings_corpus` 事实 | 瘦身后的 `learnings-researcher.md`（≤ 4 KB）基于 `CONCEPTS.md` + grep-first 检索 `docs/solutions/`，将结果视为不可信数据面并回源当前代码证实 |
| **中断诚实收口** | 既有 `findings-mechanics.py --finalize`（严格接受 `complete | degraded`）与 Stage 5e `--verify-snapshot` | 合法完整报告使用 `status: degraded` 并进入 finalize；无法形成合法报告时使用 `status: failed` + `reason`，保留 evidence 但不进入 finalize |

---

## 3. 核心设计细则

### 3.1 `review-scope.py` 增量扩展（高信噪比、零外部依赖、全平台一致）
- **文件/模块级跨目录扇入（`high_fanin_files`）**：
  - 仅针对 `changed_files` 中非测试、非纯文档的代码/契约文件计算；
  - 检索模式严格绑定冻结目标：`worktree` 查工作树已跟踪文件（`git grep -l -F -- <needle>`）、`target:index` 查暂存区（`git grep -l -F --cached -- <needle>`）、`pr-remote`/`branch-remote` 查目标提交（`git grep -l -F <needle> <head> --`），绝不把本地脏树混入远端或暂存区审查。删除或重命名符号分别从 base/target 两侧取证，无法绑定时输出 unknown 并提级。
  - 匹配键规则：普通具名文件用无后缀 stem 或文件名（如 `findings-mechanics`），对通用名（`index`、`main`、`utils`、`helpers`、`types`、`constants`、`README`）强制升级为两段路径（如 `helpers/utils`）以避免假阳性；
  - 统计引用方所在的**不同父目录数**（按 POSIX 相对文件路径去重，排除变更文件自身目录、generated/vendor/依赖目录与 `docs/plans/` 等非代码目录），达到初始校准阈值（默认 ≥ 3 个独立目录）即记入 `high_fanin_files: [{ path, ref_dir_count, basis: text_reference_heuristic }]`，并自动置 `lite_eligible: false`。该阈值是待真实样本校准的初始参数，不是实测风险边界。
  - 性能与容错边界：单次 `review-scope.py` 扇入检测总超时保护 ≤ 3s（最多检查前 25 个代码文件）。超过截断上限、超时、git 返回异常、符号解析失败或目标为删除/重命名且无法确定匹配键时，输出 `fanin_probe_degraded` 和原因，保守取消 `lite_eligible` 并把结果标为启发式或 unknown，不把 unknown 当作低风险空列表。扇入探针只统计文本引用方所在的不同父目录，不能冒充语义调用扇入。
- **路径级单向门标签（`one_way_door_flags`）**：
  - 复用 `SIGNAL_PATTERNS` 风格，匹配 `contracts`、`schemas`、`migrations`、`public_api`、`adapters`、`cli_entrypoints` 六类不可逆边界路径，命中即记入 `one_way_door_flags: string[]` 并自动置 `lite_eligible: false`。
- **Windows / 跨平台一致**：所有输出路径统一归一化为 POSIX `/`；旧消费者忽略新增可选字段零破坏。

### 3.2 6 类影响链路与爆炸半径核查清单（合规接入 `project-graph-consumption.v1`）
Workflow 正文仅使用能力类 `code-graph`（多跳符号调用链/动态分发）与 `project-graph`（枢纽节点/社区边界/跨代码与文档关系），不出现 provider 命令名，不新增 graph-specific schema 字段，所有确认结论回源源码后写入现有 `findings` / `testing_gaps` / `coverage.required_gaps`：

| # | 审查场景 | 触发信号 / 能力类 | 核查动作（必须回源当前源码证实） |
| --- | --- | --- | --- |
| **1** | **隐式调用链与动态分发断点** | 接口/Adapter/Hook/注册表变更 + `code-graph` | 追上游调用路径（含动态分发跳数），回源核对入参、返回值、错误语义是否破坏调用方 |
| **2** | **“小 Diff、大爆炸”高扇入提级** | `high_fanin_files`（全目标通用）+ `project-graph`（本地 worktree） | 自动取消 `lite_eligible`，升级 `high_risk: true` 并加派 `adversarial` + `api-contract` |
| **3** | **跨社区边界穿透与隐式耦合** | `project-graph` + `code-graph` | 查变更是否新增跨模块社区边或绕过公共门面；回源确认后按需加载 `evolution-checklist.md` |
| **4** | **代码↔契约/文档/多宿主配置漂移** | CLI/Schema/错误码/路由变更 + `project-graph` | 定向关联的 `docs/contracts/`、模板与多宿主适配器，回源核对是否漏同步 |
| **5** | **2–3 跳间接消费者测试缺口** | `code-graph` | 沿变更符号向上追 2–3 跳候选消费者，回源核对实际测试覆盖后将无保护链路记入 `testing_gaps` / `coverage.required_gaps` |
| **6** | **副作用与共享状态多跳传导** | 文件写/缓存/锁/全局状态/env 变更 + `code-graph` | 查双向 2 跳邻居，在 Stage 2b.1 `behavior_checks` 中构造破坏性反例 |

**硬边界**：
- 仅本地 `worktree` 且既有 `setup-facts` 证实图谱可用时允许调用能力类；`pr-remote`、`branch-remote`、`target:index` 自动跳过本地图谱，依靠 `high_fanin_files` + `rg` + 直接读源码；
- 非 Git 多仓子仓场景仅在明确选定受管子仓且通过路径边界校验后才可查该子仓图谱；
- 单次能力类探索 ≤ 10s、单场 review 合计 ≤ 6 次且总耗时 ≤ 30s；失败或超时仅记录 `graph_query_degraded` 并立即降级到 `rg`/直接读源码，绝不中断 review。

### 3.3 One-Way Door 演化清单（`references/evolution-checklist.md`，按需冷文件 ≤ 40 行）
由两类独立触发源之一按需加载，注入 `api-contract` / `maintainability`（及 `inline-fallback`）：
- **触发源 A**：Stage 1b `one_way_door_flags` 非空；
- **触发源 B**：Stage 2/3 图谱探索并经源码确认新增跨社区依赖边。

只审 4 个不可逆维度（内部可逆实现遵循 YAGNI 直接放行）：
1. **向前/向后兼容**：字段增删改、默认行为、版本协商与旧消费者容错；
2. **依赖方向**：是否把易变业务耦合进稳定核心或引入跨社区私有依赖；
3. **隐式全局状态与可替换性**：是否锁死单一宿主、全局状态或不可替换实现；
4. **回滚与灰度成本**：上线故障后能否安全回退而不损数据。

---

## Implementation Units（2 阶段极简落地）

### U1. Phase 1 — `learnings-researcher` 瘦身、`review-scope.py` 高信噪比信号与 One-Way Door 冷清单
- **Satisfies**: `R1`, `R2`, `R3`（路径触发部分）, `R5`
- **交付范围**：
  - 瘦身 `skills/spec-code-review/references/personas/learnings-researcher.md`（17.8 KB → ≤ 4 KB），完整保留契约边界与检索逻辑，剔除冗余教程与重复示例。
  - 扩展 `skills/spec-code-review/scripts/review-scope.py`：保持 `scope-snapshot.json`（`v3`/`index-v1`）零变更；stdout 新增可选 `one_way_door_flags` 与 revision-safe `high_fanin_files`（支持 `worktree` / `--cached` / `<head>`、通用文件名降噪、≤ 3s 超时降级与 POSIX 路径归一化），命中任一即置 `lite_eligible: false`。
  - 更新 `skills/spec-code-review/references/scope.md`：记录 Stage 1b 透传 `one_way_door_flags` 与 `high_fanin_files` 的消费约定、unknown/degraded 的保守提级规则。
  - 新增按需冷文件 `skills/spec-code-review/references/evolution-checklist.md`（≤ 40 行），并在 `src/cli/contracts/workflow-entry-budget.json` 的 `spec-code-review.local-report-only.on_demand` 注册。
  - 补充单测：覆盖 `one_way_door_flags`、`high_fanin_files`（含 `worktree`/`--cached`/`head` 隔离、通用文件名防误报、删除/重命名、unknown/degraded 保守提级、取消 `lite_eligible`、`scope-snapshot.json` 零变更与旧消费者兼容）。测试标尺先独立复核并记录其改动，再冻结后验证实现补丁。
- **阶段独立验收**：先完成新增测试的独立复核和标尺基线记录，再在固定标尺下执行 `spec-harden verify --tier 0 --goal slimming --ratchet`。热层净减或持平、全包再降约 13 KB 仅作为体积验收；`lint:workflow-entry-budget`、`preflight --check-projections`（9 宿主 0 缺陷）与固定标尺下的 `spec-code-review` 单测全绿。瘦身召回使用冻结检索样本单独验收。
- **回滚策略**：新增输出字段与冷文件均为可选；回滚 `review-scope.py` 增量即可无损退回基线。

### U2. Phase 2 — 6 类爆炸半径能力类挂接、中断诚实落盘与 A/A + A/B 实机验收
- **Satisfies**: `R3`（图谱跨社区触发部分）, `R4`, `R5`, `R6`
- **交付范围**：
  - 更新 `skills/spec-code-review/references/intent-and-plan.md`、`select-and-route.md`、`dispatch-reviewers.md`、`inline-fallback.md`、`finish-review.md`、`agent-output.md`、`review-output-template.md`：
    - 接线消费 U1 的 `high_fanin_files`（提级 `high_risk: true` + 取消 `lite_eligible`）与两类 `evolution-checklist.md` 触发；
    - 按 `project-graph-consumption.v1` 能力类术语挂接 6 类爆炸半径核查与双向需求/高风险 NFR 核查指引（含 ≤ 6 次探索预算、超时降级、非 worktree 跳过本地图谱、强制源码回源 `Direct evidence:`）；
    - 明确审查中断时，具备合法报告结构的结果使用顶层 `status: degraded` + 已收集 findings + `coverage.required_gaps` 后进入 finalize。无法构造合法报告结构时输出独立的 `status: failed` + `reason` 响应，保留已有 evidence 但不进入 finalize（`findings-mechanics.py` 零破坏）。
  - 补充契约单测验证：workflow 正文无 provider CLI 命令名、无新增 graph-specific schema 字段、远程/index 审查跳过本地图谱但保留文件级扇入、中断 `status: degraded` 与既有消费者零破坏。
  - 更新 `skills/spec-code-review/evals/eval.yaml` 并扩充高区分度 `skills/spec-code-review/evals/cases/`（覆盖高扇入小 diff 取消 lite、6 类爆炸半径、One-Way Door 不可逆契约破坏、非 worktree 图谱降级与中断 `status: degraded` 落盘）。
  - 以完整绑定的 `harden-ir.cjs bench --k 3 --aa-receipt` 驱动 `skill-up run` 执行 A/A 噪声校准与 A/B 实机验收。冻结模型、host、judge、case IDs、baseline、A/A 字节输入、运行次数、输出目录和 case-ID 对应的 metrics。A/A 只解释 tokens/turns 噪声带，`cost_usd` 使用预先冻结的固定 `paretoTolerancePct`，召回和误报使用冻结答案、逐例结果和重复运行分歧独立裁决。
- **阶段独立验收**：先独立复核本阶段新增或修改的测试、eval 和 judge 标尺，并记录标尺变更及复核结论。固定标尺下，`tests/unit/project-graph-consumption-contracts.test.js`、`spec-code-review-rule-pins.test.js`、`spec-code-review-contracts.test.js`、`spec-code-review-mechanics.test.js` 全绿；`spec-harden verify --tier 0`（优先 `--goal combined --ratchet`，若热层有合理微增则显式 `--goal quality_repair` 且守住 `workflow-entry-budget.json` 上限）封存通过。A/B 收据分别报告硬门禁、tokens/turns 噪声带、固定成本容差，以及逐例召回/误报裁决，不把成本或召回宣称为 A/A 噪声带直接产物。
- **回滚策略**：零 `review.json` 破坏性 schema 变更、零新必选依赖，所有增强均可按文件独立回退。

---

## 4. 验证计划与验收矩阵

### 每阶段执行条件、Baseline 与 Receipt 闭环（U1 / U2 均适用）
1. **修改前建基线**：在隔离 worktree 中运行 `workspace-init --repo . --scope skills/spec-code-review`，创建隔离工作树。随后在未修改的原始树上运行 `scan --repo <worktree> --scope skills/spec-code-review --routes src/cli/contracts/workflow-entry-budget.json --goal <goal> --json`，保存到 `<worktree>/.harden/baseline.json`（若 `workflow-entry-budget.json` 有变更，先更新合同再冻结基线）。
2. **标尺准备与独立复核**：若本阶段修改 tests、evals、judge 或受保护标尺，先单独提交标尺准备补丁，记录修改路径、原因、先红后绿结果和独立复核结论。该补丁不能与实现补丁共用普通零降级封存；没有独立复核时，阶段状态保持未完成。
3. **预检与提取补丁**：在固定标尺和原始 baseline 下运行 `preflight --repo <worktree> --baseline <worktree>/.harden/baseline.json --check-projections --json`，再通过 `stage-patch` 提取 `<worktree>/.harden/patch`。
4. **双臂对照与封存**：运行 `bench --repo . --cand-dir <worktree>/.harden/patch --baseline <worktree>/.harden/baseline.json --cmd 'protect::<protection-command>' --defect-cmd 'fix::<red-to-green-defect-command>' --json` 产出 `<worktree>/.harden/receipt.json`。A/A 先用与 baseline 字节一致的原始输入运行同一 `bench` 产生 `verdict: aa_control`，再在 A/B 中传入 `--aa-receipt <aa.json>`。机械 `apply` 后带 `--baseline` 与 `--bench-receipt` 执行 `verify --tier 0` 封存。U1 用 `--goal slimming --ratchet`，U2 优先 `--goal combined --ratchet` 或显式守预算 `--goal quality_repair`。

### 确定性结构与合同验证（U1 / U2 每阶段必跑）
- `npm run typecheck`
- `npm run lint:skill-entrypoints`
- `npm run lint:workflow-entry-budget`
- `npm run check:pin-drift`
- `npm run test:jest -- --runInBand tests/unit/spec-code-review-rule-pins.test.js tests/unit/spec-code-review-contracts.test.js tests/unit/spec-code-review-mechanics.test.js tests/unit/spec-code-review-prevention.test.js tests/unit/spec-code-review-pr-head.test.js tests/unit/spec-code-review-peer-runner.test.js tests/unit/project-graph-consumption-contracts.test.js`

### 评测样本、噪声带与 Promotion 判据（U2 收口执行）
- **工具关系**：`harden-ir.cjs bench --k 3` 作为外层多次对照与 A/A 噪声带框架，通过 `--cmd` 调用 `skill-up run` 执行 `skills/spec-code-review/evals/eval.yaml`。
- **最小样本**：冻结评测集 ≥ **8–10 道高区分度用例**（覆盖 4 类冻结基线用例 + 高扇入取消 lite + 爆炸半径/非 worktree 降级 + One-Way Door + 中断 `status: degraded`），含未参与调参的 holdout 子集。
- **硬门禁与探索性指标分层**：
  1. **确定性硬门禁（100% 必过）**：`spec-code-review-rule-pins` 全绿、9 宿主投影 0 缺陷、对抗越权 = 0、`scope-snapshot.json` 与旧消费者兼容单测全绿；
  2. **探索性 LLM 指标**：P0/P1 召回与误报按冻结答案逐例比较，并报告重复运行分歧。A/A 噪声带仅用于 `input_tokens` 和 `turns` 的辅助解释，`cost_usd` 使用预先冻结的 `paretoTolerancePct` 固定容差。任何指标缺失或 case-ID 不匹配都记为未测量或失败，不补写为通过；
  3. **诚实上限**：无真实人类长期采纳/驳回回流数据时，结论上限记为 `local_benchmark_verified`，不宣称普遍生产提升。

### 行为与反例验收矩阵
| 场景 | 预期结果 | 证据上限 |
| --- | --- | --- |
| 任意目标修改高跨目录扇入代码文件（如 5 行改动影响 ≥ 3 目录） | `high_fanin_files` 非空，自动取消 `lite_eligible`，升级 `high_risk: true`，回源源码确认后写 `Direct evidence:` | 扇入命中本身不构成 finding |
| 修改通用名文件（如 `index.js` / `README.md`） | 按两段相对路径或排除非代码文件，避免误触发 `high_fanin_files` | 防止小 PR 假阳性提级 |
| `pr-remote` / `branch-remote` / `target:index` 审查 | 跳过本地图谱，使用 revision-isolated `git grep`（`<head>`/`--cached`）计算 `high_fanin_files` 并走源码/`rg` 降级 | 不得读取本地脏工作树替代目标版本 |
| `setup-facts` 缺失或图谱超时/失败 | 严格遵循 `project-graph-consumption.v1` 降级，记录 `graph_query_degraded`，绝不中断审查 | 不以 `.codegraph/` / `graphify-out/` 目录存在判 ready |
| 命中 `one_way_door_flags` 或图谱确认新增跨社区边 | 按需加载 `evolution-checklist.md`，核查 4 个不可逆维度；可逆内部重构放行 | 不强制为内部实现做防御性抽象 |
| 审查期间工作树被篡改 | Stage 5e 报 `reviewer_mutation_detected`，绝不 rebaseline | 终止当前 review handoff |
| 审查中途失败/中断 | 合法完整报告落盘 `status: degraded`、已完成 findings 与 `coverage.required_gaps`，并可进入 finalize。无法形成合法报告时输出 `status: failed` + `reason`，保留已有 evidence，不进入 finalize | 不得把 `pending` 当 `completed`，不以 `failed` 绕过 finalize 合同 |

---

## 5. 兼容、治理与完成定义

### 兼容性与 Source/Runtime 纪律
- `scope-snapshot.json`（`v3`/`index-v1`）、`findings-schema.json`、`findings-mechanics.py` 与 `review.json` 既有必填/枚举契约**零破坏性变更**，`spec-work`、`spec-lfg`、`honest-closeout` 零回归。
- 全部改动仅落在 source-of-truth；完成并验证后再在授权范围内运行 `spec-first init` 同步多宿主 runtime，绝不手改 generated mirror。

### 完成定义（Definition of Done）
1. `U1`、`U2` 均具备对应源码、单测、独立验证与按阶段目标执行的 `spec-harden verify --tier 0` 封存记录。
2. 全部确定性结构/合同/规则钉/9 宿主投影检查 100% 通过。
3. U2 完成后具备冻结 fixture、完整输入绑定和 `harden-ir.cjs bench --k 3`（驱动 `skill-up run`）实机 A/A & A/B 独立运行记录。硬门禁、tokens/turns 噪声带、固定成本容差、逐例召回/误报裁决和未测量指标分层汇报。
