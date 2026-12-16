---
title: "使用 spec-harden 系统化优化 spec-first 存量 Skill 技术方案"
type: feat
date: 2026-12-15
status: active
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-harden-stock-upgrade
execution: code
---

# 使用 `spec-harden` 系统化优化 `spec-first` 存量 Skill 技术方案

- **基线版本**：提交 `873c7e57e`（分支 `leo-2026-12-07-pstack`）
- **遵循基线**：[结构化项目角色契约 v3.7](../methodology/结构化项目角色契约.md) · [spec-harden 优化方案](../spec-harden优化/2026-12-15-spec-harden存量Skill升级与强模型适配优化方案.md)
- **已跑通的前置标杆**：`spec-harden`、`spec-explain`（`work-recap-scout`）、`spec-plan`（一期交接）、`spec-code-review`（16 题开发基准 v2 + 6 题全新留出集 + 多角色完整路径全满分）

---

## 一、结论先行

基于对仓内全部 **36 个 Skill** 的 `harden-ir.cjs` 静态热区扫描与单测护栏盘点，本方案建立一套**“一次一包、任务驱动、以删换补（Net-Zero）、双层验收、预算锁死”**的存量 Skill 优化工程流水线，使用现有 [spec-harden](../../skills/spec-harden/SKILL.md)（`harden-ir.v6.7`）分 **3 个波次**系统性升级剩余高热存量 Skill：

- **Wave 1（P0 核心高杠杆，4 包）**：`spec-prd`（快赢，14 套单测保护、热区 67.8 KB）→ `spec-debug`（268 行排障松绑、热区 46.3 KB）→ `spec-work`（128.3 KB 执行主链路、11 套单测）→ `spec-plan` 二期（183.1 KB 全仓最重、3,560 B 跨文件字面重复）。
- **Wave 2（P1 定义与审查高热，4 包）**：`spec-ideate`（107.1 KB）→ `spec-brainstorm`（97.9 KB）→ `spec-doc-review`（76.2 KB，先补尺再改）→ `spec-compound`（62.8 KB）。
- **Wave 3（P2 单文件工具类，6 包按需）**：`spec-runtime-setup`、`spec-optimize`、`spec-compound-refresh`、`spec-worktree`、`spec-simplify-code`、`spec-sweep`（`spec-sweep` 仅 1 道 eval，改前必补回归）。
- **预期收益**：不新增任何 CLI 依赖、不改写 `harden-ir.v6.7` 协议，在**零功能退化、零路由劫持**前提下，消除弱模型微操与跨文件多点维护，将核心研发链路（`PRD → Plan → Work → Debug → Review`）必读热区预计再压缩 **15%–30%**，并把每一次省出的空间永久锁入 [workflow-entry-budget.json](../../src/cli/contracts/workflow-entry-budget.json)。

---

## 二、Goals 与 Non-Goals

### Goals（目标）
1. **质量优先于瘦身**：围绕每个存量 Skill 的真实任务与下游消费者，消除错误早停、重复请示、分级失真、跨文件规则漂移与热区冗余。
2. **复用已验证标准闭环**：全部目标统一复用 `spec-harden` 的 `scan`（规划省略 `--json` + `--routes`）→ `preflight` → `bench`（保护 + 坏变体）→ 独立新鲜上下文行为盲测 → `verify --tier 0 --ratchet` 封存 → 收紧预算合同。
3. **保护已有成果与跨宿主一致性**：每个包单独验证、单独封存、单独授权落盘；统一经 `spec-first init` 刷新受支持宿主投影并确认 `diff -u` 零漂移。

### Non-Goals（非目标）
- **不做全仓无人值守批量重写**：一次严格只推进一个目标 Skill，禁止用一个包的授权覆盖整个 `skills/` 目录。
- **不预设全仓硬性压缩率**：不追求无依据的 70% 压缩，原版在真实任务已足够好时允许以有理有据的 `no-change` 结案。
- **不改造紧凑型 Skill**：其余 18 个体量小且结构清晰的 Skill（如 `spec-prototype`、`spec-pov`、`spec-lfg`、`using-spec-first` 等）保持观察，除非真实任务复现具体缺陷。
- **不提前扩写 `harden-ir` 新版本协议**：沿用 `harden-ir.v6.7`，仅在 ≥2 个独立波次中真实复现高频工具阻塞时才另案立项扩展脚本。

