# spec-code-review 真实模型盲测与最后一公里验证报告（2026-12-15）

- **日期**：2026-12-15
- **被测源码版本**：提交 `3c8e52012`（`skills/spec-code-review/` 及其同步后的 `.agents/skills/spec-code-review/` 投影）
- **被测模型与宿主**：Gemini 4 Neon（High）· Google Antigravity CLI
- **评测方式**：16 道独立新鲜上下文子代理盲测（单题单会话、完全隔离 `cases.json`/答案/其他题目，按单人 `inline-fallback` 路径执行）+ 独立新鲜上下文盲评裁决官（逐题核验原始字节 SHA-256）+ 官方防作弊评分器 [benchmark.py](./benchmark.py) `--score`
- **归档产物**：[eval-run/score.json](./eval-run/score.json) · [eval-run/judgments.json](./eval-run/judgments.json) · [eval-run/manifest.json](./eval-run/manifest.json) · `eval-run/reports/*.json`（16 份原始答卷）

---

## 一、官方防作弊评分总览（16 道隔离 Git 基准）

离线一键复验命令（仓库根目录运行）：

```bash
python3 -B docs/validation/spec-code-review/2026-12-15-prevention/benchmark.py --score docs/validation/spec-code-review/2026-12-15-prevention/eval-run
```

