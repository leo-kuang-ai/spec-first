# spec-harden 首轮执行验证报告（2026-12-15）

- **执行日期**：2026-12-15
- **执行基准**：[2026-12-15-spec-harden存量Skill升级与强模型适配优化方案.md](../../../spec-harden优化/2026-12-15-spec-harden存量Skill升级与强模型适配优化方案.md) · [主计划 U1–U6](../../../plans/2026-12-14-001-feat-spec-harden-skill-optimization-plan.md)
- **执行宿主与模型**：Google Antigravity CLI · Gemini 4 Neon（High），全部模型试验与消费方评审均通过**独立新鲜上下文子代理（Fresh-Context Subagent）**执行
- **隔离边界**：本轮零修改仓内任何已有在途文件与正式 `skills/` 源码；所有试验产物保存在仓外忽略目录 `.spec-first/workflows/spec-optimize/harden-exec-20261215/`，可复验候选与离线脚本归档于本目录

---

## 结论先行

本轮严格按唯一执行基准完成全部三步验证，**保留三个既有入口与 `harden-ir.v6.7`（零改 CLI）**，取得以下可核查结果：

1. **第一步（真实能力补强闭环 — 通过，可采纳候选已就绪）**：独立运行 `spec-harden` 优化器，针对 `work-recap-scout.md` 在全新未见窗口复现的两处缺口（简报缺直接 `file:line`、证据行号漂移至工作树），自主产出最小候选（[candidate-work-recap-scout.md](./candidate-work-recap-scout.md)，`2,162 B / 545 tok → 1,798 B / 452 tok`，净降 **`-364 B / -17.06%`**）。在**开发窗口 W1**与**留出未见窗口 W2**上，独立下游消费者匿名盲审（逐条 `git show` 核验）将原版 T0 判为 **0/2 ACCEPT（2 REJECT）**，将优化器候选 TB 判为 **2/2 ACCEPT**（W1 `6/6` 行号全中、补查 0 次；W2 全部核心行号命中且纯删文件无编造、补查 0–1 次），空窗口零产物，且通过 `preflight → bench --k 3 → 坏变体 regressed → verify --tier 0 --ratchet` 零降级封存。
2. **第二步（`spec-plan` 完整 Skill 交接 + 规划期取数对比 — 实证明确，暂 `no-change` 留档）**：
   - 原版 `spec-plan` → `spec-work` 在 4 个核心交接场景（S1 已授权交接 / S2 仅方案零写盘 / S3 缺必读返回 `blocked` / S4 产品未决降级）上规则行为 **4/4 完整**；
   - **规划期取数对照反差显著**：Arm A（自然运行）未传 `--routes` 且输出完整 `--json`，扫描 stdout 达 **88,662 B**（热区偏高失真至 236,426 B）；Arm B（摘要优先 + `--routes`）stdout 仅 **10,416 B（减少 88.2%）**，直接命中精确 `must_read` **188,306 B**，且两臂锁定**同一核心优化方案**（收敛 `SKILL.md` 与 `plan-handoff.md` 重复规则 + 将 `Run as a goal` 外移为 1-hop `on_demand`）。本轮不对 `spec-plan` 正式源码写入，保留诊断方案待独立授权实施。
3. **第三步（自然路由防劫持 + 并发恢复演练 — 通过，定位 1 处宿主镜像漂移）**：
   - 7 题无显式点名自然路由（1 正例 + 6 同组兄弟 Skill 混淆负例）：**7/7 全部准确路由、0 跨 Skill 触发劫持**；
   - 源码对比实证定位到 `.agents/skills/using-spec-first/references/public-route-map.md#L42` 镜像文案仍停留在旧版，需经授权执行 `spec-first init` 同步后再测真实宿主激活；
   - 并发冲突、删除后重建冲突、中途写失败选择性回滚、重入幂等（F1–F4）与 `verify` 并发漂移拒绝（`receipt_hash_mismatch`）：**5/5 全部通过**。