---

## 三、架构边界与职责分工

### 3.1 Source-of-Truth 与 Generated Runtime 边界
- **唯一可修改源码真相源（Source）**：`skills/<target>/`、`tests/unit/*<target>*.test.js`、`src/cli/contracts/workflow-entry-budget.json`、`docs/validation/`、`CHANGELOG.md`。
- **禁止手改的运行时派生面（Generated Runtime）**：`.claude/`、`.codex/`、`.agents/skills/`、`.cursor/`、`.kiro/`、`.qoder/`、`.opencode/`、`.zcode/`、`.pi/`。源码封存并通过项目检查后，统一由 `node bin/spec-first.js init --claude --codex --agy -y --no-sync-user-language`（先 `--dry-run` 预览）重新生成。

### 3.2 Script-Owned Facts vs LLM-Owned Judgment

| 层级 | 责任主体 | 承担内容 | 严禁越界行为 |
| :--- | :--- | :--- | :--- |
| **确定性地板<br>（Script-Owned）** | `harden-ir.cjs`、`probe-results.cjs`、`lint:workflow-entry-budget`、`lint:skill-entrypoints`、Jest 单元测试套件、`check-*.sh/py` | 基线清单与 SHA-256、热/冷路径字节与 Token 计量、`preflight` 防膨胀检查、`bench` 双臂保护与标尺防篡改、`verify --ratchet` 封存复算、入口预算硬顶检查 | 禁止脚本模拟语义充分性判断、业务优先级裁决或跳过失败断言 |
| **语义判断层<br>（LLM-Owned）** | `spec-harden` 诊断会话 + 独立新鲜上下文复验/盲审子代理 | 识别消费者真实契约、判别弱模型微操 vs 不可违反不变量、设计最小删/合/挪/补候选、构造正反例与未见留出样本、核查实际工具轨迹与副产物（防捷径合规） | 禁止 LLM 伪造命令退出码、用自我检查代替独立新鲜上下文盲审、或把静态变短直接宣称为运行成本下降 |

---

## 四、标准单包 6 步优化流水线

每一个存量 Skill 的优化都必须严格走完以下 6 步闭环（支持在任一步骤因证据不足或无收益安全退出为 `no-change`）：

```mermaid
flowchart LR
    S1["1. 基线冻结<br/>scan --routes"] --> S2["2. 只读诊断<br/>mode:plan (无 --json)"]
    S2 --> S3["3. 仓外候选与预检<br/>preflight --json"]
    S3 -->|"ratchet_hot_bloat / 结构错"| S2
    S3 -->|"static_ok: true"| S4["4. 双层对照验证<br/>确定性 bench + 新鲜上下文盲测"]
    S4 -->|"退化 / 误降级"| S2
    S4 -->|"保护全通 + 行为验收通过"| S5["5. 安全落盘与封存<br/>verify --tier 0 --ratchet"]
    S5 --> S6["6. 锁预算与同步镜像<br/>budget.json + init + 门禁"]
```

### 标准命令模板（每个目标包逐字复用）

```bash
# 环境变量绑定（不修改仓库）
HARDEN_IR="skills/spec-harden/scripts/harden-ir.cjs"
ROUTES="src/cli/contracts/workflow-entry-budget.json"
SKILL="spec-prd" # 按当前波次目标替换
RUN_DIR=".spec-first/workflows/spec-optimize/harden-${SKILL}-$(date +%Y%m%d)"
mkdir -p "$RUN_DIR/cand"

# Step 1: 规划期只读摘要扫描（严禁加 --json，节省 ~88% 上下文）
node "$HARDEN_IR" scan --repo . --scope "skills/$SKILL" --routes "$ROUTES"

# Step 2: 决定进入 mode:apply 前，保存完整基线到仓外忽略目录
node "$HARDEN_IR" scan --repo . --scope "skills/$SKILL" --routes "$ROUTES" --json > "$RUN_DIR/baseline.json"

# Step 3: 在隔离副本预检热区、结构与 tier_changes（零模型成本，~160ms）
node "$HARDEN_IR" preflight --repo "$STAGE_REPO" --baseline "$RUN_DIR/baseline.json" --json

# Step 4: 原版仍在位时执行 bench（至少绑定该 Skill 既有 Jest 单测 + 入口 lint + 关键锚点）
node "$HARDEN_IR" bench --repo . --cand-dir "$RUN_DIR/cand" --baseline "$RUN_DIR/baseline.json" \
  --k 3 --cmd "protect::node $RUN_DIR/protect.cjs" > "$RUN_DIR/bench.json"

# Step 5: 并发哈希核对后原子写入源码，并在真实工作树跑正式封存
node "$HARDEN_IR" verify --tier 0 --repo . --baseline "$RUN_DIR/baseline.json" \
  --bench-receipt "$RUN_DIR/bench.json" --ratchet --json

# Step 6: 锁紧 workflow-entry-budget.json 上限 + 跑全套项目门禁 + 同步宿主镜像
npm run typecheck && npm run lint:workflow-entry-budget && npm run lint:skill-entrypoints
node bin/spec-first.js init --claude --codex --agy --dry-run -y --no-sync-user-language
```

