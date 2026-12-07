# 强模型时代核心 Skill 演化路线图与取舍方法论

> 本文档承接跨多波次的长期方法论、十个核心 Skill 的静态体量基线与演化优先级；单波次可闭环的执行任务与验收门槛见具体执行计划（当前 Wave 1：[2026-11-27-001-refactor-core-skill-handoffs-plan.md](../plans/2026-11-27-001-refactor-core-skill-handoffs-plan.md)）。

## 1. 核心判断：去过程控制、留结果约束

强模型时代，不是“提示词越短越好”，而是**“放手让强模型自主执行，同时用最少的关键约束守住高质量、可核验交付”**。过多提示词会在四处实质性限制 AI 能力：

1. **挤压宿主预算并触发截断**：Codex 列表预算为上下文窗口的 2%（未知窗口 8,000 字符），Claude Code 描述预算为 1%、自动压缩后单 Skill 重挂上限 5,000 token；本仓 `spec-prd/SKILL.md` 达 69,655 字节，已在实测中撞上宿主 65,536 字节单次输出截断墙。
2. **限制强模型自主规划**：OpenAI GPT-6/6.2 Astra 与 Anthropic Fable 5.2 指南均指出，过细的微观步骤脚手架、老模型遗留的堆叠警告与盲目委派会压制前沿模型的规划与判断力；SkillsBench v4 显示精炼贴合任务的 Skill（`standard` +21.5pp、`compact` +19.0pp）远优于冗长的 `comprehensive`（+0.7pp）。
3. **稀释高信号约束**：把通用工程教程、重复复述和低频兼容与“授权 / 完成条件 / 业务反例”混在同一必读路径里，会提高漏检和跨文件漂移风险。
4. **但盲目删短同样有害**：Anthropic Fable 5.2 重放表明补充完成条件可使提前结束减半；xAI Grok 4.7 低推理档会跳过先红后绿；Matt v1.1–v1.3.2 也在过度精简后加回了决策分界、显式 `Skill` 调用与一手原文核对。

## 2. 业界最佳实践的四象限取舍规则（删 / 移 / 留 / 加）

| 动作 | 覆盖哪类 Skill 指令 | 判断依据与验证门槛 |
|---|---|---|
| **删（Release）** | 微观步骤脚手架（教模型怎么读代码/拆函数/写基础单测）、老模型遗留的堆叠警告（重复 `MUST/NEVER`、盲目委派、泛泛 `be concise`）、跨文件重复复述的通用教程 | 先做单变量删除试验；同条件不掉质量且实际读量或返工下降才采纳 |
| **移（Defer）** | 低频分支、历史兼容规则、脆弱操作细则、调用方专用格式附录（如 `review-output-template.md` 末尾 JSON 附录、`spec-work` 跨层/浏览器细则） | 从入口一跳可达 + 明确触发时点；正例验证该读时真读到，负例验证普通路径避开，且核对宿主投射与截断/压缩后仍可达 |
| **留（Anchor）** | `description` 前部的近邻意图区分与排除条件；交付终点、授权与副作用边界、受阻出口；项目独有契约与脚本/收据接线 | 去掉后若会早停、越权、误把中间产物当完成或跳过原始验例，必须以最短可执行表达保留 |
| **加（Sharpen）** | 高区分力业务反例（如合唱节同分、阅读护照跨书、撤销 30 秒边界）、独立推导问题（“不看作者验例，从哪条原约定推出结果？”）、明确的完成与失效条件 | 只在真实任务或受控回放暴露漏检/早停时定点补充，不堆砌泛泛说教 |

## 3. 核心 Skill 体量门禁与演化进展（以 `workflow-entry-budget.json` 为唯一动态真相源）

> **单一真相源规则**：不再在本文手工抄写易过期的静态字节数表。全仓 35 个 Skill 入口与 16 条必读路线的实时基线、字节上限及一跳按需引用分类统一以 [`src/cli/contracts/workflow-entry-budget.json`](../../src/cli/contracts/workflow-entry-budget.json) 为准，由 `npm run lint:workflow-entry-budget` 与 `tests/unit/workflow-entry-budget.test.js` 机械守卫。

截至 `v1.16.2`（2026-12-07）已落地的阶段成果与当前焦点：

- **全仓入口截断墙已清零**：35/35 `SKILL.md` 均压至 `<= 27.2 KB`（例如 `spec-prd` 从 `69.7 KB` 降至 `27.2 KB`、`spec-runtime-setup` 从 `64.9 KB` 降至 `21.0 KB`、`spec-debug` 从 `38.6 KB` 降至 `27.1 KB`）。
- **核心与次级 16 条工作流路线已纳入预算门禁**：`spec-plan`、`spec-work`、`spec-ideate`、`spec-brainstorm`、`spec-code-review`、`spec-doc-review`、`spec-compound`、`spec-debug`、`spec-prd`、`spec-runtime-setup` 及 6 条次级工作流（`spec-optimize`、`spec-compound-refresh`、`spec-sweep`、`spec-write-tasks`、`spec-lfg`、`spec-resolve-pr-feedback`）均已登记必读预算与一跳按需引用清单。
- **共享渲染源头拆层**：`skills/_shared/references/html-rendering.md` 由 `647 行 / 35.8 KB` 拆分为核心不变量 `377 行 / 21.5 KB` + 按需伴随文件 `html-rendering-visuals-and-style.md`，通过 `scripts/sync-shared-references.js` 同源同步到 `spec-plan`、`spec-ideate`、`spec-brainstorm`。
- **Before-vs-After 实测闭环**：在 `e6ac6f4c9` vs `d94eacbfa` 8 路独立只读 Codex A/B 对照中，4 组正负例总读取字节净降 `-49.4%`、总输入 Token 净降 `-18.4%`、正例一跳召回率 `3/3 (100%)`、负例零误读（`0 leaks`）。
- **下一阶段重点**：保持 `lint:workflow-entry-budget` 零回涨；仅在真实任务或 A/B 回放证明 `spec-plan.default-plan`（当前最重路线）或 `spec-work.default-implement` 存在同轮重复读或漏检时，按四象限规则定点二轮优化。

## 4. 参考依据

- [项目角色契约 v3.7](./结构化项目角色契约.md)
- [强模型时代，研发 Skill 该保留什么](../research/2026-12-01-skill-design-for-frontier-models.md)
- [Matt 与 Poteto 的验证与反馈实践](../research/2026-12-01-verification-and-feedback.md)
- [12 月 1 日核心研发流程优化方案](../reviews/2026-12-01-verifiable-delivery-design-review.md)