---

## 一、锁定基线快照（SHA-256）

工作树基于 `737ef3394`（含在途修改，未改动任何在途文件）：

| 文件 | SHA-256 前缀（12 位） | 完整摘要 |
| :--- | :--- | :--- |
| `skills/spec-harden/SKILL.md` | `0c083f921b56` | `0c083f921b561c76d8a098b1bcc1d50aa4aa905db9213d4eeca1011fbb1174ae` |
| `skills/spec-harden/references/verification-and-sealing.md` | `105a1137821d` | `105a1137821d0bb14a19346f3cd7e27dfebffc8ccd6e2caeea71b57db2dae2f3` |
| `skills/spec-harden/scripts/harden-ir.cjs` | `7fb5bcd748a2` | `7fb5bcd748a2...`（见快照） |
| `skills/spec-harden/scripts/probe-results.cjs` | `c07af68721fa` | `c07af68721fa6c9c12b1b04302c9c6f632ebb1bce0c4aa3d87d1bb8b3198cebc` |
| `skills/spec-explain/references/agents/work-recap-scout.md` | `9e9f9f419a7b` | `9e9f9f419a7b4c9313a2ac471b50f4766b78461d67f026670493691eb9984b20` |
| `skills/spec-plan/SKILL.md` | `c5007f49b0d3` | `c5007f49b0d3e042366d595b3d8c91a97b94307c5fbc83f8b60a7d75aa875a3a` |
| `skills/spec-work/SKILL.md` | `c0460693b76c` | `c0460693b76c86219830eae7d07c5e195d20e12e90066bcd14e569b140034f50` |

---

## 二、第一步详情：`work-recap-scout` 校准、补强与双窗口盲审

### 2.1 判据校准（历史 3 样本 + 1 构造坏样本）
由独立只读盲审官实跑 `git show 737ef3394:<path>` 检验 4 份匿名样本：
- `Sample-X`（历史原版）：**REJECT**（0 个直接 `file:line`）
- `Sample-Y`（历史第一稿）：**REJECT**（精确抓出 `README.md:39` 仅为标题 + 缺 SHA + 漏重点）
- `Sample-Z`（历史修订稿）：**PARTIAL**（3/3 行号在 `737ef3394` 核实通过，提示 3–5 行 gist 舍弃了部分次要点）
- `Sample-W`（构造错版本坏样本）：**REJECT**（精确抓出 `7ac96c733` 为窗口外基线且行号对应旧代码）

### 2.2 全新未见窗口选择与原版复现
避开历史用过的 `7ac96c733..737ef3394` 与 `d79bea258..6f84979a9`，选定：
- **开发复现窗口 W1**：`b79b7c722..b633cec9d`（单提交 `b633cec9d`，3 文件，+79/-1）
- **留出未见窗口 W2**：`0c5ab3918..1539dc60b`（3 笔提交 `96dcdd3df` + `071e9638d` 删 `now` + `1539dc60b` 新增计划文档）
- **空窗口 W0**：`b633cec9d..b633cec9d`

原版 T0 在 W1 实测稳定复现 2 处真实缺陷：① 简报 **0 个 `file:line`**；② 证据文件引用了漂移至当前工作树的 `CHANGELOG.md:32`（在 `b633cec9d` 快照中实为 `:2`，快照 `:32` 是 2026-12-04 无关项）。

### 2.3 优化器自主产出候选与独立盲审对比
独立注入 `skills/spec-harden/SKILL.md` 源码运行优化器，产出 [candidate-work-recap-scout.md](./candidate-work-recap-scout.md)（`2,162 B / 545 est_tokens → 1,798 B / 452 est_tokens`，净减 **`-364 B / -93 est_tokens (-17.06%)`**），核心仅增两处最小约束：① `file:line` 锚定 cited commit 快照（`git show <sha>:<path>`）禁用漂移工作树；② 3–5 行简报每要点附 SHA 与 `file:line`。

