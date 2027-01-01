# PStack 会话接管恢复对账机制集成计划

- 状态：completed（本计划范围）
- target_repo：`/Users/kuang/xiaobu/spec-first`
- 输入来源：`/Users/kuang/knowledge/ai-coding-harness/pstack`，当前镜像提交 `b5c32a3cc6cf2cefbaf1e5c35b933d614635ad5f`，插件版本 `0.15.51`；对应 `poteto-mode/playbooks/session-pickup.md`、`pause-safely.md` 与 `principle-make-operations-idempotent` 的恢复/幂等要求
- 目标用户：在 `spec-work` 运行被中断后由新会话接管、需要判断旧验证证据是否仍有效以及哪些单元可以安全继续的研发人员与工作流维护者

## Goal Capsule

把已有的 `run.json`、append-only `state/<generation>.json`、`decisions.jsonl` 与 `working-tree-fingerprint.cjs` 串成一次**只读恢复对账**：`spec-first internal spec-work-recovery reconcile` 用确定性事实回答“这是同一个工作树吗、哪些证据已失效、哪些单元可以继续、哪些必须先对账副作用”，不新增状态机、不写文件、不重试任何副作用。这样中断后的新会话不必靠历史叙述猜测进度，也不会把旧验证证据直接套用到已漂移的树上。

## 现状与范围

- 已有能力：`spec-work-run-artifact` 提供不可变 `run.json`、CAS 追加 state snapshot 与 `worktree_identity` 字段；`spec-work-decision-log` 提供 hash-chained `decisions.jsonl`；`working-tree-fingerprint.cjs` 提供当前树指纹；`spec-handoff resume` 已要求对账 HEAD/dirty/证据并分类 done/partial/in-flight。
- 本次缺口：上述状态与 ledger 只有写入和原样读取，没有面向恢复的消费方；`worktree_identity.dirty_fingerprint` 的生成公式在文档中未统一；新会话无法一条命令得到“身份是否漂移 + 证据是否过期 + 下一步建议”。
- 不纳入：自动执行重试/回滚/删除、启动或探测后台进程、读取其他会话 transcript、修改 run state 或 ledger、新增公共 workflow 入口、generated runtime 重建、外部 Forge API 调用。

## 设计决策

1. **只读、建议而非执行。** `reconcile` 只读取 run artifact、最新有效 state snapshot、decision ledger 与当前 Git 指纹，输出 `advisory_only: true` / `read_only: true` 的 JSON；不写任何文件，不授予重试、提交或落地权限。
2. **状态仍是权威，ledger 只是补充。** ledger 损坏时报告 `ledger.status: invalid` 与 limitation，但仍依据 state 完成工作树与 unit 对账；不会因为 ledger 异常而改写或推翻 state。
3. **证据时效显式建模。** 只有 `identity.status: match` 时，已确认通过的 unit 才是 `evidence_currency: current`；commit 或 dirty 漂移后降级为 `stale`，无基线或身份不可计算时为 `unknown`，统一建议 `reverify`。`running/failed/blocked/unknown` 与不一致的 verification 状态建议 `reconcile-before-retry`，要求先分类 done/partial/in-flight。
4. **统一身份公式。** `worktree_identity` 直接取 `working-tree-fingerprint.cjs`：`repo_root`、`git_head = head_sha`、`dirty_fingerprint = fingerprint` 去掉 `sha256:` 前缀；`.spec-first/workflows/` 未 gitignore 时显式报告 `workflows-artifacts-not-ignored`，避免把 state 写入本身误判为代码漂移。
5. **输出自校验 + 默认选择最新 run。** producer 用 `spec-work-recovery-reconciliation.schema.json` 自校验输出；省略 `--workspace-slug/--run-id` 时选择最新 `run.json` 并在 `selection.selected_by` 写明 `latest`，显式选择时写明 `explicit`。

## 实施单元与验收

### U1 恢复对账 helper 与输出合同

- 新增 `src/cli/helpers/spec-work-recovery.js`，注册 `spec-first internal spec-work-recovery reconcile`；新增 `docs/contracts/workflows/spec-work-recovery-reconciliation.schema.json` 与 `tests/unit/spec-work-recovery.test.js`。
- 验收：match / drifted（commit 漂移与仅 dirty 漂移）/ no-baseline / unavailable 四类身份状态由真实 Git fixture 覆盖；`passed`、`pending`、`running`、`failed` 与不一致 verification 的 action/currency 分类逐项断言；ledger 正常与篡改后降级可读；最新/显式 run 选择与非法 selector 退出码（2）断言；未 gitignore 场景报告 limitation；执行前后 `.spec-first/workflows/` 文件与 `git status --porcelain` 不变；内部 CLI 与真实 `bin/spec-first.js` 均可达。

### U2 入口接线与身份公式统一

- 在 `skills/spec-work/references/parallel-and-recovery-details.md` 增加会话接管调用步骤与 `worktree_identity` 计算方式；在 `skills/spec-handoff/references/resume.md` 接入恢复时的只读 reconcile 调用；更新 `docs/user-guide/04-workflows-artifacts-map.md` 与 `docs/contracts/workflows/README.md`。
- 验收：`workflow-entry-budget.json` 只增加 `spec-work` 与 `spec-handoff` 的 `total_md_max_bytes`（必读路由与 SKILL.md 不变），`npm run lint:workflow-entry-budget` 通过；`spec-handoff-contracts` 与 `spec-work-route-slim` 保持通过。

### U3 文档、台账与发布面

- 新增本计划；在 `CHANGELOG.md` 增加 2027-01-01 第三批 `(user-visible)` 条目；更新 `docs/pstack/` 两份方案的当前状态，按既有 §5 的 M0–M5 对齐阶段归属与未闭包清单；运行 `npm run docs:runtime-catalog` 刷新能力目录；不运行 `spec-first init`，不手改任何 generated runtime mirror。

## 验证计划

- 最窄检查：`npx jest tests/unit/spec-work-recovery.test.js tests/unit/spec-work-run-artifact-producer.test.js tests/unit/spec-work-run-artifact-contract.test.js tests/unit/spec-work-decision-log.test.js tests/unit/spec-work-route-slim.test.js tests/unit/spec-handoff-contracts.test.js tests/unit/workflow-entry-budget.test.js tests/unit/changelog-format.test.js --runInBand`。
- 静态门禁：`npm run typecheck`、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget`、`git diff --check`、`npm pack --dry-run --json` 核对新文件进入发布包。
- 真实行为：临时 Git fixture 真实 commit / dirty / untracked / no-commit 场景；真实 `bin/spec-first.js internal spec-work-recovery reconcile` 子进程调用。
- 未验证范围：真实长任务跨会话中断现场、Windows 路径与 git 行为、宿主会话缓存刷新、外部 Forge/模型收益与现场成本变化。

## 完成判据

- U1–U3 源码、schema、测试、入口文档与目录可从当前 checkout 直接复核。
- 命令在 drifted/no-baseline/unavailable/ledger-invalid 下都返回结构化事实而非崩溃或静默；任何场景都不写文件、不重试副作用。
- 既有 run artifact、decision ledger、handoff 与工作流入口预算门禁保持通过。