### 硬性执行止损线与回退底线
- **止损线**：单 Skill 单轮 L2 真实模型评测 **≤ 20 分钟**、同一问题改稿 **≤ 2 轮**、基础设施瞬态重试（429/超时）**≤ 2 次**；模型质量失败严禁挑优重跑，超线即止损保留原版（`no-change` 或 `inconclusive`）。
- **回退底线**：严禁让模型手工“记忆回滚”；任一正式封存或项目检查失败，保留 `$RUN_DIR` 收据供排障，源码直接 `git checkout -- skills/<SKILL>` 还原。

---

## 五、分波次目标技术蓝图（基于实测扫描基线）

下表所有热区、重复字节、eval 题数与单测清单均为 2026-12-15 在 `873c7e57e` 上实跑采集的当前真相源事实：

### Wave 1（P0：核心研发主链路，最高 ROI）

| 目标 Skill | 实测热区基线（`--routes`） | 现有确定性护栏 | 核心优化策略（删 / 合 / 挪 / 补） | 必保下游契约与新鲜上下文盲测重点 |
| :--- | :--- | :--- | :--- | :--- |
| **1. `spec-prd`**<br>（首选快赢） | `SKILL.md` **27,192 B / 191 行**；扫描跟随热区 **`67,758 B`（16,956 tok）**；总计 21 文件 / 295.8 KB | **14 套专属 Jest 单测**（`spec-prd-contracts`、`entry-routing`、`exit-safety`、`validate-mode` 等）+ **9 evals / 5 check 脚本** | ① 排查为何 `SKILL.md` 触发了 `67.8 KB` 跟随热区（将非首轮必需的直链引用转为条件 1-hop `on_demand`）；② 合并入口与 `references/execution-protocols.md` 的重复步骤；③ 保留所有决策卡与退出安全边界 | 保护 `validate-only` 零写盘、Product Contract ID 稳定、下游 `spec-plan` 消费兼容；盲测 **正常 brownfield PRD / `validate-only` 零写盘 / 0-1 产品探索路由回 `spec-brainstorm`** |
| **2. `spec-debug`**<br>（高频排障松绑） | `SKILL.md` **27,070 B / 268 行（行数全仓第 1）**；必读热区 **`46,280 B`（11,600 tok，4 文件）** | 2 套 Jest 单测（`entry-routing`、`judge-calibration`）+ **5 evals / 4 check 脚本** | ① 删除面向弱模型的线性排障微操教学，改写为“复现证据 → 最小根因假设 → 红绿测试验证 → 真实停止条件”；② 将低频分支（如 `mode:pipeline-return`、复杂多服务排查示例）下沉 1-hop `on_demand`；③ 补强护栏单测防回归 | 保护三类边界：**仅解释不改盘 / 已授权修复推进到底 / 仅继承诊断权限结构化返回**；验证无“未复现即猜修”与“捷径合规（跳过实际运行测试）” |
| **3. `spec-work`**<br>（执行主链路核心） | `SKILL.md` `15,936 B / 126 行`；必读热区 **`128,299 B`（32,112 tok，9 文件）**；`dup_wasted: 313 B` | **11 套专属 Jest 单测**（`consumer-chain`、`front-controller`、`implementation-quality`、`route-slim`、`shipping-contracts` 等）+ **11 evals / 7 check 脚本** | ① 审计 9 个必读文件（`input-triage` / `workspace-setup` / `work-intake` / `execution-strategy` / `implementation-loop` / `feedback-and-tests` / `shipping-workflow` / `return-to-caller`），合并跨文件重复的授权/脏工作树/引擎选择规则；② 将非默认场景（如 `Return-to-Caller`、`shipping` 尾段详则）验证能否条件 1-hop 按需加载 | 保护上游 `spec-plan` 与 `spec-lfg` 消费契约、`commit_authorization` / `landing_authorization` 独立授权、脏工作树保护、以及 `spec-code-review mode:agent` JSON 消费；盲测 **正常实施 / Return-to-Caller 跳过 shipping / 未授权 commit 止步** |
| **4. `spec-plan`（二期）**<br>（深水区大头） | 必读热区 **`183,082 B`（45,883 tok，11 文件，全仓第 1）**；**`dup_wasted: 3,560 B`（全仓最高）** | 4 套核心 Jest 单测 + **11 evals / 8 check 脚本** | 一期已完成 `plan-handoff.md` 瘦身 `-5.2 KB`；二期聚焦剩余 5 个重型必读文件（`intake.md`、`research.md`、`structure.md`、`plan-sections.md`、`final-review.md`），消除 3,560 B 字面重复并将低频分支继续 1-hop 外移 | 保护 `spec-unified-plan/v1` 元数据、Product Contract 逐字节保真、HTML 独立完整重排与 `spec-work` 消费回放；每改动一个子文件独立过 4 套单测与 5 场景复验 |

