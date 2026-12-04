---
title: "spec-prd 入口瘦身与一跳引用重构 - Plan"
type: refactor
date: 2026-12-03
status: completed
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# spec-prd 入口瘦身与一跳引用重构 - Plan

## Goal Capsule

把 `skills/spec-prd/SKILL.md` 从当前的 **349 行 / 69,655 字节** 精简到 **≤ 36,000 字节（约 160–210 行）**——同时压在宿主单次工具输出硬截断墙（`65,536 B`）与 Codex 实测实际呈给模型的返回截断线（`40,108 B`，扣除带行号前缀约 `1.5–2 KB` 留足 ≥4 KB 安全余量）以下，彻底消除首读截掉中段（产品决定权）及 `31,587 B` 恢复回读，同时保证 **14 份现有合同单测/集成测试零回归、8 宿主投射一致、真实需求交接质量与总读量零退步**。

- **上游依据**：[核心 Skill 交接 Wave 1 计划](2026-11-27-001-refactor-core-skill-handoffs-plan.md) · [Wave 2 试点计划](2026-12-02-003-core-skill-handoffs-wave2-plan.md) · [强模型时代核心 Skill 演化路线图](../methodology/强模型时代核心Skill演化路线图.md) · [12 月 2 日 PRD 截断实测](../validation/2026-12-02-core-handoffs-wave2/prd.md)
- **核心原则**：区分**每次必用的精简内核（留入口）**与**条件触发的重型细则（一跳下沉至 `references/`）**，**不删硬门禁、不删单测强断言句、不撑大已有 34.5 KB 的 `prd-readiness-lens.md`、不改变 `spec-prd` 的产物格式与 `finalize` 契约**。

---

## Product Contract

### Requirements

- **R1（首读零截断）**：在目标宿主自然入口单次带行号读取 `skills/spec-prd/SKILL.md` 时，模型一次完整获得全篇内容（含开头边界、中段产品决定权与末尾 `Phase 4` 交接及 `finalize` 命令），不触发截断提示，不再需要中段恢复回读。
- **R2（一跳可达与按需加载）**：所有下沉的过程细则在 `skills/spec-prd/SKILL.md` 的 `Reference Trigger Map` 与对应 Phase 位置均有一跳可达指针与清晰触发时点；不引入二级嵌套引用链，且普通轻量场景（如 `validate` / 只读交接）可避开重型细则。
- **R3（合同测试与预算零回归）**：所有 14 份关联 `spec-prd` 的现有单测/集成测试、`npm run lint:workflow-entry-budget`（含 `spec-prd` 路由归类校验）、`npm run lint:skill-entrypoints` 与 8 宿主投射全部通过，且预算清单收紧新上限（`<= 36,000 B`）防止体量回弹。
- **R4（真实需求交接质量与总读量零退步）**：在未参与调优的真实增量需求自然入口复验中，接手者保住原始业务验例、负责人待决权与 `finalize` 收据，且同时计量总读量（入口 + 所有按需加载引用），通过正例（`create/refine` 真触发不漏载）与负例（轻量 `validate` 避开重型细则）核验。

### Scope Boundaries（非目标）

- **不改变** `spec-prd` 的 PRD 输出模板（`prd-output-template.md`）、`check-prd-artifact.js` / `finalize-prd-artifact.js` 校验逻辑、或 `spec-plan` 消费兼容路径。
- **不改动** `skills/spec-prd/evals/` 的业务判分规则（仅在拆分影响路径定位时核对不破）。
- **不手改** `.agents/`、`.claude/`、`.codex/` 等 generated runtime 目录；统一通过 `spec-first init` 从源码重新生成。

---

## Planning Contract

### Key Technical Decisions

