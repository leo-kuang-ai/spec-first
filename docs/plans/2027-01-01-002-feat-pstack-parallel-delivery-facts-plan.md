# PStack 并行交付只读事实机制集成计划

- 状态：completed（本计划范围）
- target_repo：`/Users/kuang/xiaobu/spec-first`
- 输入来源：`/Users/kuang/knowledge/ai-coding-harness/pstack`，当前镜像提交 `b5c32a3cc6cf2cefbaf1e5c35b933d614635ad5f`，插件版本 `0.15.51`
- 目标用户：并行维护多个 PR/stack、需要清理历史 worktree、以及跨会话恢复被中断任务的研发人员与工作流维护者

## Goal Capsule

把 PStack 中“只读事实观察 + 人类决定动作”的两项并行交付机制吸收到 spec-first 现有 owner 中：`spec-lfg` 获得只读的多 PR 队列观察器，`spec-worktree` 获得只读的 worktree 清理审计，`spec-handoff` 补齐“在安全边界停下并记录部分/在途状态”的交接约束。三者均只准备可复核事实，不新增第二套 ready 状态、不授予删除/合并/推送权限。

## 现状与范围

- 已有能力：`spec-lfg` 已有单 PR CAS watch 状态机（`pr-watch-loop.md`）与交付收尾（`shipping-tail.md`）；`spec-worktree` 已有 `detect`/`create`/`isolate` 包装与只读检测合同；`spec-handoff` 已有不可变 artifact 与 resume 校验。
- 本次缺口：多 PR stack / 固定队列只能逐个 PR 观察，没有只读的队列聚合事实；清理 `.worktrees/*` 缺少结构化分类；handoff 创建面没有明确“部分写入 / 在途副作用”的记录要求。
- 不纳入：复制 PStack 的聊天/会话记录扫描（违反 spec-first 不跨会话读 transcript 的边界）、默认联网 fetch、自动删除 worktree 或分支、第二套 `ready` 判定、PR 合并/推送等外部写入、generated runtime 重建。

## 设计决策

1. **只读、事实优先、可降级。** 两个脚本只运行只读 git/gh 命令；未知或不可用数据永远不升级为 `safe`/ready；错误以结构化 JSON 与稳定退出码返回。
2. **队列摘要只聚合，不替代单 PR 判定。** `pr-queue-watch.cjs` 输出每 PR 的 `observedAt` 与 head/base 身份事实；`READY`/`looks-ready` 均为 advisory，合并权限仍归现有 `spec-lfg` 单 PR CAS 状态机；阻塞项路由到现有 owner（`spec-resolve-pr-feedback`、`spec-debug`）。
3. **分桶建议不是删除权限。** `worktree-audit.cjs` 的 `hold-wip | hold-locked | hold-open-pr | review | safe` 只是建议；脚本不删除、不读会话、默认不联网（`--fetch` 显式选择加入），未跟踪文件永不进入 `safe`。
4. **许可证与差异记录随代码发布。** 两份改编脚本旁各放 `pstack-*-NOTICE.md`（MIT 文本 + 上游基线提交 + 逐条本地差异），随 `skills/` 发布包一起分发。
5. **复用现有入口与 allowed-tools。** 队列观察挂在 `spec-lfg` 现有参考文档；worktree 审计通过 `worktree-manager.sh audit` 子命令暴露，沿用既有 `Bash(bash *worktree-manager.sh*)` 包装模式，不新增宿主权限面。

## 实施单元与验收

### U1 PR 队列只读观察（`spec-lfg`）

- 新增 `skills/spec-lfg/scripts/pr-queue-watch.cjs`（单文件零依赖 Node ≥20 CommonJS，改编自 PStack `watch-pr`）、`skills/spec-lfg/scripts/pstack-watch-pr-NOTICE.md`、`skills/spec-lfg/references/pr-queue-watch.md` 和 `tests/unit/spec-lfg-pr-queue-watch.test.js`。
- 更新 `skills/spec-lfg/references/pr-watch-loop.md`、`shipping-tail.md` 指向队列观察入口；登记 `workflow-entry-budget.json` 的 `spec-lfg` 预算与 `on_demand`。
- 验收：`single|stack|queued-stack` 三模式与 `--status-only` 可用；只读 gh/git 命令白名单在假 `gh` 端到端测试中被断言；退出码 0/2/3/4/5/6/7/64 与 PStack 语义一致；每行带 `observedAt`、`baseRefOid`、`headRepository`、`isCrossRepository`；`READY` 不产生任何合并动作。