### Wave 2（P1：定义与文档审查高热链路）

| 目标 Skill | 实测热区基线 | 护栏现状与前置动作 | 核心优化重点 |
| :--- | :--- | :--- | :--- |
| **5. `spec-ideate`** | **`107,133 B`（26,901 tok，8 文件）**，`dup_wasted: 459 B` | 2 套单测 + 6 evals（仅 1 check 脚本）→ 需配对行为反例 | 删过度流程规训释放强模型发散力；将低频调研/视觉/Issue 指导进一步冷分层 |
| **6. `spec-brainstorm`** | **`97,862 B`（1,033 行，11 文件）** | 3 套单测 + 7 evals | 精简 11 个必读文件为最小核心对话契约；防止强模型过度连续追问或越界写 HOW 方案 |
| **7. `spec-doc-review`** | **`76,198 B`（19,098 tok，8 文件，总 33 文件）**，`dup_wasted: 727 B` | ⚠️ **`blind_spot_risk: high`**（1 套单测 + 6 evals）→ **改前必须先冻结 6–8 道文档缺陷正反例留出集** | 复用 `spec-code-review` 已验证的“P0/P1/P2 后果分级校准 + 角色导语去重”模式，保护 HTML `report-only` 与 Markdown `apply-fixes` 边界 |
| **8. `spec-compound`** | **`62,815 B`（609 行，7 文件）** | 4 套单测 + 6 evals | 保持 `docs/solutions/` 准入门禁（已验证、可回源、带失效条件），压缩 7 文件重复表述 |

### Wave 3（P2：单入口偏重工具类，按需排期）
- `spec-runtime-setup`（21.0 KB）、`spec-optimize`（16.5 KB）、`spec-compound-refresh`（15.3 KB）、`spec-worktree`（15.2 KB）、`spec-simplify-code`（14.4 KB）、`spec-sweep`（14.4 KB，**仅 1 道 eval，改前必先补至少 3 道正反例**）。

---

## 六、Artifacts、Schema、Consumers 与风险矩阵

### 6.1 产物与消费者契约
- **仓外临时运行产物**（`.spec-first/workflows/spec-optimize/harden-<skill>-<date>/`，Git 忽略）：`baseline.json`（`harden-ir.v6.7`）、`cand/`、`preflight.json`、`bench.json`、`verify.json`、独立盲测原始答卷。
- **仓内可复验归档**（`docs/validation/spec-harden/<date>-<skill>/`）：`REPORT.md`（记录基线 SHA-256、热区前后对比、独立盲审结果、未测边界）与可离线重放的 `replay.cjs`（从原提交 SHA 提取旧版，确保落盘后永久可复验）。
- **下游消费方**：`workflow-entry-budget.json`（被 `lint:workflow-entry-budget` 与 `harden-ir.cjs --routes` 消费）、`tests/unit/*-route-slim.test.js`（消费字节硬顶与 1-hop 引用列表）、`src/cli/plugin-sync.js`（消费全部 `skills/` 生成 9 宿主投影）。