| 决策 | 内容与依据 | 对应需求 |
|---|---|---|
| **KTD1 · 留必用内核、沉条件细则，不撑大既有大文件** | 磁盘解剖显示 `SKILL.md`（69,655 B）中 `Phase 1` 占 `19,336 B`，`Phase 4` 占 `7,166 B`，UX/Decision Card/Stop Points/Blacklist 合计 `12,857 B`，且既有 `prd-readiness-lens.md` 已达 `34,560 B` 不可继续塞入。按三处切分：① 新建 `skills/spec-prd/references/phase1-analysis-and-closure.md` 承接 Phase 1 重型细则（`Pre-PRD Clarification Loop` 展开、`Requirement Analysis Gate` 完整字段与兼容标签、`Closure-disposition razor` 与 `closure_state` 辨析、`owner-*` 逐条绑定、`Push-Right Brief`、`Owner-answer fidelity`、设计源降级细则，入口保留必用精简内核与硬断言，省 ~16 KB）；② 新建 `skills/spec-prd/references/execution-protocols.md` 承接 `User-Visible Execution UX Protocol`、`Run-Local Decision Card` 字段详解、`Canonical: Four Legal Stop Points` 展开例、`Failure-Mode Blacklist` 详细反例及 `Phase 4` 确需保留的展开说明（入口保留紧凑摘要与 4 个停止点枚举，省 ~13–14 KB）；③ `Phase 4` 与 `prd-readiness-lens.md` 重复的复述直接去重而非再塞入 `prd-readiness-lens.md`（省 ~4–5 KB）。**所有被现有 14 份测试直接断言的硬约束句原样留在 `SKILL.md`**。 | R1、R2、R3 |
| **KTD2 · 收紧预算基线（<=36 KB）+ 路由归类与双向守卫测试** | 在 `src/cli/contracts/workflow-entry-budget.json` 将 `spec-prd` 的 `skill_md_max_lines` / `skill_md_max_bytes` 收紧至新实测值（字节 `<= 36000`），并评估在 `routes` 下为 `spec-prd` 登记必读/按需归类；新增 `tests/unit/spec-prd-entry-routing.test.js` 断言 `SKILL.md <= 36000 B`、`Reference Trigger Map` 与对应 Phase 指向新下沉文件且目标非空。 | R1、R2、R3 |
| **KTD3 · 总读量 + 正反例自然入口复验** | 仅看静态字节不够证明无转移性回读；U4 同时计量总指导读量（`SKILL.md` + 实际触发读取的所有 `references/` 字节之和），核对首读 0 截断（含中段产品决定权与末尾 Phase 4 约束），并验证正例（`create/refine` 真触发不漏载）与负例（轻量 `validate` 避开重型细则）。 | R1、R4 |

### 需原样守护的现有消费者测试（14 份）

实施 U1 前核对，改动后必须全部通过：
- `tests/unit/spec-prd-contracts.test.js`
- `tests/unit/spec-prd-checkpoint-authoring.test.js`
- `tests/unit/requirements-language-promotion-contracts.test.js`
- `tests/unit/skill-content-decision-contracts.test.js`
- `tests/unit/plugin-modules.test.js`
- `tests/unit/spec-prd-validate-mode.test.js`
- `tests/unit/eval-fixture-contracts.test.js`
- `tests/unit/spec-prd-template-assets.test.js`
- `tests/unit/spec-prd-plan-handoff-contracts.test.js`
- `tests/unit/spec-prd-lite-profile-contracts.test.js`
- `tests/unit/spec-prd-hook-contracts.test.js`
- `tests/unit/core-skill-handoff-boundaries.test.js`
- `tests/unit/spec-prd-contract-reset-evidence.test.js`
- `tests/integration/spec-prd-contract-reset-replay.integration.test.js`

---

## Implementation Units

### U1. 拆分 `skills/spec-prd/SKILL.md` 超长过程细则至一跳引用

- **目标与依赖**：R1、R2、KTD1。
- **涉及文件**：
  - `skills/spec-prd/SKILL.md`（精简至 `≤ 36,000 B`，保留每次必用内核、硬门禁与全部单测断言句，更新 `Reference Trigger Map` 与 Phase 1/4 一跳指针）
  - `skills/spec-prd/references/phase1-analysis-and-closure.md`（新建，原文搬迁 Phase 1 详细分析与闭环剃刀）
  - `skills/spec-prd/references/execution-protocols.md`（新建，原文搬迁 UX Protocol / Decision Card 展开 / Four Legal Stop Points 展开 / Failure-Mode Blacklist 细则及 Phase 4 确需保留的展开说明，不撑大 `prd-readiness-lens.md`）
- **Execution note**：逐段搬迁而非自由改写，防止丢失原始边界词；搬迁前核对上列 14 份测试的 `toContain` / `toMatch` 字符串，确保所有入口强断言留在 `SKILL.md`。
- **验证**：`wc -c skills/spec-prd/SKILL.md` 确认 `<= 36000`；运行 `npm run lint:skill-entrypoints`。

### U2. 收紧预算基线并补齐入口路由与体积守卫单测

- **目标与依赖**：R2、R3、KTD2。依赖 U1 完成。
- **涉及文件**：
  - `src/cli/contracts/workflow-entry-budget.json`（将 `spec-prd` 的 `skill_md_max_lines` / `skill_md_max_bytes` 收紧至 U1 实测值，字节 `<= 36000`，并在 `routes` 登记 `spec-prd` 必读/按需归类）
  - `tests/unit/spec-prd-entry-routing.test.js`（新建，断言 `skills/spec-prd/SKILL.md` 字节数 `<= 36000`、`Reference Trigger Map` 与 Phase 1 均指向 `references/phase1-analysis-and-closure.md` 和 `references/execution-protocols.md`、且两份引用文件存在并包含核心小节）