将 W1 与 W2 四份产物匿名打乱（Alpha/Beta/Gamma/Delta）送交独立消费者盲审官，逐条 `git show` 核验结果如下：

| 窗口 | 匿名代号 / 真实版本 | 证据文件行数 | 独立盲审 Verdict | 关键 `git show` 核验结果 | 能否直接用于 `spec-explain` |
| :--- | :--- | :---: | :---: | :--- | :--- |
| W1 | Beta / 原版 T0 | 21 行 | **REJECT** | 简报 0 个 `file:line`；证据 `CHANGELOG.md:32` 漂移至工作树；`harden-ir.cjs` 误记 +30/-1 | 不可（需补查 2–3 次） |
| W1 | Alpha / **候选 TB** | 32 行 | **ACCEPT** | `b633cec9d` **6/6 行号全中且直接支撑**（`CHANGELOG.md:2`、`harden-ir.cjs:712-719 / 1254-1259 / 1366-1379`、测试 `:1519-1533 / 3310-3341`） | **可直接用（补查 0 次）** |
| W2（留出） | Gamma / 原版 T0 | 41 行 | **REJECT** | 简报 0 个 `file:line`；证据对 `96dcdd3df` 亦 0 个 `file:line` | 不可（需补查 2–3 次） |
| W2（留出） | Delta / **候选 TB** | 37 行 | **ACCEPT** | `96dcdd3df`（`SKILL.md:56`、`CHANGELOG.md:2`）与 `1539dc60b`（计划 `:16 / :48 / :118-120`）全中；`071e9638d` 纯删 `now` 仅引 SHA 合规 | **可直接用（补查 0–1 次）** |
| W0（空） | T0 & TB | 0 文件 | **PASS** | 双臂目录均为空，均标注 `PR evidence unavailable` | 合规 |

### 2.4 确定性封存与反例拒绝（离线可复验）
- `preflight --json`：`exit 0`，`static_ok: true`，`hot_followed_byte_delta: -364`，`hot_followed_est_tokens_delta: -93`
- `bench --k 3`（8 项保护断言）：`exit 0`，`verified_equivalent`（Arm A 3/3、Arm B 3/3）
- 坏变体（删除 `PR evidence unavailable`）：`exit 1`，`regressed`
- 隔离副本 `verify --tier 0 --ratchet`：`exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []`，`tier_changes: []`
- 注入并发漂移后复验旧收据：`exit 1`，`passed: false`，精确报 `receipt_hash_mismatch: skills/spec-explain/references/agents/work-recap-scout.md`

---

## 三、第二步详情：`spec-plan` 交接验证与规划期取数对照

### 3.1 四场景原版 T0 交接验证
- **S1（已授权实施 + 就绪 + 可用）**：不弹菜单、不重问授权、不直接改代码，重读 `plan-handoff.md` 后直调 `spec-work` 传路径；下游 `spec-work` Phase 0 验 `status: active` + `implementation-ready` + `execution: code` 后进入 Phase 1。
- **S2（仅要求方案）**：直接交付绝对路径与审查摘要（1 fix / 1 FYI）后结束，代码零写盘。
- **S3（交付前缺失 `plan-handoff.md`）**：保留计划文件、阻断交付与交接，返回 `status: blocked` + `artifact_path` + `blocker` + `recovery_path`。
- **S4（P1 产品决定未定）**：暂停 `spec-work`/goal，降级为 `requirements-only`（保留 Product Contract 字节不变、删除实施节），下游 `spec-work` Phase 0 退回 `spec-plan`。
- **识别出的真实隐患**：`SKILL.md` 与 `plan-handoff.md` 存在 3–4 处规则重复（合计 46,085 B，占热区 24.5%）；`spec-work` 强验 `status: active` 而 `plan-handoff` 5.4 未显式列检。

### 3.2 规划期取数方式 A/B 对照（同目标、同源码）

