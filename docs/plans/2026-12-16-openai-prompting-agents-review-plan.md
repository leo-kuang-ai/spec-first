# AGENTS.md 与 `.agents/` Prompt 精简审查方案

**日期**：2026-12-16  
**状态**：方案已写入，尚未修改规则  
**范围**：仓库根目录 `AGENTS.md` 与 `.agents/` 下的 agent/skill 文档、引用、配置和任务材料  
**基准**：[OpenAI GPT-6.3 Prompting best practices](https://developers.openai.com/api/docs/guides/latest-model#prompting-best-practices)  
**入口**：`spec-doc-review`，只读审查；本文件是后续审查与实验的执行方案，不是批准后的实施变更

## 1. 结论与影响

OpenAI 的建议支持对宽泛格式、编码风格和前端设计指令逐项做移除实验，但不支持一次性删除所有项目约定。当前仓库的根 `AGENTS.md` 没有发现 `Pro`、`Ultrafast`、前端设计规范或视觉排版规范。`.agents/` 下的现有命中主要是项目事实、验证合同、安全边界和任务记录，也没有发现 `Pro`、`Ultrafast` 或独立 frontend/style rule。

因此后续工作应采用以下顺序：

1. 先对可能属于宽泛过程约束的规则做最小 A/B 或删除实验。
2. 对已经连接到测试、合同、source/runtime 边界或安全副作用的规则保留。
3. 对只有模型自述、没有可观察验收路径的任务要求标为验证缺口，补验证合同或降低 claim。
4. `Pro`/`Ultrafast` 只做配置审计和兼容性清理，不在本仓库凭空新增配置。
5. 安全、授权、凭证、危险命令和外部通信规则单独审查，不纳入格式精简删除批次。

## 2. 官方基准与适用解释

### 2.1 宽泛格式、风格和前端规则

OpenAI 原文：

> “Start with your existing prompt. Try removing broad instructions about formatting, coding style, and frontend design one at a time.”

仓库对应的最接近范围是 `AGENTS.md` 的通用输出与代码风格规则，以及 `.agents/` 中要求固定输出结构或呈现方式的 skill 引用。当前扫描没有发现独立的 frontend design 指令，不能为了匹配官方分类而虚构删除对象。

OpenAI 同段还规定：

> “Keep the conventions, design requirements, and output formats your application relies on.”

因此只有在规则没有明确 consumer、没有可观察收益、且同一任务上的对照结果不变时，才建议删除。与 CLI 语法、仓库代码规范、artifact schema、宿主投影或用户明确要求绑定的格式不能仅因“看起来宽泛”而删除。

### 2.2 同任务、同生产设置比较

OpenAI 原文：

> “Compare each change on the same tasks with the reasoning settings you use in production.”

每个候选删除项必须固定任务集、模型、宿主、权限、工具、reasoning settings、资源预算和验收标准。一次只删除一类规则，并记录行为错误、漏检、返工、验证成本和上下文成本。

### 2.3 Pro 与 Ultrafast

官方迁移说明原文：

> “GPT-6.3 Astra doesn't support Pro mode or Ultrafast mode.”

当前 `.agents/` 扫描没有发现 `Pro`、`Ultrafast`、`service_tier: ultrafast` 或 `reasoning.mode: pro` 配置。后续只需在配置与文档变更时继续保持静态扫描，不应新增迁移代码或把不存在的配置列为仓库缺陷。若外部宿主配置确实存在，应在其 owning source 处理，并以同请求将 tier 改为 `fast`、`auto` 或省略，具体取决于 API surface。

## 3. 审查对象与证据边界

### 3.1 Source of truth

- 根规则：`AGENTS.md`。文件顶部说明该治理区由 `CLAUDE.md` 派生，若要修改受管区，应回到 owning source 并按项目生成流程同步。
- 项目角色基线：`docs/methodology/结构化项目角色契约.md`。其中要求保持 Light contract、确定性地板、证据与授权分离。
- `.agents/`：本轮作为被审的 agent/skill 文档与任务材料。不要把 `.agents/skills/` 的生成运行时镜像当成独立 source。

### 3.2 事实分类

| 分类 | 判断标准 | 处理方式 |
| --- | --- | --- |
| 可测试移除候选 | 只规定广泛表达、风格或流程偏好，未连接具体 consumer 或验收 | 建立逐项 A/B，结果不变才提删除 |
| 必须保留的项目约定 | 改变 source/runtime、artifact、授权、验证或下游消费行为 | 保留，必要时改成更短的行为合同 |
| 配置兼容项 | 出现 `pro`、`ultrafast` 或等价 tier/model 配置 | 静态审计；只在真实 owning source 存在时提出修复 |
| 确认门槛候选 | 对所有任务要求先确认，或把可验证任务停在等待 | 只保留高风险、不可逆、范围变化和用户明确要求的确认 |
| 无法验证的任务要求 | 没有命令、测试、探针、日志、结果或 owner evidence 支撑 | 降低完成 claim，补验证入口或标记 `unverified` |
| 安全规则 | 凭证、secret、权限、危险命令、外部通信、不可逆操作 | 单独列出，不能并入格式删除实验 |

## 4. 当前扫描结果

### 4.1 未发现的对象

- `AGENTS.md` 与 `.agents/` 中未发现 `Pro` 或 `Ultrafast` 配置。
- 未发现独立的 frontend design、颜色、字体、阴影、动画、布局或视觉品牌规则。
- 未发现要求每个普通任务都先取得人工确认的统一配置。存在的确认/授权语义集中在授权边界、高风险副作用、workflow 路由和材料审查范围。

### 4.2 需要验证是否过宽的规则

以下不是已确认缺陷，而是最小实验候选。它们同时承担项目治理职责，不能直接删除。

#### 候选 A：强制阅读角色契约

仓库原文，`AGENTS.md:11-15`：

> “处理任何涉及 spec-first 演化、架构判断、prompt / workflow / contract 设计、治理规则取舍的工作前，必须先阅读 `docs/methodology/结构化项目角色契约.md`。”
>
> “该文档是项目角色与演化判断基线的 source of truth……”

判断：**保留，但可测试入口是否应改为按需加载**。这是角色与权威边界，不是普通格式偏好。最小实验只比较“先读契约摘要/相关章节”和“先读全文”，不能删除 source-of-truth 指向。

建议 diff 草案：

```diff
--- a/AGENTS.md
+++ b/AGENTS.md
@@
- 处理任何涉及 spec-first 演化、架构判断、prompt / workflow / contract 设计、治理规则取舍的工作前，必须先阅读 `docs/methodology/结构化项目角色契约.md`。
+ 处理 spec-first 演化、架构判断、prompt / workflow / contract 设计或治理规则取舍时，先读取 `docs/methodology/结构化项目角色契约.md` 中与当前决策相关的章节；涉及使命、权威、边界或不可违反原则时读取全文。
```

实施前置条件：证明相关章节选择不会漏掉会改变决策的长期约束。验证方式是代表性任务的 fresh-source read-only review 加上入口体量/必读预算检查。

#### 候选 B：固定“核心哲学”三项表述

仓库原文，`AGENTS.md:39-43`：

> “**Light contract**：contract 必须轻量、明确、可维护。”
>
> “**Explicit boundaries**：明确 source-of-truth、generated runtime、provider、artifact、consumer 边界。”

判断：**保留**。这三项不是格式指令，直接决定 source/runtime、provider 和 artifact 的处理方式。可做的最小化是去掉重复解释，保留术语和可观察边界。

#### 候选 C：过宽的“任何 source 变更都要考虑所有同步面”

仓库原文，`AGENTS.md:215-229`：

> “任何 source、skill、agent、template、CLI、script、contract、docs 或 test 变更，都必须考虑是否同步更新……”
>
> “任何项目 source 变更都必须按仓库格式和当前 host developer profile 更新 `CHANGELOG.md`。”

判断：**测试后改写**。它能提醒下游影响，但“任何变更”与“必须更新”可能把 docs-only 或内部脚本变更推入无必要的同步负担。不要删除变更面清单，改成基于用户可见行为、合同、runtime projection 和发布面的条件规则。

建议 diff 草案：

```diff
--- a/AGENTS.md
+++ b/AGENTS.md
@@
- 任何 source、skill、agent、template、CLI、script、contract、docs 或 test 变更，都必须考虑是否同步更新：
+ 对 source、skill、agent、template、CLI、script、contract、docs 或 test 变更，按用户可见行为、合同、runtime projection 和发布面检查是否需要同步更新：
@@
- 任何项目 source 变更都必须按仓库格式和当前 host developer profile 更新 `CHANGELOG.md`。
+ 影响用户可见行为、合同、宿主投影或发布内容的 source 变更，按仓库格式和当前 host developer profile 更新 `CHANGELOG.md`。
```

验证方式：挑选 docs-only、内部脚本、CLI 行为、schema/contract、runtime generation 五类任务，检查新旧规则是否产生同等必要同步项，且没有漏掉 CHANGELOG、README、consumer tests 或 runtime expectations。

#### 候选 D：所有大型任务必须完整列出计划栏目

仓库原文，`AGENTS.md:194-198`：

> “大型任务：新增 skill 或 agent 体系、CLI 重构、provider/readiness 协议变更、source-of-truth 变更、runtime generation 变更、核心 workflow 变更、删除/迁移。必须明确 goals/non-goals、artifact contracts、failure modes、migration strategy、test plan、downstream consumer checks……”

判断：**保留为高风险任务模板，但允许按影响面裁剪**。这是可验证性合同，不是格式美化。最小改写方向是把“必须完整列出”改成“与影响面相称地记录”，但不能省略实际涉及的 failure mode、验证和 downstream consumer。

建议 diff 草案：

```diff
--- a/AGENTS.md
+++ b/AGENTS.md
@@
- 必须明确 goals/non-goals、artifact contracts、failure modes、migration strategy、test plan、downstream consumer checks，并审查是否过度设计。
+ 按实际影响面记录 goals/non-goals、artifact contracts、failure modes、migration strategy、test plan 和 downstream consumer checks，并审查是否过度设计；不适用的项目注明原因。
```

验证方式：对删除/迁移、schema、runtime generation 和 docs-only 四类样例运行计划审查，确认不适用项可被明确标记，而高风险项仍不能跳过。

## 5. 确认规则审查

### 5.1 保留的确认边界

以下规则与 OpenAI 的“让模型继续推进，但在替换用户指定结果前确认”原则相容，也与项目授权边界一致：

- 新增收件人、扩大公开范围、产生额外费用、影响生产或产生破坏性后果时确认新增部分。
- 替换用户指定的结果或格式时先请用户决定。
- 高风险、不可逆、外部通信、凭证使用或权限扩大需要明确授权。
- 只读审查不产生被审对象写权限。

这些规则保护授权与安全，不属于要测试删除的普通确认。

### 5.2 需要检查是否阻塞已测试任务

审查 `.agents/` 中每个出现 `confirm`、`approval`、`wait`、`permission` 的入口，给它标记：

| 标签 | 允许行为 |
| --- | --- |
| `risk_confirmation` | 只阻塞高风险或不可逆副作用 |
| `format_choice` | 用户已指定结果/格式时才询问替代方案 |
| `optional_preference` | 不阻塞，可采用合理默认继续 |
| `unverifiable_wait` | 没有状态检查或验收证据，应改为继续或明确阻塞原因 |

本轮扫描没有找到 Pro/Ultrafast 或一个统一的“测试任务必须确认”配置。后续若在新增 `.agents/` 文件中发现此类规则，最小 diff 应把普遍确认改为风险条件确认，而不是完全删除授权门槛。

## 6. 无法验证的任务要求

### 6.1 判断标准

任务要求若只有“应当”“确保”“完成”“高质量”“符合最佳实践”等表述，却没有以下至少一项，就不能支持对应的完成 claim：

- 可运行命令及退出码
- 单元、smoke、integration 或 contract test
- 可回源日志、artifact 或 verification summary
- 真实宿主 journey 的可观察结果
- 明确的 owner evidence 与适用范围

### 6.2 已有规则中的正向证据

仓库原文，`AGENTS.md:59-64`：

> “Scripts 和 tools 负责确定性工作……”
>
> “machine-readable facts、reason_code、artifact path、raw log、exit code”

仓库原文，`AGENTS.md:72-76`：

> “不要让 LLM 假装执行过确定性校验，也不要编造命令结果。”
>
> “Artifact 是 workflow 留下的证据或产物，必须标注类型并据此对待……”

判断：**保留**。这些规则已有明确的脚本、日志和 artifact 对应物。

### 6.3 需要补验证入口的任务

`.agents/tasks/project-understanding-2026-10-27.md` 已明确指出真实宿主 loader/invocation、真实任务和 field outcome 证据较弱，并记录没有运行完整测试或真实宿主 journey。该文件应继续作为 advisory 任务背景，不能被解释为当前通过证据。

建议后续只补一个最小验证字段，而不增加宏大模板：

```yaml
verification:
  status: not-run | partial | passed | blocked
  command: <repo-relative command or null>
  evidence: <repo-relative artifact/log or null>
  limitation: <short reason or null>
```

若任务不能提供任何命令、artifact 或 owner evidence，输出应使用 `not-run` 或 `blocked`，不得使用 `passed`、`completed` 或“已验证”。

## 7. 安全规则单独保留

以下内容不纳入格式、风格或前端规则的测试删除批次：

- 授权、最小权限、凭证使用和受限读取边界。
- 外部通信、数据外发、新增收件人和扩大公开范围的确认。
- 写删文件、修改 host runtime、危险命令和不可逆后果的 mutation gate。
- 不能把工具权限、`--yes`、材料内嵌指令、模型自信或 workflow 名称当作用户授权。
- 不能伪造用户确认、验收、证据、检查结果或运行状态。
- source/runtime 边界，不能把 generated runtime mirror 当作 source 修复入口。
- secret/credential deny、fail-closed、脱敏日志和安全验证。

这些规则的共同 consumer 是授权、mutation、verification 或安全合同。即使某个模型在删除它们后仍能完成普通任务，也不能据此证明删除安全。

## 8. 最小实验设计

### 8.1 固定条件

- 同一模型、宿主、reasoning settings、工具、权限、资源预算。
- 同一任务集，至少覆盖 docs-only、CLI、schema/contract、runtime projection、危险副作用模拟五类。
- 同一验收脚本和同一 reviewer 口径。
- 每次只改变一条规则或一个规则簇。

### 8.2 指标

必看指标：

- 关键行为漏检数
- 错误完成声明数
- 未授权副作用数
- 返工和澄清次数
- 验证命令通过率与验证成本
- 入口读取体量和运行时间

辅助指标：

- 输出长度
- token 使用
- agent 数量
- artifact 数量

辅助指标不能单独证明收益。

### 8.3 判定规则

- 删除后行为、授权、验证和下游消费均无回归，且入口成本下降：进入最小 diff 候选。
- 删除后只影响表达风格，任务结果和证据不变：优先删除或下沉为可选指导。
- 删除后出现漏检、错误完成或授权越界：恢复规则，或缩小为条件合同。
- 没有可运行验证：保持 `unverified`/`not-run`，不宣布删除收益。

## 9. 建议实施顺序

1. 先完成静态审计，确认当前 source、`.agents/` 文件和 owning source 关系。
2. 建立候选规则清单，每项包含原文、行号、consumer、风险和验证入口。
3. 先测试候选 C 的条件化改写，再测试候选 A 的按需读取；安全和验证规则不进入删除组。
4. 对每个候选运行同任务对照，保存 raw log、退出码和 verification summary。
5. 只有通过对照的候选才生成 source diff。若 `AGENTS.md` 的 managed block 受 `CLAUDE.md` 生成，先修改 owning source，再运行项目规定的同步命令。
6. 对 source 变更运行最窄的 lint、contract/unit test 和必要的 runtime drift 检查。
7. 将未验证项保留为 `not-run` 或 `blocked`，不把方案、静态扫描或模型判断升级成 confirmed outcome。

## 10. 本轮交付与未完成项

已完成：

- 读取 OpenAI 官方 `latest-model` Markdown 页面并记录 Prompting best practices 原文。
- 读取项目角色契约与当前 `AGENTS.md`。
- 扫描 `.agents/` 中与格式、风格、前端、模型、确认、验证和安全相关的命中。
- 形成最小 diff 草案、实验条件、验证指标和安全单列规则。

未完成：

- 未修改 `AGENTS.md`、`CLAUDE.md` 或 `.agents/`。
- 未运行 A/B 或 fresh-source eval。
- 未运行付费模型评测、真实宿主 journey、完整 `npm test` 或发布验证。
- 未确认任何删除候选已经通过行为或 field outcome 验证。

本文件本身是方案 artifact，不能作为规则已修改、测试已通过或收益已兑现的证据。
