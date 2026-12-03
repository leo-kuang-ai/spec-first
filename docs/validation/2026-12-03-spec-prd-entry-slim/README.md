# `spec-prd` 入口瘦身与一跳引用重构验证记录（2026-12-03）

关联实施计划：[2026-12-03-001-refactor-spec-prd-entry-slim-plan.md](../../plans/2026-12-03-001-refactor-spec-prd-entry-slim-plan.md)
关联前置证据：[2026-12-02-core-handoffs-wave2/prd.md](../2026-12-02-core-handoffs-wave2/prd.md)

## 1. 结论摘要

- **源码与投影瘦身（已确认 / `confirmed`）**：`skills/spec-prd/SKILL.md` 从 `349` 行 / `69,655` 字节压降至 **`187` 行 / `26,830` 字节**（降幅 `-61.5%`），远低于 `36,000` 字节设计上限与 `40,108` 字节 Codex 实测截断线。
- **带行号单次读取（已确认 / `confirmed`）**：刷新 `.agents/skills/spec-prd/SKILL.md` 后，`cat -n .agents/skills/spec-prd/SKILL.md` 实测为 **`187` 行 / `28,139` 字节**（较 `40,108 B` 实测截断线留有 `11,969 B` 余量，较 `65,536 B` 工具上限留有 `37,397 B` 余量），可单次无截断完整读完中段产品决策权与文末 Phase 4 `finalize` 门禁。
- **一跳引用拆分与零膨胀（已确认 / `confirmed`）**：
  - 新增 `skills/spec-prd/references/phase1-analysis-and-closure.md`（`51` 行 / `14,207` 字节）
  - 新增 `skills/spec-prd/references/execution-protocols.md`（`78` 行 / `13,715` 字节）
  - 原 `skills/spec-prd/references/prd-readiness-lens.md` 保持未改动（`184` 行 / `34,560` 字节，`<= 35,000` 字节）
- **自动化验证（已确认 / `confirmed`）**：18 组 `spec-prd` 与 `plugin-modules` 单元/集成测试、入口预算检查（`lint:workflow-entry-budget`）、入口治理检查（`lint:skill-entrypoints`）、8 宿主 `spec-first init` 刷新及 `doctor --codex --claude` 均通过。
- **独立新会话自然入口实测（待执行 / `pending`）**：本会话未启动独立 Codex/宿主新会话执行未参与调优增量需求的自然入口实测（含正例总读量统计与负例触发测试）。因此实施计划状态保持 `active`，待独立新会话复验后补齐实测数据再关闭计划。

## 2. 体量与基线对比

| 指标 | 2026-12-02 基线 | 2026-12-03 瘦身后 | 变化 / 余量 |
| --- | ---: | ---: | --- |
| `skills/spec-prd/SKILL.md` 行数 | 349 行 | 187 行 | -46.4% |
| `skills/spec-prd/SKILL.md` 字节数 | 69,655 B | 26,830 B | -61.5%（低于 36,000 B 上限 9,170 B） |
| `cat -n .agents/skills/spec-prd/SKILL.md` 字节数 | 40,108 B（截断，丢失第 127–279 行）+ 31,587 B 恢复读 = 71,695 B | 28,139 B（无截断，0 恢复读） | -60.8%（低于 40,108 B 截断线 11,969 B） |
| `skills/spec-prd/references/prd-readiness-lens.md` | 34,560 B | 34,560 B | 0 B（未膨胀） |
| `workflow-entry-budget.json` 登记基线 | 349 行 / 69,655 B（无 route 登记） | 187 行 / 26,830 B（新增 `default-entry` 路由，11 个 `on_demand` 引用全部归类） | 强制防回涨 |

## 3. 已执行验证清单

1. **合同与集成测试（18 组套件全绿）**：
   - 新增：`tests/unit/spec-prd-entry-routing.test.js`
   - 既有：`tests/unit/plugin-modules.test.js`、`tests/unit/spec-prd-contracts.test.js`、`tests/unit/spec-prd-checkpoint-authoring.test.js`、`tests/unit/spec-prd-contract-reset-eval.test.js`、`tests/unit/spec-prd-contract-reset-evidence.test.js`、`tests/unit/spec-prd-decision-card-contracts.test.js`、`tests/unit/spec-prd-exit-safety.test.js`、`tests/unit/spec-prd-finalize-transition.test.js`、`tests/unit/spec-prd-finding-schema-freeze.test.js`、`tests/unit/spec-prd-hook-contracts.test.js`、`tests/unit/spec-prd-lite-profile-contracts.test.js`、`tests/unit/spec-prd-monthly-owner-eval.test.js`、`tests/unit/spec-prd-plan-handoff-contracts.test.js`、`tests/unit/spec-prd-template-assets.test.js`、`tests/unit/spec-prd-validate-mode.test.js`、`tests/integration/spec-prd-contract-reset-isolation.integration.test.js`、`tests/integration/spec-prd-contract-reset-replay.integration.test.js`
2. **入口治理与预算 lint**：
   - `npm run lint:workflow-entry-budget`：`35 skills, 3 routes, 0 failures`（`spec-prd`：`187` 行，引用池 `2034` 行 / `11` 个文件，`default-entry=187`）
   - `npm run lint:skill-entrypoints`：`488 files scanned`，0 报错
3. **8 宿主运行时投影与诊断**：
   - `node bin/spec-first.js init --<host> -y`（`codex`、`claude`、`cursor`、`kiro`、`qoder`、`opencode`、`zcode`、`pi`）全部退出码 0
   - `diff -u skills/spec-prd/SKILL.md .agents/skills/spec-prd/SKILL.md` 零差异
   - `node bin/spec-first.js doctor --codex --claude`：双宿主状态均为`正常`

## 4. 待补齐项：独立新会话自然入口实测（U4 剩余门禁）

请在全新 Codex 会话（或目标宿主新会话）中执行以下两组自然入口采样并回填本节：

1. **正例（未参与调优的新增量需求，`create` 或 `refine`）**：
   - 记录实际 `cat -n .agents/skills/spec-prd/SKILL.md` 是否 0 截断、0 恢复读。
   - 记录主流程总读取字节数（`SKILL.md` + 本次实际加载的 `references/*.md` 合计）。
   - 验证模型是否自然遵守唯一人类决策者、Decision Card 持久化、Closure-disposition razor 及 Phase 4 `finalize-prd-artifact.js` 门禁。
2. **负例（轻量 `validate` 或 `route-out` 场景）**：
   - 验证模型不加载 `references/phase1-analysis-and-closure.md`（或仅按需加载 `prd-readiness-lens.md`），不触发不必要读取膨胀。
