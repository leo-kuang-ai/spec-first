# `spec-doc-review` 全包优化、对抗复核修复与 `spec-harden` 源头加固验证记录

本轮先在独立 `.worktrees/` 工作树执行 `spec-harden mode:apply goal:combined` 对 `skills/spec-doc-review/` 原有 36 个 Git 跟踪文件完成全包审查与初始 apply；随后经独立只读对抗审查（fresh-source audit）检出 **4 项 P1、4 项 P2、3 项 P3** 及 `spec-harden` 自身机械补丁链路的根因缺陷，已在源码层逐项修复并完成复验。

## 变更与消费者

### A. `skills/spec-doc-review/`（初始优化 + 对抗审查全量修复）

- `SKILL.md`（73 行，5,262 B，−81 B）：补齐 Cursor 投射可见的 `output:json` 与 `roster:lite|standard|full` 正文参数镜像；将 frontmatter discovery `description` 排除边界修正为真实相邻冲突 Skill（代码 diff 审查 → `spec-code-review`，未收敛需求/实施规划 → `spec-brainstorm` / `spec-plan`，外部技术采纳裁决 → `spec-pov`），消除初版误搬运 `spec-harden` 排除项的路由漂移。
- `references/findings-schema.json`（+136 B）与 `scripts/validate-findings.cjs`（新增 4,578 B，`0755`）：
  - 在 `findings-schema.json` 为 `reviewer`、`title`、`section`、`why_it_matters` 及 `evidence.items` 补齐 `"minLength": 1`，防止空串绕过 L0/L2 校验。
  - `validate-findings.cjs` 改为按运行期值类型递归（`Array.isArray` / 非空对象），完整支持 `minLength` / `minimum` / `maximum` / `additionalProperties: false`，并对未实现的 schema 关键字（如 `pattern`/`oneOf`/`$ref`）采取 fail-closed 退出码 `2`，避免未来 schema 扩展静默失效。
- `scripts/cross-model-doc-review.sh`（+131 B，恢复 `0755` 可执行权限）：在 `__worker` 分支前解析 `SKILL_ROOT`、`SCHEMA` 与 `VALIDATOR`，在 `start` 与 `worker_main` 入口补充 `node` 与 `VALIDATOR` / `SCHEMA` 存在性前置检查；provider admission 仍保持 fail-closed。
- `references/subagent-template.md`（−3,435 B）：字段与枚举归属收敛到注入 schema，约束八个大内容占位符单次嵌入；修复初版精简导致的悬空自指（`"the prompt's examples"`），补回 1 行 P0–P3 严重度映射、`factually incorrect behavior is gated_auto, not safe_auto` 边界、persona 更严置信度下限尊重规则，并放宽 `subagent-suggested-fix-advanced.md` 按需加载触发条件。
- `references/review-output-template.md`（−2,474 B）：在保留瘦身收益前提下恢复 `Applied fixes`、`P0 — Must Fix`/`Errors`、`P2 — Consider Fixing`、`FYI Observations`（5 列）、`Residual Concerns`（3 列）、`Deferred Questions`（3 列）的规范表头与 `not activated | --` Coverage 占位行。
- `references/synthesis-and-presentation.md`（−1,183 B）与 `references/open-questions-defer.md`（−1,155 B）：在公共 mutation-policy 路径保留 Apply 后实际文档回读、原始后果与依赖项的 R30 校验（覆盖 `round 1` 与 `headless`）；在 `output_mode: text` 路径补回管道 Markdown 表格（禁止 ASCII 盒绘字符）及观察类高数量（`>= 5`）折叠规则；修复 2 处陈旧交叉引用并清理 `open-questions-defer.md` 尾部多余 `---`。
- persona 领域规则均按未测规则保留为 `protect`，未删改。

### B. `skills/spec-harden/`（源头根因修复）

- `scripts/harden-ir.cjs`、`scripts/harden-ops.cjs` 与 `scripts/harden-evolve.cjs`：修复 `writeFileAtomic` 与隔离候选工作区 `prepareSanitizedWorkspace` 写入文件时丢失 POSIX 可执行权限（`0755 → 0644`）的根因缺陷。`loadCandDir` 与 `readBufferSafeLocal` 采集文件 `mode`，`bench`（Arm B/C）、`evolve`、`stage-patch`、`apply` 与 `rollback` 全链路保留并在 journal 记录 `original_mode` / `applied_mode`，防止 `.sh`/可执行脚本在优化验证或应用后静默失权。
- `references/quality-diagnosis.md`（+589 B）：补充 3 条防回归护栏——逐缺陷独立红绿校验（禁止聚合 `--defect-cmd` 掩盖空转断言）、发现层排除词必须来自 `catalog-audit` 真实同级碰撞（禁止跨 Skill 复制）、模板瘦身须保留规范表头与非交互格式化契约且禁止悬空自指。
- `tests/unit/spec-harden-audit-ledger.test.js`：新增 POSIX `0755` 权限跨 `stage-patch → apply → rollback` 保持的回归测试。

## 四层 Tiered Decision Packet

### 1. Structure