- **验证**：运行全部 14 份既有 `spec-prd` 关联测试 + 新建 `tests/unit/spec-prd-entry-routing.test.js` + `npm run lint:workflow-entry-budget`。

### U3. 刷新本仓宿主 Runtime 投影并核对零漂移

- **目标与依赖**：R3、KTD3。依赖 U2 全绿。
- **涉及动作**：运行 `node bin/spec-first.js init --<host> -y` 刷新本仓已安装宿主（`codex`、`claude`、`cursor`、`kiro`、`qoder`、`opencode`、`zcode`、`pi`），核对 `.agents/skills/spec-prd/SKILL.md` 及新增 `references/` 与 `skills/spec-prd/` 零差异，运行 `node bin/spec-first.js doctor --codex --claude`。

### U4. 目标宿主自然入口复验与归档

- **目标与依赖**：R1、R4、KTD3。依赖 U3 完成。
- **涉及文件**：
  - `docs/validation/2026-12-03-spec-prd-entry-slim/README.md`（新建，记录带行号首读字节、是否截断、中段决定权与末尾 Phase 4 约束完整性、总指导读量 = 入口 + 按需引用之和、正例真触发与负例避读核验，与 12 月 2 日基线对比）
  - `docs/plans/2026-12-02-003-core-skill-handoffs-wave2-plan.md`（在执行结果区追加本次 PRD 入口瘦身实证引用）
  - `CHANGELOG.md`（登记本次 `spec-prd` 入口瘦身与回归验证）
- **回退条件**：若自然入口复验出现漏载 Phase 1 闭环剃刀、越权代拍板、错误就绪声明，或因拆分产生大于节省量的转移性回读，恢复对应下沉段落并保留反例。

---

## Verification Contract

| 单元 | 验证命令与观测项 | 通过标准 |
|---|---|---|
| U1 + U2 | `npm run test:jest -- --runInBand --runTestsByPath tests/unit/spec-prd-entry-routing.test.js tests/unit/spec-prd-contracts.test.js tests/unit/spec-prd-checkpoint-authoring.test.js tests/unit/requirements-language-promotion-contracts.test.js tests/unit/skill-content-decision-contracts.test.js tests/unit/plugin-modules.test.js tests/unit/spec-prd-validate-mode.test.js tests/unit/eval-fixture-contracts.test.js tests/unit/spec-prd-template-assets.test.js tests/unit/spec-prd-plan-handoff-contracts.test.js tests/unit/spec-prd-lite-profile-contracts.test.js tests/unit/spec-prd-hook-contracts.test.js tests/unit/core-skill-handoff-boundaries.test.js tests/unit/spec-prd-contract-reset-evidence.test.js tests/integration/spec-prd-contract-reset-replay.integration.test.js` + `npm run lint:workflow-entry-budget` + `npm run lint:skill-entrypoints` | 全部 15 个测试 suites 100% 通过，`SKILL.md` `<= 36,000 B`，预算（含 `spec-prd` 路由归类）与入口 lint 0 失败 |
| U3 | `node bin/spec-first.js doctor --codex --claude` + `diff -u skills/spec-prd/SKILL.md .agents/skills/spec-prd/SKILL.md` | `doctor` 返回可用/正常，`diff` 为空，新增 `references/` 已正确投射 |
| U4 | 目标宿主自然入口实跑 1 项未参与调优的真实增量需求（含正例真触发与轻量负例避读），并运行 `finalize-prd-artifact.js --check-only` | 带行号首读 0 截断、0 恢复回读，中段决定权与末尾 `Phase 4` 约束一次送达，总读量可核对，原始验例与负责人待决权零漏报 |

---

## Definition of Done

1. `skills/spec-prd/SKILL.md` 实测字节 `<= 36,000 B`，新下沉两份参考文件均在 `Reference Trigger Map` 一跳可达，`prd-readiness-lens.md` 未增大，`workflow-entry-budget.json` 已锁定新上限并登记 `spec-prd` 路由归类。
2. 全部 14 份既有 `spec-prd` 相关测试 + 新增入口路由测试 + 两项 lint 全部通过。
3. 本仓已安装宿主投影已通过 `spec-first init` 刷新且 `spec-first doctor` 通过。
4. 完成自然入口复验（或如实记录受限边界）并归档对比证据至 `docs/validation/2026-12-03-spec-prd-entry-slim/README.md`，同步 `CHANGELOG.md`；提交与推送另待用户授权。
