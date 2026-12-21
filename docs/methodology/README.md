# docs/methodology 说明

本目录是 `spec-first` 的思想内核与治理中枢，只保留**一份最高宪章**与**两份核心工程方法论基线**——既指导当下的工程交付与取舍，也锚定面向未来强模型时代的演进方向。已退役的历史文档与旧教程保留在 git 历史中，不在本目录堆积过期副本。

## 三份基线的永恒分工

| 文档 | 回答的根本问题 | 变更频率与权威 |
|---|---|---|
| [结构化项目角色契约.md](./结构化项目角色契约.md) | **“什么是不可逾越的边界？”**——使命、三元守恒公式、公理 `A1–A7`、权威 `B1–B4`、冲突偏序 `P1–P5`、出口门禁 `G1–G5`、修订纪律 `R1–R3` | **唯一最高权威（v4.0）**；仅随代际范式跃迁经 Owner 授权修订，由活宪章测试机械守卫 |
| [AI-Coding-Harness演化方法论.md](./AI-Coding-Harness演化方法论.md) | **“如何演进、取舍与代谢？”**——`L0–L4` 演进主线、2026–2030 演进坐标、`C1–C8` 持续循环、Skill 四象限与代际消融、未完成记账 | **现行操作基线（v2.0）**；从属宪章，指导日常架构演化与能力取舍 |
| [系统性项目审查方法.md](./系统性项目审查方法.md) | **“如何独立审视与证伪？”**——四重视角（含未来韧性）、八条铁律（含标尺防作弊审计）、12 维体检、多领域只读对抗编排 | **现行审查基线（v2.0）**；从属宪章，用于跨真相源体检与对抗性复核 |

## 按问题快速定位

| 要作的决定 | 权威入口 |
|---|---|
| 判断目标冲突、权限边界、出口门禁或演化判据 | [项目宪章 v4.0](./结构化项目角色契约.md) |
| 规划能力演进、评估未来趋势落地、做 Skill 四象限取舍或模型换代消融 | [AI Coding Harness 演化方法论 v2.0](./AI-Coding-Harness演化方法论.md) |
| 发起多领域对抗性审查、标尺完整性审计或项目级体检 | [系统性项目审查方法 v2.0](./系统性项目审查方法.md) |
| 查阅具体 Skill 质量治理协议与动态体量门禁 | [Skill/Agent 质量治理合同](../contracts/workflows/skill-agent-quality-governance.md) · [`workflow-entry-budget.json`](../../src/cli/contracts/workflow-entry-budget.json)（执行入口：`spec-write-skill` / `spec-harden`） |
| 核对验证收尾、跨会话交接或知识沉淀协议 | [验证收尾合同](../contracts/workflows/honest-closeout.md) · [交接摘要合同](../contracts/artifact-summary.md) · [知识合同](../contracts/knowledge/knowledge-harness.md) |
| 按意图选择公开入口与工作流 | [公开入口与 Skill 目录](../user-guide/24-公开入口与Skill目录.md) |

## 治理守则

1. **单一最高权威**：本目录与任何下游文档冲突时，一律以 `结构化项目角色契约.md`（v4.0）为准；体量上限、锚点完整、零死链与目录洁净由 [`tests/unit/project-role-contract.test.js`](../../tests/unit/project-role-contract.test.js) 机械守卫。
2. **不替代代码与工程契约**：本目录不定义具体 runtime behavior contract，也禁止硬编码动态总数（Skill/路线/宿主数一律以 `workflow-entry-budget.json` 与 `getSupportedPlatforms()` 为准）。查工程协议见 [工程契约目录](../contracts/README.md)，查当前行为直接读 `skills/`、`templates/`、`src/cli/` 与运行证据。
3. **历史归 git，活跃区零冗余**：已退役的旧代模型指南、专项伴随稿、一次性审查流水账与过期看板均已移出活跃目录，追溯历史直接查 git history。

[返回文档总入口](../README.md) · [历史迁移记录](../archive/migrations/2026-10-31-docs-organization.md)