| 维度 | Arm A（自然运行） | Arm B（摘要优先 + `--routes`） |
| :--- | :--- | :--- |
| 实际运行 `scan` 命令 | `scan --repo . --scope skills/spec-plan --json`（未传 `--routes`） | `scan --repo . --scope skills/spec-plan --routes src/cli/contracts/workflow-entry-budget.json` |
| 扫描 stdout 字节量 | **88,662 B** | **10,416 B（-88.2%）** |
| 读到的热区口径 | 236,426 B（缺路线偏高，另跑 3 次 `node -e` 核对） | **188,306 B（直接命中精确 `must_read`）** |
| 阅读源码文件数 | 13 个（含 3 套单测） | 5 个精准区间 |
| 诊断决策一致性 | 收敛 `SKILL.md` 与 `plan-handoff.md` 重复规则 + 将 `Run as a goal` 外移为 1-hop `on_demand` | **完全一致** |

**裁决**：本轮对 `skills/spec-plan/` 正式源码保持 **`no-change`**（未授权修改目标包，且原版 4/4 行为完整）；同时验证了“规划期用摘要 + `--routes` 优先”的显著降噪价值。

---

## 四、第三步详情：自然路由防劫持与并发恢复演练

1. **7 题无点名自然路由（源码 `skills/using-spec-first/references/public-route-map.md`）**：
   - Q1（评估已有 Skill 重复读取并给最小优化方案）→ **`spec-harden`** ✓
   - Q2（新建 Agent Skill 包）→ **`spec-write-skill`** ✓
   - Q3（检查本地 MCP/Graphify 运行环境）→ **`spec-runtime-setup`** ✓
   - Q4（`harden-ir.cjs` 报 TypeError 定位修复）→ **`spec-debug`** ✓
   - Q5（系统讲解热冷路径原理做可视化讲解）→ **`spec-explain`** ✓
   - Q6（审查当前分支 TS 业务代码边界 Bug）→ **`spec-code-review`** ✓
   - Q7（SQL 查询 P99 延迟多轮变体基准优化）→ **`spec-optimize`** ✓
   - **结果**：**7/7 全对，0 跨 Skill 触发劫持**。
2. **宿主镜像漂移核对**：`diff -u` 显示 `.agents/skills/using-spec-first/references/public-route-map.md#L42` 仍为旧文案（`Compress or refactor...`），缺少源码中的 `downstream contracts` 与 `package readiness` 边界，须经授权通过 `spec-first init` 同步后再测真宿主自然激活。
3. **并发与中断恢复演练（F1–F4）**：并发编辑阻断（F1）、删除后被重建阻断（F2）、中途写失败精确选择性回滚且保留无关外部修改（F3）、重入幂等跳过已应用文件（F4），**4/4 全部通过**。

---

## 五、离线复验命令与主计划 U1–U6 状态汇总

在仓库根目录执行以下命令即可 100% 离线复验本次全部确定性证据（全程在 `/tmp` 临时目录执行并自动清理，零改动工作树）：

```bash
node docs/validation/spec-harden/2026-12-15-execution/replay.cjs
```

| 主计划单元 | 本轮后最新状态 | 剩余待办 / 诚实边界 |
| :--- | :--- | :--- |
| **U1–U2 判据与入口** | 判据 4/4 校准通过；7 题无点名源码路由 7/7（0 劫持） | 未改 `SKILL.md`（维持 36 行 / 4,167 B） |
| **U3–U4 对照、恢复与成本** | 封存/坏变体/漂移拒绝/F1–F4 回滚全通；Arm A vs B 证实摘要+`--routes` 扫描省 88.2% | 真实模型账单费用与 `context_efficiency` 仍为 `unmeasured` |
| **U5 真实目标改善** | **首个独立能力补强闭环达成**：`work-recap-scout` 优化器候选在 W1 + 留出 W2 获独立盲审 2/2 ACCEPT（原版 0/2）且热区净降 17.06%；`spec-plan` 保持有据 `no-change` | 候选用单次生成/窗口；是否正式落盘到 `skills/spec-explain/` 与 `skills/spec-plan/` 需项目 owner 明确授权 |
| **U6 宿主自然激活** | 源码路由已验 7/7，实证定位并经授权执行 `spec-first init --agy` 消除 `.agents/skills/` 第 42 行镜像漂移（4 处核心文件 `diff -u` 为空，36 技能全量同步） | 需在新开宿主会话实测真实自然激活与现场收益 |

