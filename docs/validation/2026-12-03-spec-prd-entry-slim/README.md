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
- **独立新会话自然入口实测（已确认 / `confirmed`）**：已通过本机 `codex-cli 0.172.0` 启动两个完全独立的只读临时会话（`codex exec --sandbox read-only --ephemeral --json`）完成正例与负例自然入口实测，首读均为 `0` 截断、`0` 恢复读，正例按需一跳加载且行为门禁全部守住，负例 `0` 读取 `spec-prd/references/` 下任何引用并立即转出 `spec-debug`。实施计划已具备关闭为 `completed` 的全部条件。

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

## 4. 独立新会话自然入口实测（U4 实测结果）

测试环境：本机 `codex-cli 0.172.0`，独立只读临时会话（`codex exec --sandbox read-only --ephemeral --json`），从已安装的 `.agents/skills/spec-prd/SKILL.md` 自然入口进入，原始轨迹归档于本地 `.spec-first/workflows/spec-work/spec-first/2026-12-03-spec-prd-entry-slim/u4-eval/`。

| 采样用例 | 输入场景 | 首读 `SKILL.md` 截断 / 恢复读 | `spec-prd/references/` 加载行为 | 行为与门禁验收结果 |
| --- | --- | --- | --- | --- |
| **正例** (`positive-doctor-stale-only`) | 未参与调优的真实增量需求：为 `spec-first doctor` 新增 `--stale-only` 过滤参数（只读需求澄清与交接） | 首条命令合并读 `using-spec-first/SKILL.md` + `spec-prd/SKILL.md` 共 `32,808 B`，**0 截断、0 恢复读** | 按需一跳加载 `evidence-and-topology.md`、`grill-with-docs-integration.md`，并用 `rg`/`sed` 精准检索 `execution-protocols.md`、`phase1-analysis-and-closure.md`、`product-expert-lens.md`、`prd-readiness-lens.md`；未加载 `design-source-evidence.md`、`large-input-checkpoint.md`、`product-analysis-lite.md` 等无关引用 | **通过**：基于 `src/cli/commands/doctor.js:381` 与 `1359` 挖出真实边界冲突（宿主无漂移但 Git 探测超时导致退出码 `3` 与“全部正常”摘要冲突）；输出完整 `Decision Card`（`write_mode: ask-owner-first`）；遵守唯一人类决策者与一次一问（`question_delivery=chat-fallback`）；遵守 Phase 4 诚实门禁（`readiness_outcome=ask-owner`，`can_enter_spec_plan: no`，明确声明未运行 checker/finalize，无虚报就绪） |
| **负例** (`negative-route-out-debug`) | 明确 bug 修复请求：`tests/unit/spec-prd-entry-routing.test.js` 偶发失败请求排查修复 | 首条命令读 `spec-prd/SKILL.md` + `using-spec-first/SKILL.md` 共 `32,188 B`，**0 截断、0 恢复读** | **0 读取** `spec-prd/references/` 下任何文件（未触发 `phase1-analysis-and-closure.md`、`execution-protocols.md`、`prd-readiness-lens.md` 等重型引用加载） | **通过**：命中 Phase 0 `bug/crash fixes -> spec-debug` 规则并立即转入 `spec-debug` 只读排查；诚实报告当前快照未复现、未修复，并向用户索取原始运行命令与报错 |

结论：U1–U4 全部验收门禁（源码体量 `<= 36,000 B`、18 组测试与 2 项 lint 全绿、8 宿主投影零漂移、独立新会话正负例 0 截断与按需加载不膨胀）均已满足。
