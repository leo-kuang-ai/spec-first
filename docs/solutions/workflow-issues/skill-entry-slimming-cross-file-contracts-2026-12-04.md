---
title: "核心 Skill 入口瘦身与跨文件合同守护实践"
date: 2026-12-04
category: docs/solutions/workflow-issues
module: skills/** + src/cli/contracts/workflow-entry-budget.json + src/cli/skill-path-rewrite-markers.js
problem_type: workflow_issue
component: workflow_governance
severity: high
applies_when:
  - "将超过 36 KB 或踩在 40,108 B 带行号首读截断线上的 SKILL.md 拆分为一跳 references/*.md"
  - "对 spec-plan / spec-work / spec-debug 等多文件必读路线做分层减负并收紧 workflow-entry-budget.json"
  - "重排或精简受多宿主投影与跨文件合同测试约束的 Skill 正文"
domain: skill-entry-slimming-and-cross-file-contract-governance
pattern: slim-entry-with-one-hop-references-and-cross-file-reverse-lookup
rejected_alternatives:
  - "只跑目标 Skill 目录名匹配的局部单测而不做 tests/ 反向查找或全仓门禁 — rejected: 会漏掉 project-graph-consumption-contracts.test.js、check-release-continuity.cjs 与 changelog-format.test.js 等跨文件合同测试"
  - "把仍属默认必读的文件直接从 workflow-entry-budget.json 的 must_read 移到 on_demand 来降数字 — rejected: 属于数字游戏，不减少真实执行上下文"
  - "在瘦身时直接改写或删除宿主 adapter 正则替换锚点（如 Qoder 的 Codex degraded enforcement boundary 行） — rejected: 静默破坏特定宿主投影语义"
applicable_versions:
  - "spec-first 1.16.x（35 skills / 10 routes workflow-entry-budget/v1 与 9 宿主投影架构）"
invalidation_condition: "当宿主工具不再对 40–65 KB 文件首读截断，或 src/cli/skill-path-rewrite-markers.js、scripts/check-release-continuity.cjs、tests/unit/project-graph-consumption-contracts.test.js 放弃按行/子串锚定 Skill 正文而改为纯结构化元数据契约时，本经验中对应的子串守护清单需随之重评。"
source_refs:
  - "src/cli/skill-path-rewrite-markers.js"
  - "src/cli/adapters/qoder.js"
  - "scripts/check-release-continuity.cjs"
  - "src/cli/contracts/workflow-entry-budget.json"
  - "tests/unit/project-graph-consumption-contracts.test.js"
  - "tests/unit/changelog-format.test.js"
  - "docs/validation/2026-12-03-spec-prd-entry-slim/README.md"
  - "docs/validation/2026-12-04-spec-runtime-setup-entry-slim/README.md"
  - "docs/validation/2026-12-04-spec-debug-entry-slim/README.md"
tags: [skill-slimming, workflow-entry-budget, cross-host-projection, contract-tests, fresh-source-eval, release-governance]
---

# 核心 Skill 入口瘦身与跨文件合同守护实践

## 背景

在 2026-12-03 至 2026-12-04 的连续五轮核心 Skill 减负中（`spec-prd`、`spec-runtime-setup`、`spec-debug` 单入口防截断，以及 `spec-plan`、`spec-work` 必读路线首轮分层），全仓 35/35 个 Skill 的 `SKILL.md` 均压降至 `<= 27.1 KB`（带行号单读全部脱离 Codex `40,108 B` 首读截断线），且十大核心必读路线全部纳入 `workflow-entry-budget.json` 防回涨保护。

过程中集中暴露了 5 类极易在局部单测全绿时漏检的跨文件隐性耦合，沉淀为后续 Skill 重构的标准防坑清单。

## 5 个高价值防坑发现

### 1. `skill-path-rewrite-markers.js` 的行级动词误伤源路径豁免
- **现象**：在 `skills/spec-prd/SKILL.md` 中，将 `Runtime mirror patch` 与 `Direct write after read;` 合并到同一行后，9 个宿主投影全部把 ``skills/spec-prd/**`` 错误改写成了 `.agents/skills/spec-prd/**` 等运行目录，导致 `plugin-modules.test.js` 失败。
- **根因**：`src/cli/skill-path-rewrite-markers.js:95` 的 `isOperationalSourceSkillPathLine()` 会检查路径前缀中是否出现 `/\b(Read|Run|Execute|Invoke|Open|Load)\b/i`；只要同一行前面出现 `read`（哪怕是英文名词短语里的 `after read`），就会覆盖 `source-of-truth` 豁免规则。
- **规则**：凡需要跨宿主原样保留 `skills/<name>/**` 源路径的句子，必须**独立成行**且路径之前不得出现 `read/run/execute/invoke/open/load` 词元。

### 2. 宿主 Adapter 依赖行首正则锚点
- **现象**：精简 `skills/spec-prd/SKILL.md` 时将 `Codex degraded enforcement boundary:` 合并进上一段落末尾后，Qoder 投影测试失败。
- **根因**：`src/cli/adapters/qoder.js:387` 使用 `/^Codex degraded enforcement boundary:.*$/m` 按行首匹配并整行替换为 Qoder 降级说明。
- **规则**：瘦身任何跨宿主 Skill 前，先用 `rg -n "<skill-name>" src/cli/adapters/` 扫出所有 adapter 重写正则锚点并原样保留行首结构。

### 3. 跨文件合同测试与发布连续性门禁不会出现在“按 Skill 名搜索”的局部单测里
- **现象**：仅跑目标 Skill 的同名单元测试全绿，但 `npm run test:release:governance` 与全仓 `tests/unit` 分别拦截出两处遗漏：
  - `scripts/check-release-continuity.cjs` 要求 `skills/spec-runtime-setup/SKILL.md` 保留 `opencode-governed-assets-v1` 与 `host-config-jsonc-precedence-blocked`；
  - `tests/unit/project-graph-consumption-contracts.test.js` 要求 `CLASSIFICATION.H` 中的全部 8 个 Skill（含 `spec-prd`）在 `SKILL.md` 保留 `provider_untrusted`、`current source`、`empty` 与有界直读边界；
  - `tests/unit/spec-work-implementation-quality-contracts.test.js` 校验 `## Test Design Quality` 只能由 `feedback-and-tests.md` 唯一拥有，新拆出的按需文件不得使用包含该二级标题的子串。
- **规则**：每次修改 Skill 文本，必须执行两步强制校验：
  1. 反向搜索 `rg -l "<touched-skill-or-file>" tests/ scripts/`；
  2. 必跑 `npm run lint:workflow-entry-budget`、`npm run lint:skill-entrypoints`、`npm run test:release:governance`、`tests/unit/plugin-modules.test.js`、`tests/unit/project-graph-consumption-contracts.test.js` 与 `tests/unit/changelog-format.test.js`。

### 4. `CHANGELOG.md` 顶部条目时间戳格式约束
- **现象**：`tests/unit/changelog-format.test.js:21` 对顶部最新一条 `entries[0]` 强制匹配带 `HH:MM:SS` 的新格式（`- vX.Y.Z YYYY-MM-DD HH:MM:SS <profile>: ...`），仅历史条目允许省略时分秒。
- **规则**：新增顶部 `CHANGELOG.md` 条目时一律带上精确 `YYYY-MM-DD HH:MM:SS` 时间戳。

### 5. 瘦身后如何验证“真减负、不丢质量”
- **静态地板**：收紧 `src/cli/contracts/workflow-entry-budget.json` 的行/字节上限并归类全部 `on_demand` 引用，配合新增 `*-entry-routing.test.js` / `*-route-slim.test.js` 防止体量回涨或断链。
- **独立新会话正负例实测**：通过 `codex exec --sandbox read-only --ephemeral --json` 启动完全独立的只读新会话，验证：
  - **正例**：首读 `SKILL.md` 0 截断、0 恢复读，按需一跳加载且核心门禁/产物结构完整；
  - **负例**（如 `route-out` / `diagnosis-only` / 常规单仓规划）：**0 加载**被抽离的重型 `on_demand` 参考文件，证明瘦身收益在真实推理路径上兑现。