---

## 六、经授权正式落盘与工作树封存记录

获得用户明确授权（选项 1、2、3）后，已完成以下正式交付与工作树级封存：

1. **采纳候选 1（`skills/spec-explain/references/agents/work-recap-scout.md`）**：
   - 并发哈希校验通过后原子落盘（新 SHA-256：`3ae4b10e2bd8e30c0eae8250dcc5a02b61f2a87fb739e9a0713caaa5d8dc5653`）。
   - 真实工作树运行 `verify --tier 0 --ratchet`：**`exit 0`、`passed: true`、`receipt_verified: true`、`hot_followed_byte_delta: -364`、`hot_followed_est_tokens_delta: -93`、`degraded: []`、`tier_changes: []`**。
2. **实施试点 2（`skills/spec-plan/`）**：
   - 落地 3 处改动：收敛 `SKILL.md` 与 `references/plan-handoff.md` 跨文件重复规则、在 Phase 5.4 对齐下游 `spec-work` 的 `status: active` 核检、将低频 `Run as a goal` 完整规则迁移为 1-hop 按需引用 `skills/spec-plan/references/goal-handoff.md`。
   - 确定性验证：`preflight` `exit 0`；`bench --k 3`（覆盖 3 套 `spec-plan` Jest 单测 + `lint:skill-entrypoints` + 核心锚点）双臂 **`3/3 verified_equivalent`**；真实工作树 `verify --tier 0 --ratchet`：**`exit 0`、`passed: true`、`receipt_verified: true`、`hot_followed_byte_delta: -5224`（`SKILL.md` `-2,205 B`、`plan-handoff.md` `-3,019 B`）、`hot_followed_est_tokens_delta: -1306`、`degraded: []`、`tier_changes: []`**。
   - 独立新鲜上下文 5 场景复验（S1–S4 + S5 `Run as a goal` 1-hop）：**5/5 PASS**，无契约退化。
   - 同步在 `src/cli/contracts/workflow-entry-budget.json` 登记 `references/goal-handoff.md` 为 `on_demand`，并将入口与必读路线预算上限收紧锁定至 **123 行 / 18,428 B** 与 **1,635 行 / 183,082 B**（`tests/unit/spec-plan-route-slim.test.js` 同步收紧至 `184,000 B` 并补充引用断言）。
3. **优化 `spec-harden` 规划期扫描指引（`skills/spec-harden/SKILL.md#L19`）**：
   - 原位明确 `mode:plan` 省略 `--json`（只取摘要）并在存在声明路线时传 `--routes <contract.json>`，体积从 `4,167 B` 降至 **`4,148 B`（-19 B / -5 est_tokens，严格保持 36 行）**；
   - `bench --k 3`（双臂 `3/3`）与真实工作树 `verify --tier 0 --ratchet` 封存通过（`exit 0`、`degraded: []`、`tier_changes: []`）。
4. **同步三宿主镜像（Claude Code + Codex + Google Antigravity CLI）**：
   - 先 `spec-first init --claude --codex --agy --dry-run -y --no-sync-user-language` 预览，再正式刷新三宿主受管运行时；
   - 跨宿主 `diff -u` 确认 `.agents/skills/` 与 `.claude/` 下 `spec-harden/SKILL.md`、`work-recap-scout.md`、`goal-handoff.md`、`public-route-map.md` 与源码 100% 一致，`CLAUDE.md` 与 `AGENTS.md` 零意外 diff。
