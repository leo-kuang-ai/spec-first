# spec-plan 优化与验证记录

本轮以 `spec-plan` 入口建立规划边界，再以 `spec-harden mode:apply goal:combined` 对 `skills/spec-plan/` 实施隔离优化。候选已机械落回当前工作树。

## 发现与改动

`SKILL.md` 与 `references/final-review.md` 原本已经约定初始计划写入前不得预加载 `plan-handoff.md`，但 `src/cli/contracts/workflow-entry-budget.json` 仍把该文件列在 `default-plan.must_read`。这会让支持路线合同的宿主提前注入约 22 KB 的退出流程，并让强模型同时看到互相冲突的加载时序。

本轮将 `references/plan-handoff.md` 从 `must_read` 移到 `on_demand`，并将 `SKILL.md` 的阶段指令改为在初始计划写入和置信度检查后、进入 5.3.8 前加载该 owner。保留最终交付前的再次读取要求。路线预算同步收紧到 1,518 行和 156,869 字节。入口增加一条简短的 `[optional: ...]` 输入提示，使 Cursor 等去除 `argument-hint` 的宿主仍保留参数语义。

回归测试冻结了路线合同必须延迟加载 `plan-handoff.md`，并检查 `final-review.md` 的禁止预加载合同。

## Structure

扫描范围为 `skills/spec-plan` 与 `src/cli/contracts/workflow-entry-budget.json`，路线使用 `default-plan`。原始 `HEAD b1dffaa61` 的默认规划热区为 194,953 B。先落地路线合同后，基线热区为 172,520 B，最终交付为 172,491 B。候选相对本轮基线再减少 29 B 和 7 个估算 Tokens。

| 指标 | 原始版本 | 交付版本 |
| --- | ---: | ---: |
| 默认路线 must-read 行数 | 1,622 | 1,518 |
| 默认路线 must-read 字节 | 179,302 | 156,869 |
| active hot 字节 | 194,953 | 172,491 |
| active hot 估算 Tokens | 48,867 | 43,245 |
| `spec-plan` description | 497 字符 / 125 est Tokens | 497 字符 / 125 est Tokens |

九宿主投影预检通过，覆盖 Claude、Codex、Cursor、Kiro、Qoder、OpenCode、ZCode、Pi 和 AGY，issues 为 0。`workflow-entry-budget` lint 通过，36 个 Skill、17 条路线、0 failures。

## Behavior & Oracle

红绿对照使用一个确定性阶段顺序探针。原入口在 `SKILL.md` 中没有“初始计划写入后加载”的新阶段指令，Arm A 失败。候选 Arm B 通过。路线回归保护测试在两侧均为 4/4 通过。候选和最终工作树的 `verify --tier 0 --ratchet` 均通过，`defect_fixes_verified=1`、`receipt_verified=true`、`degraded=[]`。

`tests/unit/spec-plan-route-slim.test.js` 是本轮新增验证面，已在候选变更前冻结。`oracle_surface_modified=true` 已记录。没有修改既有失败断言，也没有使用 ruler 例外或锚点退役例外。

## Cost & Reviewability

本轮没有真实厂商模型执行、A/A 校准、输入输出 Tokens、推理 Tokens、turns、工具成本或美元成本数据。静态路线成本下降证明上下文注入减少，不能替代模型行为收益证据。修改集中在 `SKILL.md` 和路线合同，回归测试只增加一条路线时序合同。

## Field Outcome 与限制

当前建议为 `adopt`，范围限于延迟加载 handoff owner 和修复入口时序冲突。

- `fresh_source_eval=not_run`，原因为 `dispatch_authorization_missing`。本轮使用当前源码读取、路线合同测试、投影预检和确定性 A/B。
- 真实 Claude、OpenAI 或其他厂商模型的 fresh-session 行为、路由命中、计划质量和跨模型泛化尚未测量。
- 当前 checkout 缺少历史 `skills/spec-plan/evals/examples.json`、`consumer-replay-cases.json` 和 `evals/fixtures/repos/mini-ledger`。依赖这些夹具的三套评测未作为本轮保护探针，缺口已保留在 `semantic-review-status.json`。
- 扫描器发现的 10 个 dangling directive 为基线已有告警，未在本轮扩大范围处理。

## 验证材料

证据根目录为 `.spec-first/workflows/spec-harden/spec-first/spec-plan-optimization-20261220/`。其中保留 `original-scan.json`、`baseline.json`、`preflight.json`、`bench.json`、`candidate-verify.json`、`delivered-verify.json`、`delivered-scan.json`、`apply.json`、`file-ledger.json`、`semantic-review-status.json` 以及实际测试日志。

本轮未刷新宿主 runtime 镜像，未提交或推送。