- `skills/spec-doc-review` 相对 `HEAD` 执行 `preflight --goal combined --ratchet-on both --check-projections --json`：`static_ok: true`，`errors: []`，热区与总包两项 ratchet 均通过。
  - **入口 `SKILL.md`**：73 行，5,343 B → 5,262 B（**−81 B**），满足工作流入口预算（≤ 73 行 / ≤ 5,343 B）。
  - **默认必读热区（`default-report-only`，634 行）**：净减 **1,128 B**（**−287 est_tokens**）。
  - **Skill Markdown 总量（33 个 `.md`）**：240,180 B → 231,679 B（**−8,501 B**；`entry` −81 B、`reference` −8,420 B）。
  - **脚本面（2 → 3 个文件）**：110,389 B → 115,098 B（**+4,709 B**；其中新增 `validate-findings.cjs` 文件本身 **4,578 B**，`cross-model-doc-review.sh` **+131 B**）。
  - **契约面（`findings-schema.json`）**：4,658 B → 4,794 B（**+136 B**）。
  - **全包净变化（36 → 37 个文件）**：355,227 B → 351,571 B（**−3,656 B**）。
  - **九宿主投射检查**：覆盖全部 9 宿主、**33 个 Markdown 文件**，`issues: []`。
- `skills/spec-harden` 相对 `HEAD` 执行 `preflight --goal quality_repair --check-projections --json`：`static_ok: true`，`entry: 0 B`（61 行 / 7,177 B），`reference: +589 B`，`script: +1,670 B`，九宿主投射（5 文件）`issues: []`，自扫描 `warnings: []`。
- 初轮全包 coverage ledger 封存 37/37 项（`[CODE]: 3`、`[BLIND]: 34`、`[EVAL]: 0`），34 个 `[BLIND]` 条目（含全部 persona）保持原样未盲删。
- 两条既有 dangling directives 在原 baseline 中已存在（示例占位路径 `path/to/document.md` 与 `docs/plans/my-plan.md`），本轮未引入新的断链。

### 2. Behavior & Oracle

- **红绿缺陷回归独立复核**：`tests/unit/spec-harden-doc-review-defects.test.js` 覆盖：真实同级排除词与 Cursor 参数镜像、模板 8 大槽位单次嵌入、`validate-findings.cjs` 边界与错误退出码（含 Unicode `maxLength`、`minLength`、`minimum`/`maximum`、`additionalProperties: false`、浮点 `confidence`、`minItems`、非法 JSON、缺失参数及不支持 schema 关键字退出码 `2`）、R30 Apply 后回读合同（限定在 `### Enforce Mutation Policy`..`### Route Remaining Findings` 且验证相对 `HEAD` 严格红→绿：覆盖 `round 1` 与 `headless`）、`cross-model-doc-review.sh` 与 `validate-findings.cjs` 的 `0755` 可执行权限及 `node`/`VALIDATOR` 前置检查、`review-output-template.md` 规范表头。
- **Ajv 内存等价对照**：针对更新后的 `findings-schema.json` 与 `validate-findings.cjs` 运行 **19 组**合法/非法样本对照，**0 差异**（仅作静态等价校验证据，不代表真实 provider 运行行为）。
- **测试标尺变更披露**：`tests/unit/spec-doc-review-contracts.test.js` 移除了 3 个依赖已在 `9c62e6bc8` 删除的 `skills/spec-doc-review/evals/fixtures` 的失效旧用例（该文件测试数 **6 → 3**；两套 `spec-doc-review` 既有保护套件合计 **9 → 6**），并将源码读取适配 `HARDEN_WORKSPACE`；该验证面变更显式保留在 diff 中，不将初轮 worktree A/B receipt 的 `heuristic_no_registered_edits` 误述为相对原始 `HEAD` 零标尺改动。

### 3. Cost & Reviewability

- 静态体积收益：`spec-doc-review` 默认热区 −1,128 B（−287 est_tokens）、Markdown 总量 −8,501 B、全包净减 −3,656 B（已计入 +4,578 B 确定性校验脚本与 +136 B schema 收紧）；`spec-harden` 入口零增长。
- 实际模型输入/输出/推理 tokens、turns、tool calls、费用、检索量、压缩次数、恢复次数及 A/A 噪声带均为 **`unmeasured` / `not_run`**（provider admission 保持关闭，未运行外部真实模型）。

### 4. Field Outcome & Residuals

- 采用建议：**`adopt`（仅限确定性校验修复、模板冗余收敛与 `spec-harden` 权限根因修复）**。
- 领域 reviewer 行为、强模型真实文档召回/误报、provider 生命周期与现场收益仍为 **`not_run`**；全部未测 persona 审查规则维持 `protect`。
- 未运行全仓 `npm run test:unit` 覆盖无关模块（初轮曾记录 248 通过 / 41 失败的无关套件问题，未归因于本变更）；本轮已运行全部 `spec-doc-review` 与 `spec-harden` 相关单元测试、语法检查、入口/预算 lint 及九宿主投射检查。

## 验证命令（修复后复验）

- `npx jest tests/unit/spec-doc-review-contracts.test.js tests/unit/spec-doc-review-route-slim.test.js tests/unit/spec-harden-doc-review-defects.test.js tests/unit/spec-harden-audit-ledger.test.js tests/unit/spec-harden-goal-contract.test.js tests/unit/spec-harden-world-class.test.js tests/unit/spec-harden-evolution.test.js tests/unit/spec-harden-task-eval.test.js`
- `node skills/spec-harden/scripts/harden-ir.cjs preflight --repo . --baseline <HEAD-scan> --goal combined --ratchet-on both --check-projections --json`（`skills/spec-doc-review`：通过，9 宿主 / 33 文件 / 0 issues）
- `node skills/spec-harden/scripts/harden-ir.cjs preflight --repo . --baseline <HEAD-scan> --goal quality_repair --check-projections --json`（`skills/spec-harden`：通过，9 宿主 / 5 文件 / 0 issues）
- `npm run typecheck`、`npm run lint:workflow-entry-budget`、`npm run lint:skill-entrypoints`、`git diff --check`、`bash -n skills/spec-doc-review/scripts/cross-model-doc-review.sh`

未运行 `spec-first init`，未提交或推送。