### U2 worktree 只读清理审计（`spec-worktree`）

- 新增 `skills/spec-worktree/scripts/worktree-audit.cjs`、`skills/spec-worktree/scripts/pstack-worktree-audit-NOTICE.md`、`skills/spec-worktree/references/audit.md` 和 `tests/unit/spec-worktree-audit.test.js`；在 `worktree-manager.sh` 增加 `audit` 子命令与 usage；`SKILL.md` 加入最小入口与包装示例。
- 更新 `workflow-entry-budget.json` 的 `spec-worktree` 预算与该路由 `on_demand`，并同步 `tests/unit/spec-worktree-route-slim.test.js` 的字面上限。
- 验收：默认输出 `spec-worktree-audit.v1` JSON，`--pretty` 输出表格；`hold-wip`/`hold-locked`/`hold-open-pr`/`review`/`safe` 五桶由真实 git fixture 覆盖；`gh` 不可用或 JSON 损坏时降级为 `pr_lookup: unavailable` 且未合并工作树保持 `review`；`--fetch` 是唯一联网路径且失败转 `fetch_warning`；不扫描会话记录；执行前后 `git worktree list`、分支列表与工作区文件不变。

### U3 handoff 安全边界记录（`spec-handoff`）

- 在 `skills/spec-handoff/references/create.md` 增加要求在安全边界停下并记录部分写入、在途副作用与可重试操作的约束；在 `resume.md` 增加恢复时对 done/partial/in-flight 分类后再重试副作用的检查。
- 更新 `workflow-entry-budget.json` 的 `spec-handoff.total_md_max_bytes`。
- 验收：`tests/unit/spec-handoff-contracts.test.js` 与预算 lint 保持通过；不改变 `SKILL.md` 入口体量与授权边界。

### U4 文档与发布面

- 新增本计划；在 `CHANGELOG.md` 增加 2027-01-01 第二批 `(user-visible)` 条目；更新 `docs/pstack/` 两份方案当前状态；不运行 `spec-first init`，不手改任何 generated runtime mirror。

## 验证计划

- 最窄检查：`npx jest tests/unit/spec-lfg-pr-queue-watch.test.js tests/unit/spec-worktree-audit.test.js tests/unit/spec-lfg-contracts.test.js tests/unit/spec-lfg-pr-watch-state.test.js tests/unit/spec-lfg-patch-equivalence.test.js tests/unit/spec-worktree-contracts.test.js tests/unit/spec-worktree-route-slim.test.js tests/unit/spec-handoff-contracts.test.js tests/unit/workflow-entry-budget.test.js --runInBand`。
- 静态门禁：`npm run typecheck`、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget`、`git diff --check`。
- 真实行为：临时 Git 仓库中创建多 worktree（merged / wip / scratch / unmerged / locked / detached）并跑审计；POSIX 假 `gh` shim 验证 PR 队列观察的只读命令面与 worktree 审计的 PR 降级路径。
- 未验证范围：真实 GitHub 仓库上的 `gh` 现场调用、真实多 PR 队列等待/重试时序、Windows 上的 POSIX shim 路径、宿主会话缓存刷新与现场收益变化。

## 完成判据

- U1–U4 源码、NOTICE、参考文档、测试与预算登记可从当前 checkout 直接复核。
- 队列观察不产生第二套 ready 状态；worktree 审计不删除任何对象且默认不联网；handoff 仍只记录已验证事实。
- 既有 `spec-lfg`、`spec-worktree`、`spec-handoff` 合同测试与工作流入口预算门禁保持通过。
