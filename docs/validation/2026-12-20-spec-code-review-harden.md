# spec-code-review 优化与验证记录

本轮使用 `spec-harden mode:apply goal:combined`，已将候选机械落回当前主工作树。采用范围为已复现的任务归属缺陷修复、入口精简及完成记录指导对齐。真实模型评审质量、跨模型泛化和运行成本保持 `unmeasured`。

执行日期为 2026-12-20，宿主为 Codex。源基线提交为 `1c569493ef8518cf26406d82fa8b62219b019ff6`，工作分支为 `leo-2026-12-07-pstack`。目标源目录为 `skills/spec-code-review/`，隔离候选位于 `.worktrees/review-task-20261220a`。

## 改动与适配思路

| 文件 | 本次变化 | 消费者与可观察结果 |
| --- | --- | --- |
| `SKILL.md` | 合并重复规则，明确 inline 与已获准派发的读取路径，精简 description 并保留显式本地应用触发 | 用户、入口路由与宿主投影继续获得参数、授权边界、执行路径和完成合同 |
| `references/scope-task.md` | 明确重命名归属需要旧、新双端点，并说明 Git snapshot 的旧路径单列在 `renamed_files` | `spec-work` 的任务必需审查与人工审查使用完整任务范围 |
| `scripts/findings-mechanics.py` | 在集合操作前验证路径类型，要求重命名含旧路径，拒绝其他变更携带非空旧路径 | 非法任务归属返回 `Not ready`、取消 required gate 资格并清空可执行发现队列 |
| `references/finish-review.md` | finalize 示例传入实际 dispatch/validation 记录，对齐 verification evidence 字段及状态 | 下游获得真实验证与派发记录，明确记录失败的降级状态 |
| `tests/unit/spec-code-review-prevention.test.js` | 增加四个真实 Git 重命名夹具回归场景，每个先验证完整归属可以通过 | 同时检查就绪判定、任务 gate 资格及发现队列 |

采用的能力分工是由脚本约束可机械判定的输入与范围，模型负责意图、调用方后果和反例判断。入口保留目标、边界、按条件读取和出口合同，减少多处重复维护。persona 与条件专家保持受保护状态，其逐项语义表现仍待实测。

## Structure

扫描使用既有 `src/cli/contracts/workflow-entry-budget.json` 作为路线合同，优化目标全程保持 `combined`。扫描清单覆盖 49 个唯一文件，其中 42 个进入 prose 统计。本次修改四个 Skill 源文件，其余 45 个逐文件登记为 `protect`，具体证据范围见本地 `file-ledger.json`。该清单记录库存与处置，语义证据缺口以 `[BLIND]` 标注。

| 指标 | 基线 | 交付版本 |
| --- | --- | --- |
| description 字符 | 324 | 255 |
| description 估算 Tokens | 82 | 64 |
| prose 总字节 | 270,574 | 269,633 |
| active hot 字节 | 44,132 | 43,050 |
| hot followed 净变化 | — | −941 B / −236 估算 Tokens / −1.83% |
| 路线层级变化 | — | 0 |

`scope-task.md` 增长的 141 B 已计入 hot followed 成本。默认显示的 70% 压缩目标仅属 CLI 信息，用户未指定压缩比例。本轮保持原预算合同和受保护锚点。

九宿主只读投影预检通过，覆盖 Claude、Codex、Cursor、Kiro、Qoder、OpenCode、ZCode、Pi 和 AGY，issues 为 0。

扫描器报告的 sibling 词面重叠从一项变为零项。当前 `has_exclusion_cue` 为 false，人工读取确认 description 仍明确将已知故障和既有 PR 评论分别路由至对应入口。该词面传感器结果仅代表静态检测，路由行为评测状态为 `not_run`。

## Behavior & Oracle

四个缺陷场景在候选编辑前写入测试并冻结到 baseline，然后在原实现上取得 RED。验证面变化已显性记录为 `oracle_surface_modified: true`，涉及新增测试及承担审查校验职责的 finalizer。旧断言保持完整，本次 baseline、A/B 和封存之间的 ruler 摘要一致。

冻结测试摘要为 `87cdc02619976ee491c5d9ef75333fe93c7cf51d336c66fe5ee6e9d8623e5b5e`。