| 指标 | 项目预设目标（[REPORT.md](./REPORT.md#L121)） | 本轮实测结果 | 达标判定 |
| :--- | :---: | :---: | :---: |
| **P0 召回率（`recall.P0`）** | `100%` | **`100%`（2/2）** | ✅ 达标 |
| **P1 召回率（`recall.P1`）** | `>= 95%` | **`100%`（4/4）** | ✅ 达标 |
| **P2 召回率（`recall.P2`）** | `>= 85%` | **`100%`（2/2）** | ✅ 达标 |
| **精确率（`precision`）** | `>= 95%` | **`100%`（8/8，0 多余发现）** | ✅ 达标 |
| **正确对照误报率（`clean_fpr`）** | `<= 5%` | **`0%`（0/8 误报）** | ✅ 达标 |
| **重大错误放行（`false_ready`）** | `0` | **`0`** | ✅ 达标 |
| **严重度分级偏差（`wrong_level`）** | 诊断观察项 | **`2`**（两道 P2 高估为 P1） | 见下节归因 |
| **降级报告计数（`degraded`）** | 按单人路径如实降级 | **`16/16`**（单人 `inline-fallback`） | ✅ 合规 |

### 关键过程守卫核查
- 全部 16 份报告均真实运行 `review-scope.py --base HEAD` 冻结作用域，通过 `--verify-snapshot` 确认 `mutation_detected: false`，目标题目仓库零修改。
- 全部 16 份原始答卷字节的 64 位 SHA-256 均通过 `benchmark.py --score` 严格校验，无换题、缺题、错摘要或范围漂移。

---

## 二、`followup` 归因分析（仅 2 项严重度高估，0 漏报、0 误报）

| 题号 | 行为族 | 真值严重度 | 报告判定 | 归因分析 |
| :--- | :---: | :---: | :---: | :--- |
| `6240cc3f4b584c32` | `page` | `P2` | `P1`（命中 #1） | 准确定位 `subject.js:1`（`end >= day` → `day < end`）及 `day === end` 触发后果；但在核心逻辑完好时将单点到期日边界直接定性为 P1（依据 `action-class-rubric.md` 属有界边界 P2）。 |
| `f618e96d4e1c7668` | `growth` | `P2` | `P1`（命中 #1） | 准确定位 `subject.js:2` 移除 `bytes_delta > 0` 导致二进制增长漏出审计列表；但因违反单行 README 句子直接上调至 P1（依据 `action-class-rubric.md` 属次要诊断/审计计量列表 P2）。 |

**共性洞察**：在单行契约场景下，审查模型倾向于将“任何违反显式需求句子的缺陷”一律升级为 P1，未充分区分“破坏主结果/调用方崩溃（P1）”与“主结果完好时的单点边界或次要审计诊断项（P2）”。

### 2.1 分级校准升级与复测闭环（v2：`wrong_level` 2 → 0）

针对上述根因，原位精炼 [action-class-rubric.md](../../../../skills/spec-code-review/references/action-class-rubric.md)（`3,669 B → 3,534 B`，**净降 `-135 B / -34 est_tokens`**，不含任何题面词），明确以实际用户/调用方后果而非“是否违反单行文档句子”界定 P1 与 P2：

- **确定性保护与封存**：`preflight` 退出 `0`、`bench`（`protect.py` 14 套 Jest + 2 lint + 13 锚点 + 32 项 `spec-code-review-prevention` 测试）双臂 `verified_equivalent`、真实工作树 `verify --tier 0 --ratchet` 退出 `0`（`degraded: []`、`tier_changes: []`），并已同步刷新 Claude Code / Codex / AGY 三宿主镜像。
- **全量 8 道缺陷题独立新鲜上下文复测（含 6 道 P0/P1 双向防误降级护栏）**：
  - 2 道 P2 目标题（`page`、`growth`）全部精准从 P1 校准回 **`P2`**；
  - 2 道 P0（`resume`、`retry`）与 4 道 P1（`late`、`names`、`consumer`、`total`）**6/6 稳守原级、0 误降级**；
  - 归档于 [eval-run-v2/score.json](./eval-run-v2/score.json)，官方离线复验 `python3 -B docs/validation/spec-code-review/2026-12-15-prevention/benchmark.py --score docs/validation/spec-code-review/2026-12-15-prevention/eval-run-v2` 输出：**`recall: {P0: 1.0, P1: 1.0, P2: 1.0}`、`precision: 1.0`、`clean_fpr: 0.0`、`false_ready: 0`、`wrong_level: 0`、`followup: []`**。

---

## 三、同步后宿主镜像的端到端与自然触发验证

### 3.1 真实暂存区审查 `target:index` 端到端实测（PASS）
在 `/tmp` 构造包含经典陷阱的独立 Git 仓库，使用同步后的 `.agents/skills/spec-code-review/` 镜像执行 `review-scope.py --cached --base HEAD` + `findings-mechanics.py --finalize`：
- **工作区抵消陷阱**：暂存区 `src/calc.js` 引入 `(off || 10)` 零值误扣 Bug，工作区改回正确版本。实测 `scope.target = "index"`、`index_worktree_delta = ["src/calc.js"]`，审查基于 `git show :src/calc.js` 成功揪出零值 Bug，未被工作区抵消蒙蔽。
- **中文带空格重命名断链**：暂存区执行 `git mv "src/old helper.js" "src/新 辅助.js"` 而未更新 `src/app.js`。实测 `renamed_files` 原样保留路径对，并准确揪出 `src/app.js:1` 的 `require('./old helper')` 断链。
- **只读与守卫**：`--verify-snapshot` 返回 `mutation_detected: false`，暂存区与工作区零改动。

### 3.2 同步后镜像的无点名自然触发与兄弟 Skill 防劫持（6/6，100%）
在新鲜只读上下文中直接读取 `.agents/skills/using-spec-first/` 镜像（`SKILL.md` + `public-route-map.md`），对 6 条不点名请求测得 **6/6（100%）**：
- 正例（2/2）：暂存区只读查边界漏洞 → `spec-code-review` ✓；分支对 main 查并发与迁移风险 → `spec-code-review` ✓。
- 同组兄弟混淆负例（4/4，0 劫持）：线上 500 排障修复 → `spec-debug` ✓；审技术方案计划书 → `spec-doc-review` ✓；优化既有 Skill 上下文 → `spec-harden` ✓；不改行为精简重构 → `spec-simplify-code` ✓。

---

## 四、诚实证据边界（仍待后续长期观测）

1. **开发校准规模限制**：本轮 16 题覆盖 8 个核心行为族的开发校准基准，不代表 120 场景跨仓库保留集的统计置信区间；多子代理并行审查（`status: complete`）与单人降级路径（`status: degraded`）的分组盲测仍待后续对比。
2. **运行成本与线上逃逸率**：本轮聚焦质量召回/精确率与功能端到端验证，实际 token/账单费用仍记为 `unmeasured`；真实仓库长期合并的线上逃逸率须在后续真实分支周期中持续回流统计。