### 6.2 核心风险与反模式防护

| 风险 / 反模式 | 触发后果 | 强制防护措施 |
| :--- | :--- | :--- |
| **把“删字变短”误当“优化成功”** | 删掉首轮必需私有字段、授权停止条件或反例，导致强模型越权或下游崩溃 | 任何候选必须过 **保护探针（`bench`）+ 独立新鲜上下文正反例/双向自主性盲测**，缺一项禁止落盘 |
| **假瘦身（把正文挪到入口直链文件）** | 入口变短但实际跟随热区反而暴涨 | 强制以 `verify --tier 0 --ratchet` 的 `hot_followed_byte_delta <= 0` 与 `hot_followed_est_tokens_delta <= 0` 为硬门禁，检查 `tier_changes` |
| **改完不锁预算上限** | 后续维护迭代迅速把省出的 KB 重新涨回去 | 每次 `verify` 通过后，必须同步收紧 `workflow-entry-budget.json` 的 `max_lines`/`max_bytes` 及对应 `*-route-slim.test.js` 硬顶 |
| **在 `blind_spot_risk: high` 包上盲改** | `spec-doc-review`、`spec-sweep` 等单测稀薄包出现隐性退化 | 强制先用真实任务冻结 ≥3 组正反例（含 1 组未见留出）与坏变体拒绝测试，再生成候选 |
| **忽略跨 Skill 触发劫持与冷路径跳过** | 改 `description` 抢占兄弟路由，或强模型自信跳过新拆出的 1-hop 引用 | 凡动 `description` 必测同组兄弟 Skill 混淆负例；凡拆 1-hop 引用必按 **Recall（正例一跳命中）× Precision（负例零误读）** 验收 |
| **用当前会话缓存镜像代替真实验证** | 实际跑的是旧版 `.claude/` 或 `.agents/skills/` 副本 | 评测一律向独立新鲜子代理注入磁盘 `skills/` 源码；落盘后经 `spec-first init` 同步镜像并标注新会话真机验证状态 |

---

## 七、最小可维护落地顺序与 Definition of Done

### 推荐执行节奏（逐包独立授权、逐包闭环）
1. **第 1 站：`spec-prd`**（14 套单测护航 + 67.8 KB 跟随热区，预计 1 轮闭环即可验证大额热区降幅）。
2. **第 2 站：`spec-debug`**（全仓最长 268 行入口松绑 + 补齐授权边界回归护栏）。
3. **第 3 站：`spec-work`**（128.3 KB 执行主链路去重与冷分层，直接降低全仓高频开发上下文开销）。
4. **第 4 站：`spec-plan` 二期**（攻克剩余 183 KB 热区与 3,560 B 跨文件重复）。
5. **Wave 1 复盘门禁**：完成 Wave 1 四个核心包并汇总真实收益/耗时/摩擦日志后，再决定 Wave 2（`spec-ideate` / `spec-brainstorm` / `spec-doc-review` / `spec-compound`）是否需要按实测摩擦扩展 `harden-ir` 脚手架。

### 单包交付 Definition of Done（缺一不可）
- [ ] 规划期按无 `--json` + `--routes` 摘要诊断，形成明确改动假设或 `no-change` 结论。
- [ ] 隔离副本 `preflight --json` 返回 `static_ok: true` 且 `hot_followed_byte_delta <= 0`、`hot_followed_est_tokens_delta <= 0`。
- [ ] 原版在位 `bench`（绑定该 Skill 全部既有单测 + 入口 lint + 关键锚点）返回 `verified_equivalent`，且至少 1 个坏变体被稳定拒绝（`regressed`）。
- [ ] 独立新鲜上下文完成正反例 + 双向授权 + 1-hop Recall×Precision（如有拆分）复核，通过且无捷径合规。
- [ ] 真实工作树 `verify --tier 0 --ratchet` 退出 `0`、`receipt_verified: true`、`degraded: []`。
- [ ] 同步收紧 `workflow-entry-budget.json`、更新对应单测与 `CHANGELOG.md`、归档可离线复验的 `REPORT.md` / `replay.cjs`。
- [ ] 通过 `typecheck`、`lint:workflow-entry-budget`、`lint:skill-entrypoints`、`test:smoke`，并经授权执行 `spec-first init --claude --codex --agy` 完成三宿主零漂移同步。