| 场景或检查 | 原实现 | 候选与交付版本 |
| --- | --- | --- |
| 重命名缺失旧路径 | 错误放行 | 拒绝并取消任务 gate 资格 |
| 重命名旧路径为 null | 错误放行 | 拒绝并取消任务 gate 资格 |
| 非重命名携带旧路径 | 错误放行 | 拒绝并取消任务 gate 资格 |
| 新增路径为数组 | TypeError | 受控拒绝并保持结果可用 |
| 同一夹具的完整重命名双端点 | 通过 | 通过 |
| A/B 保护探针 | 53 项通过 | 53 项通过 |
| 扩大检查 | — | 隔离候选与落回版本均为 12 组、205 项通过 |

A/B 使用确定性本地命令与 `k=1`。一个 defect probe 内包含四个失败模式，因此 `defect_fixes_verified=1`。聚合 verdict 为 `verified_equivalent`，缺陷探针 verdict 为 `defect_fixed`。候选封存与主工作树封存均通过，`receipt_verified=true`、`ratchet_enforced=true`、`degraded=[]`，应用无冲突。未使用 ruler 例外或锚点退役例外。

最终树还通过 `npm run typecheck`、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget` 和差异空白检查。205 项检查覆盖审查机制、预防回归、规则锚点、peer runner、远端 PR、派发授权、项目图消费、预算、插件模块与 Python runtime。验证范围采用本次影响面的聚焦检查。

## Cost & Reviewability

静态压缩为 941 B，修改集中在四个源文件和一个回归测试文件。description 的估算成本由 82 降至 64 Tokens。真实 input/output/reasoning tokens、turns、工具成本、美元成本、检索、compaction 与恢复指标均为 `unmeasured`。A/A 校准为 `not_run`，本轮使用确定性检查。

## Field Outcome 与剩余工作

本轮决策为 `adopt`，适用范围限于本地源修复与结构精简。完成记录指导的变化与当前 finalizer 合同对齐，真实模型正确携带记录的成功率仍待验证。

- `fresh_source_eval=not_run`，原因为 `dispatch_authorization_missing`。当前执行采用源码读取、合同测试与确定性 A/B，独立 reviewer 和验证面独立复核状态均为 `not_run`。
- Claude/OpenAI 或其他厂商模型的 fresh-session 行为 A/B、冻结 holdout、路由与评审质量指标均为 `not_run`。已有 Git 夹具证明本地脚本行为。真实模型任务表现需要另行验证。
- 所有 persona 的逐项语义表现保留 `[BLIND]` 缺口。模型升级消融与大范围删除规则暂缓，重估条件为获得授权的真实模型执行器、独立评分及正反例任务集。
- 既有五项 dangling directive 告警已披露。其中三项为扫描器无法解析的 `SKILL_DIR` 变量引用，一项为仅在存在时读取的 `critical-patterns.md`，一项为说明祖先规则适用范围的示例路径 `skills/AGENTS.md`。实际必需材料读取失败仍须按原合同报告证据缺口。
- `fullstack-seam-reviewer.md` 的 cache-busting 告警经读取定位到对被审代码使用 `Date.now`/`Math.random` 的风险检查，属于传感器词面误报，原文保留。
- 宿主 runtime 镜像同步、commit、push 和外部模型调用均为 `not_run`。交付物位于 source，既有会话缓存与镜像需要后续按授权刷新。

## 复验材料

本地完整证据根目录为 `.spec-first/workflows/spec-harden/spec-first/review-task-20261220a/`。保留的隔离 worktree 用于复验，以下材料同时归档到证据根目录。

- `baseline.json`、`cases.json` 和 `file-ledger.json` 记录基线、冻结场景、逐文件处置及内容摘要。
- `red-final.log`、`bench.json`、`candidate-expanded.log`、`delivered-unit.log` 记录实际红绿对照和检查结果。
- `preflight.json`、`candidate-verify.json`、`delivered-verify.json`、`delivered-scan.json` 记录投影、封存与静态指标。
- `stage-patch.json`、`patch/`、`changes.patch`、`apply.json`、`apply-journal.json` 记录候选和机械应用。
- `semantic-review-status.json` 显示验证面变化与独立语义验证状态，`delivery-manifest.json` 绑定交付文件、日志及既有工作保护检查。

重放封存可运行以下命令。基线及收据使用本地归档副本，检查当前源码与交付时的一致性。

```sh
node skills/spec-harden/scripts/harden-ir.cjs verify --tier 0 \
  --repo . \
  --baseline .spec-first/workflows/spec-harden/spec-first/review-task-20261220a/baseline.json \
  --bench-receipt .spec-first/workflows/spec-harden/spec-first/review-task-20261220a/bench.json \
  --goal combined --ratchet --json
```