## 第二阶段：正文 prompt 压缩

在上一轮延迟加载 handoff owner 的基础上，本阶段继续按 spec-harden 的 slimming/combined 规则压缩入口正文，没有把仍属必读的阶段 owner 移出 default-plan 路线。重复的入口契约、输出层级、规划只读边界、handoff 资格与完成出口合并到单一入口 owner，保留 Product Contract、readiness、repo-relative path、授权、HTML/Markdown review 和 pipeline 边界。

| 指标 | 本阶段前 | 当前交付 | 变化 |
| --- | ---: | ---: | ---: |
| SKILL.md | 18,399 B / 125 行 | 14,542 B / 108 行 | -3,857 B / -17 行 |
| default-plan hot route | 156,869 B / 1,518 行 | 152,983 B / 1,501 行 | -3,886 B / -17 行 |
| active hot bytes | 172,491 B | 168,634 B | -3,857 B |

本阶段通过 spec-plan-route-slim.test.js 6/6、workflow-entry-budget lint、skill-entrypoint lint、typecheck 225 files、workflow-entry-budget 与 plugin-modules 聚焦测试，以及 spec-harden preflight 的九宿主 projection check。git diff --check 通过。预检中的 10 个 dangling directives 与上一轮相同，属于既有告警。

本阶段没有运行真实 Claude、OpenAI 或其他厂商模型，没有 A/A 校准、输入/输出/推理 token、turns 或美元成本收据。当前证据证明的是正文与静态热区下降以及确定性合同保持，不能声明模型质量或现场成本收益。 本阶段建议 adopt，范围限于入口正文压缩与既有合同保持。

## 第三阶段：高频 reference owner 前言压缩

本阶段处理了 5 个高频 reference 的重复前言：intake.md、research.md、structure.md、resume.md 和 final-review.md。它们统一引用 SKILL.md 的全局契约，保留阶段触发条件、owner 范围、reference 路径解析和缺失源阻断规则。没有改写阶段业务规则、Product Contract 规则或 handoff 细则。

| 指标 | 第二阶段交付 | 当前交付 | 变化 |
| --- | ---: | ---: | ---: |
| default-plan hot route | 152,983 B / 1,501 行 | 152,708 B / 1,501 行 | -275 B |
| active hot bytes | 168,634 B | 168,359 B | -275 B |
| 修改 reference 数量 | 0 | 5 | owner 前言归并 |

本阶段聚焦测试仍为 3 个测试套件、15 个相关测试通过，workflow-entry-budget lint 通过，spec-harden preflight 静态检查和九宿主 projection check 通过。预检中的 10 个 dangling directives 仍是既有告警。

## 第四阶段：补齐条件 specialist 的按需路线登记

本阶段复核发现，`deepening-workflow.md` 会按风险条件加载 specialist seed，但 `src/cli/contracts/workflow-entry-budget.json` 只登记了研究型 agent，导致架构、数据完整性、迁移、部署验证、历史分析、模式识别、性能和安全 seed 在声明路由下未登记。候选仅补齐 `default-plan.on_demand`，没有把这些资产移入 `must_read` 或热上下文。

### Structure

- `spec-harden scan` 范围为 `skills/spec-plan`、路线合同和聚焦合同测试，路线 contract 由 source tree 读取。候选总包增加 447 B，热路径字节与估算 tokens 均为 0 delta。
- `preflight --check-projections` 检查 Claude、Codex、Cursor、Kiro、Qoder、OpenCode、ZCode、Pi 和 AGY，issues 为 0。候选扫描的 `true_orphan_files` 为 0，说明每个 skill-local agent seed 都有声明的按需路径。

### Behavior & Oracle

- 保护探针 `npx jest tests/unit/spec-plan-route-slim.test.js --runInBand` 在基线和候选均通过。
- 红绿缺陷探针逐一比较 agent 目录与 `default-plan.on_demand`。基线为 0/1，候选为 1/1，`defect_fixes_verified=1`。
- 候选 `verify --tier 0` 通过，`receipt_verified=true`，`degraded=[]`。

### Cost & Reviewability

本阶段没有真实厂商模型、A/A 校准、输入输出或推理 token、turns、工具成本和美元成本收据。新增资产只在条件分支注册，不增加默认规划热区。

### Field Outcome 与限制

建议 `adopt`，范围限于补齐条件 specialist seed 的按需注册。10 条既有 dangling directives 仍作为基线告警保留，未扩大本阶段范围。历史 `spec-plan` 评测夹具已从当前 checkout 移除，依赖这些夹具的旧测试仍会因缺少 `skills/spec-plan/evals/` 失败，本阶段没有把该既有缺口伪装成候选回归。未刷新宿主 runtime 镜像，因为本次只修改 source route contract。
