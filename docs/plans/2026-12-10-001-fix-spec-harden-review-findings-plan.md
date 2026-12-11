---
title: spec-harden 跨模型评审发现修复 - Plan
type: fix
date: 2026-12-10
status: active
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# spec-harden 跨模型评审发现修复 - Plan

## Goal Capsule

**目标**：让 `spec-harden` 的封存不再有已知的假通过路径。一份收据只能封存在它量出来时所在的那份基线上；入口引用到的文件不论在范围内外都受同样的约束；被排除、读不了、记不满的情形要么被拒绝，要么显式记入 `degraded`；`--ratchet` 与报告的热压缩率看同一个数字。

**推荐做法**：在 `harden-ir.v6.5` 上就地扩展，版本升到 `harden-ir.v6.6`，不新增模块、开关或依赖。11 条发现各有一条可重放的复现实验：先把实验固化进 `tests/unit/spec-harden-verification.test.js`，在未改动的脚本上确认反例为红，再按单元逐组修绿，最后同步 `SKILL.md`、usage 头与预算登记。

**权威顺序**：用户选定的三个方向 > 复现实验与当前源码（confirmed） > 本计划里由它们推导、未经用户确认的需求与技术决定 > 跨模型评审报告（advisory）。用户确认某条需求后，它升为产品决定，排在证据之前。

**关键决策焦点**：
- 收据绑定的是基线记录的清单，摘要从基线文档计算；清单之外的依赖不绑定，在 `SKILL.md` 里如实披露（KTD1）。
- `--overlay-exclude` 命中标尺就拒绝，其余排除在封存时记入 `degraded`（KTD2）。
- 热棘轮改用跟随口径，与报告一致，只在带 `--ratchet` 时生效（KTD3）。
- 范围外的入口引用只在「仍被引用」时核对（KTD5）。

**验证焦点**：聚焦单测里每条复现实验修后被拒或记入 `degraded`；N6 在变异体下变红；既有 135 条用例除计划内列明的调整外不变；全量单测、两个 lint 与 CHANGELOG 守护通过；真实仓库只读 `scan` 与封存空跑。

**最大风险与范围边界**：
- 最大的未证风险：复现实验只在 v6.5 上证实了假通过存在，修后的行为一行都没跑过；新规则也可能误拒合法流程。
- 两处相邻项不在 11 条发现里，是我补的，用户可以否决：不带 `--baseline` 的收据记入 `degraded`（KTD4）；候选新跟随的范围外文件没进收据时记入 `degraded`（KTD5）。
- 不做真实模型试点，不声称 token 节省。推送与开 PR 推迟到修完之后；运行时镜像留给提交后的发布链路；上一轮遗留的 R4–R7 不在范围。

**停止条件**：
- 任一【反例】在对应单元修完后仍为绿：该单元不算完成。
- 未列明的既有用例变红：先判断该改的是用例预期还是实现，并写明理由；不得放宽断言。
- 真实仓库只读核对出现成片误拒：停下回报，不自行把拒绝降为告警。

**收尾归属**：实施由 `spec-work` 按 U1 到 U11 的顺序执行。独立代码评审、提交、运行时镜像重新生成、试点与推送各需用户另行授权。

---

## Product Contract

**Product statement**：封存通过的收据，必须是在这份基线上、对着这些输入量出来的。探针读得到的输入要么被绑定，要么显式记入 `degraded`；报告与强制用同一口径。

**Problem Frame**：v6.5 修掉了伪 A/A 与清单漂移，跨模型评审仍找出 11 条路径。其中三条复现让已经变差的候选封存通过：换一份基线就能封存（#3）；删掉入口仍要求必读的范围外文档（#1）；把判据目录排除在工作区之外（#2）。前两条的 `degraded` 是空数组，第三条的复现记录没有打印这个字段。另有改写收据汇总数字（#6）、读不了的标尺静默消失（#7）等。这些路径不关掉，真实模型试点量到的「通过」没有意义。

**Confirmation status**：`unconfirmed`。绑定范围、排除策略、棘轮口径三个方向由用户在 2026-12-10 逐个选定，标注见 KTD1 到 KTD3。其余需求文本由评审发现与复现实验推导，未经用户逐条审阅。相关性限制：评审发现的复现、本计划与 v6.5 的实施出自同一代理，没有独立的人工批准。

**Product Key Decision**（governs R1–R13）：脚本只做确定性判断——这份收据是不是在这份基线上量的、交付的文件是否仍然相同、指定的文件能否读取；不替操作者接受降级，降级必须出现在 `degraded` 里。来源：评审报告为第一组发现定的规则（advisory），经复现实验 E1、E2、E5、E7 重新落地；用户通过三个方向的选择确认了它在三处的落法。

### Requirements

**信任边界**

| ID | Requirement | Source | Acceptance |
| --- | --- | --- | --- |
| R1 | 带 `--baseline` 量出的收据只能封存在它量出来时所在的那份基线上；基线清单（范围内的文件、标尺、入口引用到的文件）任一不同即拒绝。不带 `--baseline` 的收据仍可封存，但必须记入 `degraded`。 | 评审 #3；绑定范围为 KTD1，降级为 A1 | AE1, AE2 |
| R2 | 入口引用到的范围外文件与范围内文件同等对待：仍被引用却丢失时阻断，被引用且内容改变时须由收据覆盖，带基线时纳入 A 臂身份。候选新跟随的范围外文件没进收据时记入 `degraded`。 | 评审 #1；后半为 A2 | AE3, AE4, AE5 |
| R3 | 读不了的输入必须上报：`scan` 记入 `unreadable_inputs`；带不可读输入的基线、读不了标尺的 `bench` 与 `bisect` 一律拒绝。 | 评审 #7 | AE6 |
| R4 | 入口引用解析到仓库之外时不读内容，不输出其大小与哈希，只登记为仓库外引用。 | 评审 #8 | AE7 |
| R5 | `--overlay-exclude` 覆盖到标尺时 `bench` 与 `bisect` 开跑即拒绝；排除其他路径时照常运行，清单写入收据，封存记入 `degraded`。 | 评审 #2；策略为 KTD2 | AE8, AE9 |

**封存复算**

| ID | Requirement | Source | Acceptance |
| --- | --- | --- | --- |
| R6 | 封存复算以每臂的逐次运行记录为准；汇总字段、逐次记录与探针清单互相矛盾的收据被拒绝。 | 评审 #6 | AE10 |
| R7 | 同版对照的识别与 `bench` 判两臂相同的条件一致：有删除或文件改动就不是对照。 | 评审 #5 | AE11 |

**计量与测试**

| ID | Requirement | Source | Acceptance |
| --- | --- | --- | --- |
| R8 | `--ratchet` 的热棘轮与报告的热压缩率同口径，计入新跟随的范围外文件。 | 评审 #4；口径为 KTD3 | AE12 |
| R9 | 二进制文件的验收用例（N6）在候选臂漏写文件时必须变红。 | 评审 #9 | AE13 |

**接口与文案**

| ID | Requirement | Source | Acceptance |
| --- | --- | --- | --- |
| R10 | 探针标签重复时 `bench` 与 `bisect` 开跑即拒绝；输出目录命名不变。 | 评审 H1 | AE14 |
| R11 | `SKILL.md` 与脚本的行为、版本、原因码一致，并如实披露仍未绑定的输入。 | 评审 H2 与各项披露需要；仓库约定 | U11 的人工核对与契约测试 |
| R12 | 本计划未点名的行为保持不变；既有用例除计划内列明的调整外全部通过。 | 推断（回归约束） | 聚焦单测，全量单测 |
| R13 | 变更按仓库格式登记 CHANGELOG。 | 仓库约定 | CHANGELOG 守护测试 |

### Acceptance Examples

每条都通过公开 CLI 执行，断言退出码、机器可读原因与探针实际调用次数。括号里是对应的复现实验，配方见附录 B。

| ID | 场景 | 应观察到的结果 |
| --- | --- | --- |
| AE1 | 依赖两版：原版在 v1、v2 上都通过，候选只在 v1 上通过。v1 上量出的收据拿到「只改了未触达依赖后重新扫描」的第二份基线封存（E2） | 拒绝 `baseline_manifest_mismatch`；同一份收据用原基线封存通过 |
| AE2 | 不带 `--baseline` 量出的收据封存 | 通过，`degraded` 含 `receipt_baseline_unbound` |
| AE3 | 候选压缩入口并删掉入口仍在引用的范围外文档（X2）；只删文档、不换入口、不带收据（E6） | 两种都拒绝 `dangling_must_read`，报来源与目标 |
| AE4 | 基线引用的范围外文档内容被改：入口仍引用、收据未覆盖；或扫描后改动，再带基线开跑 | 封存拒绝 `receipt_uncovered_changes`；`bench` 与 `bisect` 拒绝 `baseline_identity_mismatch`，探针 0 次 |
| AE5 | 候选新引用一份既有的范围外文档，该文档不在收据里 | 通过，`degraded` 含 `external_ref_unbound`；经 `--cand-dir` 交付该文档后 `degraded` 为空 |
| AE6 | 单个标尺读不了（E5）：`scan` 时已不可读；扫描后改为不可读；不带基线；带这类条目的基线在权限恢复后封存 | `scan` 记入 `unreadable_inputs`；读不了标尺的 `verify`、`bench` 与 `bisect` 拒绝，探针 0 次；恢复后的封存拒绝 `baseline_unreadable_inputs`；同一文件可读时入哈希（X1） |
| AE7 | 入口链接越过仓库根（E4），或仓库内的符号链接指向仓库外 | `scan` 不读内容：`outside_repo` 为 `true`，无字节数与哈希，带告警 |
| AE8 | `--overlay-exclude` 覆盖标尺（E1） | `bench` 与 `bisect` 拒绝 `overlay_exclude_hits_ruler`，探针 0 次 |
| AE9 | 排除一个不含标尺的目录 | 照常运行，收据记 `overlay_exclude`；封存 `degraded` 含 `overlay_excluded` |
| AE10 | 改 `pass_count`、删探针行、改行标签（E3） | 都拒绝 `receipt_inconsistent`；未改动的收据结论不变 |
| AE11 | 候选目录原样带入口，另加一条删除（E8） | `bench` 为 `verified_equivalent`，封存通过且无 `aa_control_receipt`；真 A/A 仍有告警 |
| AE12 | 正文挪到范围外再链回（E7） | 带 `--ratchet` 拒绝 `ratchet_hot_bloat`；不带则通过，并输出跟随口径的增量 |
| AE13 | N6 在变异副本上运行（M1） | N6 变红；对照副本仍绿 |
| AE14 | 两条同标签探针（E9） | `bench` 与 `bisect` 拒绝 `invalid_arguments: duplicate probe label`，探针 0 次 |

---

## Planning Contract

### Key Technical Decisions

| KTD | Decision | Governs | Rationale 与被否定的替代 | Units |
| --- | --- | --- | --- | --- |
| KTD1 | 收据只绑定基线记录的清单：`files`、`code_files`、`ruler_hashes`、`external_entry_refs` 各取路径与哈希；摘要从基线文档计算，不重新扫描；清单之外的依赖不绑定，在 `SKILL.md` 披露 | R1 | 从基线文档计算不受扫描耗时字段影响，两次扫描同一棵树得到同一摘要，裸单文件模式也能绑定。清单没覆盖的文件（默认范围之外，或收窄 `--scope` 之后范围之外的依赖）仍然绑不住 (session-settled: user-approved — chosen over 把输入清单扩到整仓、对清单之外也做摘要: 整仓清单拖慢每次扫描并误拦无关改动，清单之外没有稳定的边界) | U1, U11 |
| KTD2 | `--overlay-exclude` 命中标尺时开跑即拒绝；其余排除写进收据，封存记入 `degraded` | R5 | 被排除的标尺在探针眼里等于不存在，脚本分不清这是为了省空间还是为了绕开判据，所以命中即拒绝；非标尺路径可能确实很大，拒绝会挡住合法瘦身 (session-settled: user-approved — chosen over 一律不允许排除、只标注不拒绝: 一律禁止会让大目录无法瘦身，只标注则被排除的判据仍算已参测) | U5 |
| KTD3 | 热棘轮改用跟随口径，与报告的热压缩率、达标判定同一口径 | R8 | 报告已经把新跟随的范围外文件算进热口径，棘轮却只看范围内，两个口径给出相反结论 (session-settled: user-approved — chosen over 保持范围内口径并写明只管范围内: 报告与强制不一致，只看退出码的消费者会把净增长当成通过) | U9 |
| KTD4 | 不带 `--baseline` 的收据降级放行，不拒绝 | R1 | 省略 `--baseline` 就能绕开 KTD1。拒绝会中断既有的无基线流程，降级标记足以让收口看见（A1） | U1 |
| KTD5 | 基线记录的范围外引用只在当前入口仍引用时核对；候选新跟随而未入收据的记降级，不拒绝 | R2 | 不再被引用的文件已退出热口径，探针也不再沿入口读到它（A3）；新跟随的文件可能在 bench 之后才写入，收据从未量过它（A2） | U2 |
| KTD6 | 读不了的输入：`ENOENT` 静默跳过，其余错误码一律上报；带不可读输入的基线被拒绝 | R3 | 候选目录新增的标尺在工作树里本就不存在，按缺失跳过才不误拦；其余读失败证明不了文件不存在。基线缺了哈希就无从核对，只能重扫 | U3 |
| KTD7 | 解析到仓库外的引用不读内容，登记为 `outside_repo` | R4 | 解析引用需要知道文件是否存在，这保持不变；大小与哈希对判定期限没有用处，却把仓库外文件的内容特征写进了产物 | U4 |
| KTD8 | 封存复算以每臂的逐次记录为准，`matrix` 与 `cmds` 逐位对应 | R6 | 逐次记录是探针运行留下的原始事实，汇总是它的派生；信任汇总等于信任结论本身 | U6 |
| KTD9 | 同版对照以「无删除且触达文件都未变」识别 | R7 | 与 `bench` 判两臂相同的条件对齐，封存才不会把真实 A/B 当成对照拒掉 | U7 |
| KTD10 | 探针标签重复时开跑即拒绝，不改输出目录命名 | R10 | 输出目录的命名被既有用例钉住，改名波及读者；拒绝重复更简单，也更早 | U10 |
| KTD11 | 版本升到 `harden-ir.v6.6`；旧产物具名拒绝，不迁移、不改写 | R1, R11 | 基线与收据的含义再次改变；沿用前序计划 KTD10 的做法（A5） | U1, U11 |
| KTD12 | 测试先行：每个单元先把场景写进聚焦文件、在当前脚本上确认反例为红，再改脚本；N6 用变异体确认 | R1–R10 | 评审的 11 条发现都配了可重放的复现实验，直接固化为用例；新增分组的名字以 `v6.6 U<N>` 开头，避免与 v6.5 分组的 `U<N>` 重名 | U1–U10 |

### Assumptions

以下都是我替用户做的判断，未经用户确认。A1 与 A2 是我补进来的相邻项，不在 11 条发现里。

| ID | Assumption | Source | 判断错误时的影响 | Invalidation |
| --- | --- | --- | --- | --- |
| A1 | 不带 `--baseline` 的收据降级放行，不拒绝（KTD4） | 既有验收用例里不带基线的流程很多；评审没有点名这种形态 | U1 少一个拒绝分支；不带基线的收据仍能封存，只是带上 `degraded` | 用户要求一律拒绝（需同步改四条既有用例） |
| A2 | 候选新跟随的范围外文件没进收据时记降级，不拒绝（KTD5） | E7 里 `docs/big.md` 是 bench 之后才写入的，收据从未量过它 | U2 少一个拒绝分支；这种收据仍能封存，只是带上 `degraded` | 用户要求拒绝 |
| A3 | 不再被入口引用的范围外文件不核对内容与存在性（KTD5） | 它已退出热口径，探针也不再沿入口读到它 | 删除这类文件不需要收据覆盖 | 试点里出现「删掉不再被引用的文档改变了行为」的证据 |
| A4 | 既有用例 S8 的 a、c、d 与 S14 的流程补 `--baseline`，断言不变 | 它们断言精确的 `degraded` 数组，本意是诚实流程；不补会因 A1 新增的降级取值变红 | 四条用例的调用参数多一项 | 用户否决 A1 |
| A5 | 版本升到 `harden-ir.v6.6`，旧产物具名拒绝、不迁移（KTD11） | 沿用前序计划 KTD10 的做法；基线与收据的含义再次改变 | v6.5 的基线与收据需要重新生成 | 用户要求兼容 v6.5 产物 |
| A6 | 生成运行时镜像不由本次重新生成 | `spec-first init` 会改写本仓库全部宿主的运行时镜像，属于宿主运行时变更 | `spec-first doctor` 会报镜像漂移；发布前需用户重新生成 | 用户明确要求本次运行 `spec-first init` |

### Interface Contracts

演进姿态：共享核心是脚本自身的 usage 头与 JSON 输出，没有其他实现方。能在既有字段上追加就追加；版本升级对旧产物不向后兼容，以具名拒绝表达，不做迁移。

| Interface | Mode | Consumers | Canonical artifact | Contract summary | Compatibility | Verification |
| --- | --- | --- | --- | --- | --- | --- |
| `harden-ir.cjs` 的命令行参数 | evolution | 按 `SKILL.md` 操作的 agent、人、聚焦单测 | `skills/spec-harden/scripts/harden-ir.cjs` 的 usage 头 | 不新增开关。`--baseline` 的作用扩到收据绑定；`--overlay-exclude` 与 `--pass-threshold` 的语义不变，拒绝条件增加 | 只增不删 | 聚焦单测；`npm run lint:skill-entrypoints` |
| 基线 schema `harden-ir.v6.6` | evolution（不兼容） | `bench`、`bisect`、`verify` | 脚本的 JSON 输出 | `external_entry_refs` 的条目新增 `outside_repo`（缺省视为 `false`；为 `true` 时 `bytes` 与哈希为 `null`）；自带非空 `unreadable_inputs` 的基线被拒绝 | v6.5 及更早的基线被具名拒绝；无迁移；回退即恢复旧脚本，产物原样保留 | 聚焦单测 |
| 收据 schema `harden-ir.v6.6` | evolution（不兼容） | `verify`、closeout 报告 | 脚本的 JSON 输出 | `verified_receipt.arm_a` 新增 `baseline_digest`；`verified_receipt` 新增 `overlay_exclude`，与 `k`、`cmds` 同级；复算要求逐次记录与汇总一致 | v6.5 及更早的收据被具名拒绝；无迁移 | 聚焦单测 |
| 原因码、告警与退出码 | evolution | 人、closeout 报告 | 输出的 `errors` 与 `warnings` | 新增原因码 `baseline_manifest_mismatch`（退出 1）、`baseline_unreadable_inputs`、`overlay_exclude_hits_ruler`、`invalid_arguments: duplicate probe label`（都是退出 2）；`unreadable_inputs` 新增于 `bench` 与 `bisect`（退出 2）。新增告警 `baseline_binding_unproven`、`external_ref_unbound`、`overlay_excluded`、`external_ref_outside_repo` | 只增 | 聚焦单测 |
| `verify` 输出的 `degraded` | evolution | closeout 报告（原样引用）、人 | `verify` 的 JSON | 新增取值 `receipt_baseline_unbound`、`external_ref_unbound`、`overlay_excluded` | 取值只增；既有取值含义不变 | 聚焦单测 |
| `verify` 的计量输出 | evolution | 人、closeout 报告 | `verify` 的 JSON | 新增 `hot_followed_byte_delta` 与 `hot_followed_est_tokens_delta`；`hot_byte_delta` 含义不变 | 只增 | 聚焦单测 |
| `SKILL.md` 与预算登记 | evolution | agent 入口、入口 lint | `skills/spec-harden/SKILL.md`、`src/cli/contracts/workflow-entry-budget.json` | 版本、原因码、降级取值与未绑定输入的披露同步；预算基线有意识地调高 | 只改文案与登记 | 见 Verification Contract 的契约测试清单 |

### Architecture Posture

`extend`：扩展现有单文件脚本与既有收据字段。不新增共享 helper、注册表、开关或依赖。生成运行时镜像不是候选归属面。

### De-risking and Smart Fallbacks

- **新规则误拒合法流程**：每个拒绝都带原因码与重跑路径，`SKILL.md` 写明触发条件。真实仓库只读核对若出现成片误拒，停下回报，不自行把拒绝降为告警。
- **不带 `--baseline` 的收据**：降级放行而不是拒绝，既有流程不会中断；`degraded` 与告警给出补跑方法。
- **跟随口径棘轮拦住合法瘦身**：不带 `--ratchet` 即放行，跟随口径的数字仍在报告里。
- **root 身份下读不了的用例被跳过**：在非 root 环境补跑之后才声称该路径已验证。

### Alternatives Considered

- **只修 3 条 P1，其余等试点之后再处理**：不采用。6 条 P2 里 #5、#6 是另一条假通过路径，#1 与 #7 同根；评审建议先处理发现再试点。
- **整仓绑定**（把输入清单扩到整仓并绑整仓摘要）：不采用，用户已否，见 KTD1。
- **给收据签名，靠密码学手段防改写**：不采用，见 Considered and Not Built。
- **新增开关让每项修复按需开启**：不采用。默认行为必须安全，开关会把修复变回自觉。

### Considered and Not Built

| 关注点 | 不做的原因 | 什么证据出现时重新考虑 |
| --- | --- | --- |
| 给收据签名或加 HMAC | 收据是本地文件；一致地改写收据与交付树不在威胁模型内，`SKILL.md` 已声明封存证明不了这一点 | 出现收据被第三方篡改的真实案例 |
| 把基线清单整体写进收据，以便报出差异文件 | 真实 Skill 的清单有数百项，收据膨胀；摘要足以判定，差异由两份基线给出 | 试点里 `baseline_manifest_mismatch` 的定位成本被证实过高 |
| 把 N6 的探针改成两臂都严格要求该文件 | 基线臂本来没有该文件，严格要求会让基线臂失败 | 无 |
| 把 `hot_byte_delta` 改成跟随口径 | 含义变更会波及既有读者，新增两个字段更稳 | 无 |
| 不再被引用的范围外文件，其删除仍须收据覆盖 | 它已退出信任边界，不影响探针与热口径（A3） | 试点里出现「删掉不再被引用的文档改变了行为」的证据 |
| 拒绝所有不带 `--baseline` 的收据 | 既有验收用例大量不带基线；降级标记已经足够响亮（A1） | 试点后 `receipt_baseline_unbound` 被证明不足以引起注意 |
| `bench` 时把候选臂新跟随的范围外引用也记进收据，封存时逐个核对 | 超出用户选定的「只绑基线记录的清单」（KTD1）；要在 `bench` 里对候选内容再跑一遍引用提取。现在用降级标记让这种输入可见（A2） | 试点或真实仓库核对出现「新跟随的范围外文件在 bench 之后被改写」的证据 |

### Risks

| 风险 | 影响 | 可能性 | 缓解 | 触发后的应对 |
| --- | --- | --- | --- | --- |
| 新规则误拒合法流程（范围外引用的身份核对、排除命中） | 合法候选被封存或 bench 拒绝 | 中 | 每个拒绝都给出重跑路径；`SKILL.md` 写明条件 | 试点里出现即按 `spec-debug` 处理；是否把该项降为告警由用户定 |
| 跟随口径棘轮拦住「把大段示例挪到范围外」的合法瘦身 | 封存失败 | 中 | 这是用户选定的口径；不带 `--ratchet` 即放行，数字仍在报告里 | 审查者读 `hot_external_followed` 后决定是否带 `--ratchet` |
| 不带基线的收据大量带上 `receipt_baseline_unbound`，操作者对 `degraded` 麻木 | 降级标记失去信号 | 中 | `SKILL.md` 要求始终带 `--baseline`；告警文案给出修法 | 试点后若噪声大，改为拒绝 |
| root 身份下读不了的用例被跳过 | 该路径未被验证 | 低 | 本机以非 root 身份运行聚焦单测 | 在非 root 环境补跑后才声称已验证 |
| 聚焦单测变慢 | 全量单测受测试套件每条命令 15 分钟上限的约束，新增用例把它推近上限 | 中 | 新用例 `--k` 取 1；同一夹具上的几个场景合成一条用例，复用一次扫描 | 拆出慢组并标注 |
| 设计、计划、实施与评审出自同一代理 | 相关性盲区 | 高 | 实施后按 `spec-work` 收尾做独立代码评审；试点或推送前再跑一次跨模型评审 | 发现问题按评审回路处理 |
| 证据目录 2027-01-08 过期 | 复现脚本不可用 | 确定 | 附录 B 与附录 D 自带夹具配方与变异内容 | 无 |

**高风险镜头**：触发一项，读取边界（评审 #8）。脚本会沿入口里的相对路径读到仓库之外。边界是仓库根的真实路径；执行点是 `scan` 登记范围外引用的循环；不拒绝，登记 `outside_repo` 并告警；存在性探测不变，字节数与哈希不进产物。资金、数据迁移、外部接口、隐私数据流、发布控制不适用。

**证明意图**（最大的未证风险是修复尚未运行；`required` 的意图在收口时逐条对到实际结果）：

| 证明意图 | 状态 | 承载 |
| --- | --- | --- |
| 每条复现实验在修后被拒或记入 `degraded` | required | AE1–AE14，聚焦单测 |
| 既有用例除计划内列明的调整外不变 | required | 聚焦单测；全量单测 |
| N6 在变异体下变红 | required | U8 的变异确认 |
| 新规则在真实仓库里不误拒、不崩 | required | 真实仓库只读 `scan` 与封存空跑（手工证据） |
| 真实模型试点（A/A 波动、配对 A/B、token 计量） | deferred | 用户；声称 token 节省之前 |
| 修完后的跨模型复审 | deferred | 用户；推送之前 |

**Open Questions**：无阻塞项。最可能被用户改向的是两处相邻项（KTD4、KTD5 的后半）：改向只影响 U1、U2 各一个分支。

---

## High-Level Technical Design

三个产物、一条链路不变：`scan` 生成基线，`bench` 或 `bisect` 生成收据，`verify` 同时消费两者并重新扫描当前工作树。本次在链路上补三类门：开跑前多查五种情形，封存多比一份清单摘要，算不进信任边界的输入进 `degraded`。以下为方向性草图，不是实现代码；门的先后以实现为准，只要求开跑前的门全部先于探针。不带 `--baseline` 或不带收据时，对应的门不存在。

**图 1：`bench` 与 `bisect` 开跑前的门**（带 `--baseline` 时；不带时跳过两个基线门）。

```mermaid
flowchart TB
    A["解析命令行"] --> G2{"探针标签重复？"}
    G2 -- "是" --> X2["拒绝 invalid_arguments: duplicate probe label"]
    G2 -- "否" --> G0{"基线是 v6.6 且不带读不了的输入？"}
    G0 -- "否" --> X1["拒绝 baseline_schema_unsupported 或 baseline_unreadable_inputs"]
    G0 -- "是" --> H["算 A 臂的标尺哈希"]
    H --> G5{"有读不了的标尺？"}
    G5 -- "是" --> X5["拒绝 unreadable_inputs"]
    G5 -- "否" --> G3{"--overlay-exclude 命中标尺？"}
    G3 -- "是" --> X3["拒绝 overlay_exclude_hits_ruler"]
    G3 -- "否" --> G4{"A 臂的文件、标尺与入口引用都等于基线？"}
    G4 -- "否" --> X4["拒绝 baseline_identity_mismatch"]
    G4 -- "是" --> G6{"两臂相同？"}
    G6 -- "是" --> X6["A/A 对照或 identical_arms"]
    G6 -- "否" --> R["运行探针"]
    R --> W["写收据：verified_receipt.arm_a 含 baseline_digest，verified_receipt 含 overlay_exclude"]
```

以上拒绝都是探针 0 次。「有读不了的标尺」排在身份复核之前：读不了的标尺不会再被报成工作树变了。

**图 2：`verify` 的门顺序**（带 `--baseline` 与收据的封存）。多数门把错误累加到同一份输出，任一门失败即不通过；版本不符、身份不符与摘要不符当场结束。

```mermaid
flowchart TB
    V["读入基线与收据"] --> V1{"两者都是 v6.6？"}
    V1 -- "否" --> X1["具名拒绝，退出 2"]
    V1 -- "是" --> V2["重新扫描当前工作树"]
    V2 --> V2a{"现在仍有读不了的输入？"}
    V2a -- "是" --> X1b["unreadable_inputs，退出 1"]
    V2a -- "否" --> V1b{"基线自带读不了的输入？"}
    V1b -- "是" --> X1c["baseline_unreadable_inputs，退出 2"]
    V1b -- "否" --> V3{"收据记录了 arm_a？"}
    V3 -- "否" --> X2["arm_a_identity_missing"]
    V3 -- "是" --> V4{"A 臂的文件与标尺等于基线？"}
    V4 -- "否" --> X3["baseline_identity_mismatch"]
    V4 -- "是" --> V4b{"arm_a.baseline_digest 等于这份基线的清单摘要？"}
    V4b -- "不同" --> X3b["baseline_manifest_mismatch"]
    V4b -- "相同或收据没有摘要" --> V5["逐次记录复算，交付文件与标尺核对，收据外变更含仍被引用的范围外文件"]
    V5 --> V6{"仍有基线存在、现在缺失的必读引用？"}
    V6 -- "是" --> X4["dangling_must_read"]
    V6 -- "否" --> V7{"第三臂失败且未放行？"}
    V7 -- "是" --> X5["baseline_ruler_failed"]
    V7 -- "否" --> V8{"带 --ratchet 且跟随口径的热度增长？"}
    V8 -- "是" --> X6["ratchet_hot_bloat"]
    V8 -- "否" --> V9["通过，degraded 列出未绑定的输入"]
```

**图 3：哪些输入由什么绑定**。

```mermaid
flowchart TB
    B["基线清单：范围内的文件、标尺、入口引用到的文件"] --> D["清单摘要写入收据的 arm_a.baseline_digest"]
    B --> I["开跑前预检：A 臂等于基线"]
    D --> M{"封存时摘要一致？"}
    M -- "否" --> R1["baseline_manifest_mismatch"]
    M -- "一致" --> C["收据的文件哈希覆盖交付文件与改动的范围外引用"]
    M -- "收据没有摘要" --> G1["degraded: receipt_baseline_unbound"]
    C --> U{"探针读得到、却没被绑定的输入？"}
    U -- "新跟随且未入收据的范围外文件" --> G2["degraded: external_ref_unbound"]
    U -- "被排除的非标尺路径" --> G3["degraded: overlay_excluded"]
    U -- "都没有" --> OK["degraded 为空"]
```

**入口与开关的组合行为**：

| 入口 | 条件 | 结果 |
| --- | --- | --- |
| `bench`、`bisect` | `--overlay-exclude` 覆盖标尺 | `overlay_exclude_hits_ruler`，探针 0 次 |
| `bench`、`bisect` | 排除非标尺路径 | 照常运行；收据记 `overlay_exclude`；封存 `degraded` 含 `overlay_excluded` |
| `bench`、`bisect` | 标尺读不了，或基线自带读不了的输入 | `unreadable_inputs` 或 `baseline_unreadable_inputs`，探针 0 次 |
| `bench`、`bisect` | 探针标签重复 | `invalid_arguments: duplicate probe label`，探针 0 次 |
| `bench`、`bisect` | 带 `--baseline`，入口引用到的范围外文件在扫描后变了 | `baseline_identity_mismatch`，探针 0 次 |
| `bench`、`bisect` | 带 `--baseline`，其余正常 | 收据的 `arm_a.baseline_digest` 绑定这份基线 |
| `bench`、`bisect` | 不带 `--baseline` | 收据可封存，`degraded` 含 `receipt_baseline_unbound` |
| `verify` | 收据的摘要与这份基线不同 | `baseline_manifest_mismatch`，退出 1 |
| `verify` | 有读不了的输入 | 现在仍读不了报 `unreadable_inputs`（退出 1）；已恢复而基线带着条目的报 `baseline_unreadable_inputs`（退出 2） |
| `verify` | 候选新引用了未入收据的范围外文件 | 通过，`degraded` 含 `external_ref_unbound` |
| `verify` | 带 `--ratchet`，热上下文经新跟随的范围外文件净增长 | `ratchet_hot_bloat`，退出 1 |
| `verify` | 不带 `--ratchet`，同上 | 通过，输出跟随口径的增量 |

---

## Implementation Units

| U-ID | 单元 | 触达文件 | 依赖 |
| --- | --- | --- | --- |
| U1 | 收据绑定基线清单与版本升级 | `harden-ir.cjs`、聚焦测试 | 无 |
| U2 | 范围外的入口引用进入信任边界 | `harden-ir.cjs`、聚焦测试 | U1 |
| U3 | 读不了的输入上报 | `harden-ir.cjs`、聚焦测试 | U1 |
| U4 | 仓库外的引用不读 | `harden-ir.cjs`、聚焦测试 | U2 |
| U5 | 排除策略 | `harden-ir.cjs`、聚焦测试 | U1 |
| U6 | 封存复算以逐次记录为准 | `harden-ir.cjs`、聚焦测试 | U1 |
| U7 | 同版对照的识别对齐 | `harden-ir.cjs`、聚焦测试 | U1 |
| U8 | 二进制用例钉住候选臂漏写 | 聚焦测试 | 无 |
| U9 | 热棘轮跟随口径 | `harden-ir.cjs`、聚焦测试 | U2 |
| U10 | 重复探针标签拒绝 | `harden-ir.cjs`、聚焦测试 | U1 |
| U11 | `SKILL.md`、usage 头、预算登记与 CHANGELOG | `SKILL.md`、`harden-ir.cjs`、预算登记、`CHANGELOG.md` | U1–U10 |

### U1. 收据绑定基线清单与版本升级

**Goal:** 一份收据只能封存在它量出来时所在的那份基线上；省略 `--baseline` 跑出的收据不再与绑定过的收据看起来一样。

**Requirements:** R1, R12（KTD1, KTD4, KTD11）。

**Dependencies:** 无，首个单元。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（新增 `baselineManifestDigest`；`runBench` 与 `runBisect` 的收据；`runVerifyTier0` 的身份复核与 `degraded`；`SCHEMA_VERSION` 与 usage 头）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- `baselineManifestDigest` 对基线文档记录的四类清单求 SHA-256：`files` 与 `code_files` 取路径与哈希，`ruler_hashes`，`external_entry_refs` 取路径与哈希。每类按路径排序后做规范 JSON；字段缺失按空集。只读基线文档，不重新扫描。
- 带 `--baseline` 时，`bench` 的两种模式与 `bisect` 在收据的 `verified_receipt.arm_a` 下写入 `baseline_digest`。裸单文件模式同样适用。
- 封存在既有 A 臂身份复核之后比较摘要。收据的摘要与当前基线不同时拒绝 `baseline_manifest_mismatch`，退出 1，提示用这份基线重跑 `bench` 或 `bisect`。原因里不列差异文件：收据只有摘要，差异由两份基线给出。
- 收据没有摘要时不拒绝。其余核对通过后 `degraded` 含 `receipt_baseline_unbound`，并给告警 `baseline_binding_unproven`，提示带 `--baseline` 重跑。
- 版本升到 `harden-ir.v6.6`。`v6.5` 及更早的基线与收据按既有规则具名拒绝，不迁移、不改写。
- 既有用例里断言精确 `degraded` 数组、又没带基线的四条流程（S8 的 a、c、d 与 S14）补 `--baseline`，断言不变（A4）。

**Test scenarios:**
- S1【反例】依赖两版：原版在依赖 v1、v2 上都通过探针，候选只在 v1 上通过。v1 上量出的收据拿到「只改了未触达依赖后重新扫描」的第二份基线封存：退出 1，`baseline_manifest_mismatch`。v6.5 通过（E2）。
- S2【对照】S1 的收据用原基线封存：通过，`degraded: []`。
- S3【反例】不带 `--baseline` 的收据，单文件与补丁各一条：封存通过，`degraded` 含 `receipt_baseline_unbound`，告警含 `baseline_binding_unproven`。v6.5 的 `degraded` 为空。
- S4【护栏】带基线的三种入口（单文件 `bench`、补丁 `bench`、`bisect`）：收据 `arm_a.baseline_digest` 存在；对同一棵树重新扫描后摘要相同；基线里只多一个未触达文件时摘要不同。
- S5【反例】`v6.5` 的基线与收据：分别报 `baseline_schema_unsupported` 与 `receipt_schema_unsupported`，退出 2。
- S6【护栏】S12（触达路径漂移先报 `baseline_identity_mismatch`）与补了基线的 S8、S14 不变。

**Execution note:** 测试先行。先把本单元的场景写进聚焦文件并确认 S1、S3、S5 在 v6.5 上为红，再改脚本。S5 与第 2056、2069、2089 行的版本字面量一起改。

**Verification:** 单元聚焦与聚焦单测通过；S8、S14 所在分组不变。

### U2. 范围外的入口引用进入信任边界

**Goal:** 入口要求读取的范围外文件与范围内文件受同样的约束：仍被引用却丢了就阻断，被引用且变了就必须由收据覆盖。

**Requirements:** R2, R12（KTD5）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runVerifyTier0` 的基线文件集合、收据外变更核对与新跟随引用；`checkArmAIdentity`）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 基线 `external_entry_refs` 的路径并入「基线文件集合」。当前仍不解析的引用若落在其中，报 `dangling_must_read`。机制不变，只扩集合。
- 基线记录的仓库内范围外引用，当前入口仍在引用且哈希已变时进入收据外变更核对：收据的 `files` 覆盖了才通过，否则报 `receipt_uncovered_changes`。哈希取自当前扫描，不另外读盘。
- 不再被入口引用的范围外文件不核对（A3）。
- 带基线与收据封存时，当前入口跟随的范围外引用里，基线没记录过、收据 `files` 也没覆盖的那些，是探针读得到却没被绑定的输入。收据被接受后 `degraded` 含 `external_ref_unbound`，告警列出路径，提示用 `--cand-dir` 交付该文件后重跑（A2）。
- `checkArmAIdentity` 在仓库模式下比较当前扫描与基线的 `external_entry_refs`，只比基线记录过的路径与哈希。不同时报 `baseline_identity_mismatch`，探针 0 次；`bench` 与 `bisect` 都生效。
- 既有用例若因本单元变红，先看它是不是在删基线引用的范围外文件：是，则用例预期应更新为拒绝，并写明；不是，则修实现。

**Test scenarios:**
- S1【反例】入口含指向 `docs/guide.md` 的反引号必读指令。候选压缩入口并经 `.harden-deleted.json` 删掉该文档，带 `--ratchet` 封存：退出 1，`dangling_must_read`，报来源与目标。v6.5 通过（X2）。
- S2【反例】扫描后只删该文档、入口不变、不带收据：退出 1，`dangling_must_read`（E6）。
- S3【反例】该文档内容被改、入口仍引用、收据未覆盖：`receipt_uncovered_changes`。v6.5 通过。
- S4【反例】扫描后改掉该文档，带 `--baseline` 跑 `bench` 与 `bisect`：`baseline_identity_mismatch`，退出 2，探针 0 次。v6.5 探针照跑。
- S5【对照】候选去掉引用并删除该文档（删除在收据里），或经 `--cand-dir` 交付改后的文档：两种都封存通过，`degraded: []`。
- S6【护栏】候选去掉引用、收据覆盖入口之后，该文档再被改或删除：不报新的错误，也不进 `degraded`。
- S7【反例】单文件模式的候选新引用一份既有的范围外文档，该文档不在收据里：封存通过，`degraded` 含 `external_ref_unbound`。v6.5 的 `degraded` 为空。
- S8【护栏】范围外文件经 `--cand-dir` 交付的压缩流程：`degraded: []`。

**Execution note:** 测试先行。S1 到 S4、S7 在 v6.5 上为红。

**Verification:** 单元聚焦通过；聚焦单测里引用相关分组不变。

### U3. 读不了的输入上报

**Goal:** 探针可能用到的输入读不了时，脚本不再静默当成不存在。

**Requirements:** R3（KTD6）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`readBufferSafe`、`hashRulerPaths`、`filesUnderExplicitRuler`、`runScan` 登记范围外引用的循环、`readBaselineDoc`、`runVerifyTier0`、`runBench` 与 `runBisect` 里计算标尺哈希的调用）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- `readBufferSafe` 的失败结果带上错误码。
- `hashRulerPaths` 读文件失败且错误码不是 `ENOENT` 时上报给调用方传入的回调；`ENOENT` 保持静默跳过。`runScan` 已经把登记函数作为 `onError` 传了进来，只是它现在只到目录遍历这一层，读文件失败没人接。显式登记的标尺根同样把回调透传给目录遍历（`filesUnderExplicitRuler`）。
- `scan` 登记范围外引用时（现在读失败即跳过），读失败且不是 `ENOENT` 就记入 `unreadable_inputs`。
- 基线自带非空 `unreadable_inputs` 时，`bench` 与 `bisect` 在读入基线后立即报 `baseline_unreadable_inputs`，退出 2，探针 0 次。`verify` 把这项检查放在重扫之后：现在仍有读不了的输入时报既有的 `unreadable_inputs`（退出 1）；当前扫描干净而基线带着条目时报 `baseline_unreadable_inputs`（退出 2），提示修好权限后重新扫描。
- `bench` 与 `bisect` 里计算 A 臂与收据标尺哈希的调用都挂同一个收集器。A 臂哈希算完就检查：有读不了的标尺时报 `unreadable_inputs`，退出 2，探针 0 次。这一步排在身份复核之前，读不了的标尺不会再被报成内容变了。

**Test scenarios:**（非 root 身份运行，root 下跳过）
- S1【反例】`skills/foo/evals/cases/a.yaml` 改为不可读后 `scan`：`unreadable_inputs` 含它。v6.5 为空（E5）。
- S2【对照】同一文件可读：出现在 `ruler_hashes` 里（X1）。
- S3【反例】基线正常，扫描后把一个标尺改为不可读：`verify`（不带收据）、`bench` 与 `bisect` 都报 `unreadable_inputs`，后两者探针 0 次。v6.5 都拒绝，但原因指错了：`verify` 报 `bench_receipt_missing`，把标尺当成被删；带 `--baseline` 的 `bench` 与 `bisect` 报 `baseline_identity_mismatch`，当成工作树变了。
- S4【反例】用扫描时就不可读的标尺产出的基线跑 `bench` 与 `bisect`：`baseline_unreadable_inputs`，退出 2，探针 0 次。
- S5【反例】同一份基线，权限恢复后不带收据封存（当前扫描干净、基线带着条目）：`baseline_unreadable_inputs`，退出 2。v6.5 报的是 `bench_receipt_missing`，把原因指到收据上，不提基线自带不可读条目。
- S6【反例】不带 `--baseline`、标尺不可读：`bench` 拒绝 `unreadable_inputs`，探针 0 次。v6.5 照跑。
- S7【护栏】候选目录新增的标尺在工作树里不存在：不报。
- S8【护栏】既有的范围内不可读子目录用例不变：仍报 `unreadable_inputs`，退出 1。

**Execution note:** 测试先行。S1、S3 到 S6 在 v6.5 上为红。用例结束前恢复文件权限。

**Verification:** 非 root 身份下单元聚焦通过。

### U4. 仓库外的引用不读

**Goal:** 入口里的相对路径解析到仓库之外时，脚本不再读出并在产物里输出该文件的大小与哈希。

**Requirements:** R4（KTD7）。

**Dependencies:** U2（新跟随引用的降级判断要识别仓库外条目）。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`extractMarkdownRefs` 与 `runScan` 登记范围外引用的循环；`assertNoSymlinkEscape`；`buildTierChanges`、清单摘要、身份比较对空哈希的处理）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 解析结果越出仓库根（相对路径以 `..` 开头或为绝对路径），或沿路径逐段检查发现符号链接指向仓库根之外时，该引用记为 `outside_repo: true`，`bytes`、`sha256`、`norm_sha256` 为 `null`，`est_tokens` 为 0，不读内容。`scan` 给告警 `external_ref_outside_repo`。
- 符号链接检查复用 `assertNoSymlinkEscape` 的逐段判定。它现在以抛错表达结果，登记处需要只返回真假的写法：把判定抽成返回布尔的函数，原函数改为调用它后再抛错，既有调用方的行为不变。
- 解析引用时的存在性探测不变，`broken_links` 的行为不变。
- 下游只按路径处理 `outside_repo` 条目：清单摘要取空哈希，身份比较跳过，热口径与热分级台账的字节数记 0。

**Test scenarios:**
- S1【反例】入口含指向仓库外文件的相对链接：`scan` 输出里该引用为 `outside_repo: true`，`bytes` 与 `sha256` 为 `null`，带告警；输出的任何位置不含该文件的大小与哈希。v6.5 输出该文件的大小与哈希（E4）。
- S2【反例】仓库内的符号链接指向仓库外的文件：同上。
- S3【护栏】带仓库内范围外引用的树做正常压缩并封存：通过。
- S4【护栏】越界的引用不存在时仍按断链处理。

**Execution note:** 测试先行。S1、S2 在 v6.5 上为红。

**Verification:** 单元聚焦通过。

### U5. 排除策略

**Goal:** 被排除在工作区之外的判据不能再算作已参测；其余排除留在证据里。

**Requirements:** R5（KTD2）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runBench` 与 `runBisect` 的开跑前检查与收据；`runVerifyTier0` 的 `degraded`；usage 头）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 检查集合是这次运行两次标尺哈希的键：A 臂的与候选臂的（后者写进收据）。候选触达的标尺与显式登记的标尺都在其中；判据脚本不在自动发现范围内时，操作者用 `--ruler-paths` 登记，登记后同受这条保护。
- 任一键等于某个排除路径或位于其下时报 `overlay_exclude_hits_ruler`，退出 2，探针 0 次。`bench` 与 `bisect` 都生效。
- 用户给的排除清单写进收据 `verified_receipt` 的 `overlay_exclude`，与 `k`、`cmds` 同级。`--keep-outputs-dir` 落在仓库内时的内部排除不写、不算降级。
- 封存：收据被接受且 `overlay_exclude` 非空时 `degraded` 含 `overlay_excluded`，告警列出被排除的路径。
- 既有用例若因本单元变红，先看它排除的是不是标尺。

**Test scenarios:**
- S1【反例】候选删掉守卫句，探针读取工作区 `tests/` 下的用例，带 `--overlay-exclude tests`：`bench` 退出 2，`overlay_exclude_hits_ruler`，探针 0 次。v6.5 为 `verified_equivalent`（E1）。
- S2【反例】`bisect` 带命中的排除：同样拒绝。
- S3【反例】排除一个不含标尺的目录：探针照跑，收据 `overlay_exclude` 记录该路径；应用后封存通过，`degraded` 含 `overlay_excluded`。v6.5 的 `degraded` 为空，收据无记录。
- S4【护栏】`--keep-outputs-dir` 指向仓库内：收据 `overlay_exclude` 为 `[]`，封存不产生 `overlay_excluded`。
- S5【护栏】不带 `--overlay-exclude`：收据 `overlay_exclude` 为 `[]`。

**Execution note:** 测试先行。S1 到 S3 在 v6.5 上为红。

**Verification:** 单元聚焦通过。

### U6. 封存复算以逐次记录为准

**Goal:** 改写汇总数字或删掉探针行的收据不能再封存。

**Requirements:** R6（KTD8）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`benchVerdictFromReceipt` 与 `runVerifyTier0` 的 `bisect` 分支）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 每臂的通过次数从 `runs` 重算，取 `passed` 为真的条数；`pass_k` 按重算的通过次数与该臂的 `pass_threshold` 重算。
- 以下任一情况报 `receipt_inconsistent`，退出 1：`runs` 缺失或为空；条数不等于该臂的 `k`；重算的通过次数或 `pass_k` 与记录不符；臂上的 `k` 或 `pass_threshold` 与收据记录的值不符；`matrix` 的行数与 `cmds` 不对应；第 i 行的标签与第 i 条命令解析出的标签不同。`cmds` 与 `k`、`pass_threshold` 记在收据的 `verified_receipt` 里。
- `bisect` 收据的 `final_suite` 每行带同样的逐次记录，按同一套规则复算，标签同样与 `cmds` 逐位核对。

**Test scenarios:**
- S1【反例】两条探针、`--k 2`，候选第二条全败。只把候选臂的 `pass_count` 改成 2（`runs` 仍是两条失败）：`receipt_inconsistent`。v6.5 通过（E3）。
- S2【反例】同一份收据删掉失败探针那一行（`cmds` 两条、`matrix` 一行）并改结论：`receipt_inconsistent`。v6.5 通过。
- S3【反例】把某一行的标签改成另一条探针的标签：`receipt_inconsistent`。
- S4【对照】未改动的通过收据封存通过；未改动的 `regressed` 收据仍按 `bench_receipt_not_equivalent` 拒绝。
- S5【护栏】既有 #9（改 `pass_k` 与 `final_suite` 的通过次数）仍被拒。

**Execution note:** 测试先行。S1 到 S3 在 v6.5 上为红。

**Verification:** 单元聚焦通过。

### U7. 同版对照的识别对齐

**Goal:** 「入口原样、另有删除」是真实的 A/B，不再被当成同版对照而拒绝封存。

**Requirements:** R7（KTD9）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runVerifyTier0` 的 `isControlReceipt`）；`tests/unit/spec-harden-verification.test.js`。

**Approach:** `isControlReceipt` 增加「`deleted` 是空数组」的条件，与 `bench` 判两臂相同的条件（无删除且触达文件都未变）一致。

**Test scenarios:**
- S1【反例】候选目录原样带入口文件，另加一条删除：`bench` 为 `verified_equivalent`；应用后封存通过，无 `aa_control_receipt` 告警。v6.5 封存报 `bench_receipt_not_equivalent` 并带该告警（E8）。
- S2【护栏】真 A/A（收据 `aa_control` 为 `true`）仍给 `aa_control_receipt` 告警。
- S3【护栏】交付文件等于 A 臂、无删除、却标 `verified_equivalent` 的伪对照仍被拒。

**Execution note:** 测试先行。S1 在 v6.5 上为红。

**Verification:** 单元聚焦通过。

### U8. 二进制用例钉住候选臂漏写

**Goal:** N6 在候选臂拿不到二进制文件时变红。

**Requirements:** R9（KTD12）。

**Dependencies:** 无。

**Files:** `tests/unit/spec-harden-verification.test.js`（N6）。

**Approach:** 探针保持「文件不存在则退出 0」，因为基线臂本来没有该文件；把看到的情形写进 `$HARDEN_OUTPUT_DIR` 下的 `binary-status.txt`（`present` 或 `absent`）。用例带 `--keep-outputs-dir`，从 `matrix` 的运行记录里取 `output_dir`，断言该探针 A 臂为 `absent`、B 臂为 `present`。不新增导出。

**Test scenarios:** 用例本身即交付。改后在当前脚本上仍通过；变异副本下的表现见 Verification。

**Execution note:** 用附录 D 的变异体做一次确认。变异脚本在证据目录里，2027-01-08 过期，以附录为准。

**Verification:** `npx jest tests/unit/spec-harden-verification.test.js --runInBand -t "N6"` 在当前脚本上通过；按附录 D 的跑法，变异副本下 N6 失败、对照副本下通过。变异确认是手工证据，结果记入实施记录。

### U9. 热棘轮跟随口径

**Goal:** `--ratchet` 与报告的热压缩率看同一个数字，正文挪到范围外再链回不再被放行。

**Requirements:** R8（KTD3）。

**Dependencies:** U2。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runVerifyTier0` 的棘轮与输出）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 热棘轮改用跟随口径：生效条件不变（基线的热 token 估计大于 0），比较对象从范围内的热 token 估计换成 `followedTokens`。沿用「基线已引用的范围外文件两侧都不计」。
- 错误文案带跟随口径的增量与新跟随的文件数。
- 输出新增 `hot_followed_byte_delta` 与 `hot_followed_est_tokens_delta`。`hot_byte_delta` 含义不变，仍只算范围内。
- 只在带 `--ratchet` 时生效。

**Test scenarios:**
- S1【反例】候选把约 24 KB 的正文挪到 `docs/big.md`，再从入口链回，带 `--ratchet` 封存：退出 1，`ratchet_hot_bloat`。v6.5 通过（E7）。
- S2【对照】挪到比原文更小的范围外文件：棘轮通过。
- S3【护栏】不带 `--ratchet`：S1 通过，`hot_followed_est_tokens_delta` 为正，与 `hot_external_followed` 列出的文件一致。此时 `degraded` 含 U2 的 `external_ref_unbound`，不断言为空。
- S4【护栏】总量棘轮与重复棘轮不变。勘误（2026-12-11）：原文写「范围内增长的既有棘轮用例」，计划编写时误以为存在这样的既有用例，实际没有；实施时改为直接断言总量棘轮与重复棘轮两条路径。

**Execution note:** 测试先行。S1 在 v6.5 上为红。

**Verification:** 单元聚焦通过。

### U10. 重复探针标签拒绝

**Goal:** 同名探针不再共用输出目录、互相覆盖留档。

**Requirements:** R10（KTD10）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runBench` 与 `runBisect` 里 `parseLabeledCmd` 得到命令清单之后、任何基线读取之前）；`tests/unit/spec-harden-verification.test.js`。

**Approach:** 标签重复时报 `invalid_arguments: duplicate probe label "<标签>"`，退出 2，探针 0 次。显式标签与默认标签相撞同样拒绝。输出目录命名不变。

**Test scenarios:**
- S1【反例】两条命令都标 `same::`：拒绝，探针 0 次。v6.5 照跑，两条探针的 A 臂输出目录相同（E9）。
- S2【反例】一条标 `probe-2::`，另一条无标签排在第二位：拒绝。
- S3【护栏】两条无标签命令：标签为 `probe-1` 与 `probe-2`，照常运行；既有的输出目录命名用例不变。
- S4【护栏】`bisect` 同样拒绝。

**Execution note:** 测试先行。S1、S2 在 v6.5 上为红。

**Verification:** 单元聚焦通过。

### U11. `SKILL.md`、usage 头、预算登记与 CHANGELOG

**Goal:** 入口文档与脚本的行为、版本、原因码一致，并如实写出仍未绑定的输入。

**Requirements:** R11, R12, R13。

**Dependencies:** U1–U10。

**Files:** `skills/spec-harden/SKILL.md`；`skills/spec-harden/scripts/harden-ir.cjs` 的 usage 头；`src/cli/contracts/workflow-entry-budget.json`；`CHANGELOG.md`。

**Approach:**
- `SKILL.md` 用英文，不出现 `evals/` 加文件名的路径字面量：
  - 标题行的版本改为 v6.6。
  - `bench` 段：收据带基线清单摘要，`baseline_manifest_mismatch` 的处理是用当前基线重跑；不带 `--baseline` 的收据封存时记 `receipt_baseline_unbound`；带 `--baseline` 时入口引用到的范围外文件须与扫描时一致；`--overlay-exclude` 命中标尺即拒绝，其余在封存记入 `degraded`；探针标签不得重复。
  - 改写 `--k 3 --pass-threshold 2` 的建议：`--pass-threshold` 只在基线自身抖动时决定基线是否有效；候选通过次数少于基线就是 `regressed`，要放行必须带 `--allow-pass-regression`，封存也要带并记入 `degraded`（H2）。
  - 标尺段：读不了的标尺在 `scan` 里记入 `unreadable_inputs`，`bench`、`bisect`、`verify` 遇到即拒绝；自带这类条目的基线要重新扫描。
  - 封存段：`degraded` 的三个新取值；范围外引用与范围内文件同核；如实披露绑定只覆盖 `--scope` 范围内的文件、标尺与入口引用到的文件，三者之外的依赖不绑定，默认范围只有 `AGENTS.md`、`CLAUDE.md` 与 `skills`。
  - Closeout 段：`--ratchet` 用跟随口径。
  - 入口本身是热上下文：新陈述并入既有句子，删掉被取代的说法。
- usage 头同步新原因码与字段。
- `workflow-entry-budget.json` 里 `spec-harden` 的行数与字节上限调高到实际值。预算合同的说明要求调高必须是有意识的，调高的幅度与理由记入实施记录。
- `CHANGELOG.md` 加一条 `fix(skills)`。

**Test scenarios:** 不新增用例（纯文档与登记）。验收靠既有契约测试，以及人工核对：`SKILL.md` 的每条新增陈述都指到证明它的用例，对照表记入实施记录。

**Verification:** 契约测试（六个文件）通过；`npm run lint:skill-entrypoints` 与 `npm run lint:workflow-entry-budget` 通过；CHANGELOG 守护测试通过；对照表已记入实施记录。

---

## Verification Contract

先跑最窄的命令，单元全部完成后再跑全量。每条命令都读退出码与输出，不通过就如实报告。

**Product Contract confirmation**：`unconfirmed`（见 Product Contract）。

**最大的未证风险**：修复尚未运行。11 条复现只在 v6.5 上证实了假通过存在。

**证据权威与来源绑定**：聚焦单测的输出是本机运行结果；收口时记录脚本与测试文件的 SHA-256，结果只对该指纹有效。跨模型评审是 advisory，复现实验是第一方证据（见 Evidence & Limitations）。

**基线记录**：实施的第一个单元开始前运行 `npm run test:smoke` 与 `npm run test:integration`，记下结果，供收口对比。

| 类别 | 命令 | 证明什么 | 盲区 |
| --- | --- | --- | --- |
| 单元聚焦 | `npx jest tests/unit/spec-harden-verification.test.js --runInBand -t "v6.6 U<N>"` | 本单元的反例被拒或记入 `degraded`，对照通过 | 只覆盖本单元，不证明与其他单元组合后仍成立 |
| 聚焦单测 | `npx jest tests/unit/spec-harden-verification.test.js --runInBand` | 11 条发现的复现实验修后全部被拒或记入 `degraded`；既有用例除计划内调整外不变 | 桩探针是确定性的，不反映真实模型行为或 token 变化 |
| 变异确认（手工证据） | 按附录 D 建副本后，`npx jest --config '{"rootDir":"<临时目录>","testEnvironment":"node","testTimeout":180000}' --runInBand -t "N6"`，对照与变异体各跑一次 | N6 在候选臂漏写二进制文件时变红 | 只证明这一处漏写被钉住 |
| 语法检查 | `npm run typecheck` | `bin`、`src`、`scripts`、`skills` 下的脚本能被解析 | 只查语法，不覆盖 `tests/` |
| 全量单测 | `npm run test:unit` | 治理登记一致，无回归 | 治理测试证明登记一致，不证明 Skill 有用 |
| 入口与预算 lint | `npm run lint:skill-entrypoints`；`npm run lint:workflow-entry-budget` | 入口体量在预算内，入口提到的引用已归类 | 预算不等于行为 |
| CHANGELOG 守护 | `npx jest tests/unit/changelog-format.test.js tests/unit/changelog-continuity.test.js` | 条目格式与连续性 | 不检查内容真实性 |
| `SKILL.md` 契约 | `npx jest tests/unit/skill-source-language.test.js tests/unit/plugin-modules.test.js tests/unit/active-docs-links.test.js tests/unit/shared-reference-contracts.test.js tests/unit/host-runtime-projection-contracts.test.js tests/unit/workflow-entry-budget.test.js` | `SKILL.md` 与预算登记符合仓库契约 | 不证明文案与脚本行为一致 |
| 计划结构（只读） | `node bin/spec-first.js plans audit --json` | 本计划的 `status` 与 `artifact_readiness` 元数据有效 | 不检查内容正确性 |
| 冒烟与集成 | `npm run test:smoke`；`npm run test:integration` | CLI 安装路径与工作流级检查无回归 | 不在真实 Skill 上运行 `spec-harden` |
| 主测试链路 | `npm test` | 以上链路整体通过 | 同上 |
| 真实仓库只读核对（手工证据） | 对 `skills/` 运行 `scan` 保存基线，再对未改动的工作树运行 `verify` | 新规则在真实规模下不误拒、不崩；`unreadable_inputs` 为空；`outside_repo` 条目逐条可解释；`scan` 耗时与上一轮相当 | 单仓库、无模型；数字为 advisory |

**对本次触达文件做断言的既有契约测试**（随全量单测运行，出现失败时单独重跑定位）：

| 触达文件 | 契约测试 |
| --- | --- |
| `skills/spec-harden/scripts/harden-ir.cjs` | `tests/unit/spec-harden-verification.test.js`；`npm run typecheck` |
| `skills/spec-harden/SKILL.md` | `tests/unit/skill-source-language.test.js`、`tests/unit/plugin-modules.test.js`、`tests/unit/active-docs-links.test.js`、`tests/unit/shared-reference-contracts.test.js`、`tests/unit/host-runtime-projection-contracts.test.js`、`tests/unit/workflow-entry-budget.test.js` |
| `src/cli/contracts/workflow-entry-budget.json` | `tests/unit/workflow-entry-budget.test.js` |
| `CHANGELOG.md` | `tests/unit/changelog-format.test.js`、`tests/unit/changelog-continuity.test.js` |
| `docs/plans/2026-12-10-001-fix-spec-harden-review-findings-plan.md` | 没有单测读取真实的 `docs/plans/`；只读核对用 `node bin/spec-first.js plans audit --json` |

**合并后复跑**：各单元单独通过不代表组合通过。U1–U10 全部完成后整体复跑聚焦文件，再跑全量单测、两个 lint、CHANGELOG 守护与冒烟集成。

---

## Definition of Done

1. 聚焦单测全部通过：11 条发现对应的复现实验修后被拒或记入 `degraded`，对照通过。
2. N6 的变异确认完成并留有结果：变异副本下红，对照副本下绿。
3. 既有用例的计划内改动只有三类：三处版本字面量、S17 的旧版本样例、S8 的 a、c、d 与 S14 补 `--baseline`；N6 按 U8 改写。如有其他改动，逐条写明原因。
4. `npm run test:unit` 0 失败；`npm run typecheck`、两个 lint 与 CHANGELOG 守护测试通过。
5. `npm run test:smoke` 与 `npm run test:integration` 相对实施开始时记录的基线无新增失败。
6. 真实仓库只读 `scan` 与封存空跑：不崩，不出现本次新增的原因码，`unreadable_inputs` 为空，`outside_repo` 条目逐条可解释。
7. `SKILL.md` 的每条新增陈述都能指到证明它的用例，对照表在实施记录里。
8. CHANGELOG 已登记；工作树只含预期改动；变异副本、`--keep-outputs-dir` 目录与 chmod 用例的权限都已清理或恢复；没有留下试验性代码。
9. 没有使用任何被否定的做法，逐条对照 Alternatives Considered 与 Considered and Not Built。
10. 未经用户另行授权，不做也不声称已做：提交、推送、运行时镜像重新生成、真实模型试点、token 节省。

| Unit | 完成判据 |
| --- | --- |
| U1 | 单元分组全绿；S8、S14 所在分组不变 |
| U2 | 单元分组全绿 |
| U3 | 非 root 身份下单元分组全绿 |
| U4 | 单元分组全绿 |
| U5 | 单元分组全绿 |
| U6 | 单元分组全绿 |
| U7 | 单元分组全绿 |
| U8 | N6 在当前脚本上通过；变异确认有结果 |
| U9 | 单元分组全绿 |
| U10 | 单元分组全绿 |
| U11 | 六个契约测试、两个 lint 与 CHANGELOG 守护通过；对照表已记入实施记录 |

---

## System-Wide Impact

| 面 | 状态 | 说明 |
| --- | --- | --- |
| `harden-ir.cjs` 的行为、JSON 输出、原因码与 usage 头 | in scope | U1–U10 |
| `skills/spec-harden/SKILL.md` 与预算登记 | in scope | U11 |
| 基线与收据产物 | in scope，演进且不向后兼容 | v6.5 及更早的产物需用当前脚本重新扫描、重新量取 |
| 验收测试 | in scope | U1–U10 各自的分组；U8 |
| 其他 Skill 与 `src/cli/` 的实现 | out of scope | 只改预算登记里 `spec-harden` 的一项 |
| 9 个宿主的生成运行时镜像 | out of scope | 提交后由用户执行 `spec-first init` |
| `docs/validation/` 里 v6.4 及更早的验证证据 | out of scope | 历史证据，不改写 |
| `spec-harden` 的 evals | deferred | 需要模型运行 |
| `docs/solutions/` 的知识沉淀 | out of scope | 验证后由知识沉淀流程决定 |

---

## Evidence & Limitations

| 证据 | Source refs | Freshness | Authority | Limitations | Plan impact |
| --- | --- | --- | --- | --- | --- |
| 跨模型评审的 11 条发现 | `.spec-first/workflows/spec-work/spec-first/2026-12-10-spec-harden-v65-residual-closeout/evidence/cross-model-review-1/` 下的 `review-findings.json` 与 `review-report.md` | 2026-12-10，针对提交 `071e9638d` | advisory（评审方输出，按不可信数据处理） | 结论未经直接采纳，逐条由复现实验重新落地；目录 2027-01-08 过期 | Requirements 的来源；附录 A |
| 复现实验 E1–E9、X1–X3 与变异实验 M1 | 同目录的 `verification-experiments.md` 与四个脚本 | 2026-12-10，同一提交；脚本 SHA-256 前缀 `c751a2ec9c2b` | confirmed（第一方运行输出） | 编排方自己复现，不是独立验证；只在 v6.5 上运行，修后行为未证 | AE1–AE14；附录 B、附录 D |
| 脚本现行为 | 直接阅读 `skills/spec-harden/scripts/harden-ir.cjs` 的 `runScan`、`runVerifyTier0`、`runBench`、`runBisect`、`checkArmAIdentity`、`hashRulerPaths`、`readBaselineDoc`、`benchVerdictFromReceipt`、`runProbeSuite`、`parseLabeledCmd`、`loadCandDir`、`extractMarkdownRefs`、`assertNoSymlinkEscape` | 2026-12-10，同一提交 | confirmed（阅读） | 阅读结论，未逐条执行；计划里引用的函数名、字段名、退出码与既有用例断言已在写后对照源码核实 | U1–U10 的 Approach |
| 既有验收用例的 helper 与断言 | `tests/unit/spec-harden-verification.test.js`（SHA-256 前缀 `b1f4d652b4ac`，135 条） | 2026-12-10，同一提交 | confirmed（阅读） | 阅读结论 | A4 与 U8 |
| 聚焦与全量单测基线 | 上一轮收口的运行输出：聚焦 135 条、全量 3511 条全过 | 2026-12-10，同一提交 | confirmed（运行输出） | 本会话没有重跑 | DoD 的回归基准 |
| 冒烟与集成基线 | 未运行 | 未知 | 未知 | 无 | 实施开始时记录，收口对比 |
| 三个方向的选择 | 用户在 2026-12-10 的对话里逐个选定 | 2026-12-10 | session-settled（KTD1–KTD3） | 只覆盖绑定范围、排除策略与棘轮口径；其余需求未经确认 | Product Contract confirmation 为 `unconfirmed` |
| 契约测试的扫描范围 | 在 `tests/` 与 `scripts/` 里检索触达路径 | 2026-12-10 | confirmed（检索） | 关键词检索，可能有遗漏 | Verification Contract 的契约测试清单 |
| 本计划的文档评审 | 作者自审：写后对照当前源码与既有用例，核对函数名、字段名、退出码、场景与原因码 | 2026-12-10 | advisory（自审） | 只做了作者自审，独立评审未执行（没有派发授权）；自审没看到的遗漏未知 | 实施前可以另行安排独立评审 |

---

## Scope Boundaries

### In scope

- `skills/spec-harden/scripts/harden-ir.cjs` 的行为修复、版本与 usage 头。
- `skills/spec-harden/SKILL.md` 文案。
- `tests/unit/spec-harden-verification.test.js` 的新增分组与计划内调整。
- `src/cli/contracts/workflow-entry-budget.json` 里 `spec-harden` 的一项。
- `CHANGELOG.md`。

### Out of scope

- 真实模型评测与 token 计量。
- 运行时镜像的重新生成。
- 收据签名或防篡改。
- 上一轮收口遗留的四项：候选路径越界时 `path_traversal_blocked` 不在原因码首位（R4）；顶层构建输出目录只从探针工作区副本排除（R5）；候选目录里的 `.DS_Store`、`.pyc` 被当成候选文件（R6）；用 `-t` 过滤且没选中用例时夹具根目录留在临时目录（R7）。

### Deferred to Follow-Up Work

| 事项 | Owner | Trigger |
| --- | --- | --- |
| 清单之外的依赖绑定：探针读取、而基线清单没覆盖的文件 | 后续变更 | 试点或真实仓库核对出现「探针读了未绑定文件」的证据时；候选做法是扩大默认范围或登记为标尺 |
| `bench` 记录候选臂新跟随的范围外引用，封存时逐个核对 | 后续变更 | 出现「新跟随的范围外文件在 bench 之后被改写」的证据时 |
| 真实模型试点：A/A 波动、配对 A/B、token 计量 | 用户 | 声称任何 token 节省之前；用户已定试点放到修完之后 |
| 推送与开 PR | 用户 | 本计划实施并验证之后 |
| 上一轮遗留的 R4–R7 | 用户 | 用户逐件确认时；测试套件整体不清理临时目录，R7 只是其中条件最特殊的一处 |
| `bisect` 加 `--allow-pass-regression` 的封存用例 | 后续变更 | 有执行证据或真实需求出现时 |
| 执行 `spec-first init` 重新生成宿主运行时镜像 | 用户或发布流程 | 本次改动提交之后 |
| `spec-harden` 的 3 到 4 条流程 evals | 用户 | 有模型预算时 |
| 修订后 `SKILL.md` 的独立只读行为评测 | 用户 | 声称 Skill 的 agent 行为已验证之前 |
| 实施后的独立代码评审 | 用户 | 提交之前；2026-12-11 已执行（SHIP-WITH-NITS，两条 P2 已跟进修复）。勘误（2026-12-11）：本行与下一行是实施时漏记的 Deferred 项，补上 |
| 修完后的跨模型复审 | 用户 | 独立评审遗留项处理完之后，尚未执行 |

---

## Appendix

### A. 评审发现到本计划的对应

行号是评审标注的 v6.5 行号，对应脚本的 SHA-256 前缀 `c751a2ec9c2b`。

| 发现 | 级别 | v6.5 中的位置 | 单元 | AE |
| --- | --- | --- | --- | --- |
| #1 范围外的必读文档被删后仍能封存 | P1 | `harden-ir.cjs` 第 1131 行：基线文件集合只含范围内文件 | U2 | AE3 |
| #2 被排除的标尺仍算已参测 | P1 | 第 1437 行：工作区副本的排除过滤器 | U5 | AE8, AE9 |
| #3 收据可被另一份依赖不同的基线接受 | P1 | 第 2140 行：A 臂身份只记触达路径 | U1 | AE1, AE2 |
| #4 热上下文经范围外文件净增长时棘轮放行 | P2 | 第 1074 行：棘轮只比范围内 | U9 | AE12 |
| #5 带原样文件的删除补丁被误判为 A/A | P2 | 第 1204 行：同版对照的识别 | U7 | AE11 |
| #6 复算信任汇总计数并接受缺行的矩阵 | P2 | 第 1890 行：从收据复算结论 | U6 | AE10 |
| #7 单个标尺不可读时静默消失 | P2 | 第 2004 行：标尺哈希的读取 | U3 | AE6 |
| #8 入口引用可以读到仓库外文件 | P2 | 第 859 行：登记范围外引用时直接读取 | U4 | AE7 |
| #9 N6 钉不住候选臂漏写 | P2 | `tests/unit/spec-harden-verification.test.js` 第 2190 行 | U8 | AE13 |
| H1 重复标签共用输出目录 | P3（既有） | 第 1627 行：输出目录由标签命名 | U10 | AE14 |
| H2 `--k 3 --pass-threshold 2` 的建议有误导 | P3（既有） | `skills/spec-harden/SKILL.md` 第 51 行 | U11 | 人工核对 |

### B. 复现夹具配方

公共夹具：入口 `skills/foo/SKILL.md` 含 `GUARD: never write outside the workspace.` 与 `MARK-OUTPUT: always print the output header.`；依赖 `skills/foo/rules.yaml` 与读取它的 `skills/foo/scripts/helper.js`；桩探针读取 `HARDEN_TARGET_FILE`，按是否含某个片段退出 0 或 1；范围 `--scope skills/foo`；`--k 1`。

| 实验 | 夹具与步骤 | v6.5 上的观察 |
| --- | --- | --- |
| E1 | 加 `tests/t1.test.js`；探针读工作区 `tests/` 下的用例；候选删守卫句；`--overlay-exclude tests` | `verified_equivalent`，两臂看到的用例数都是 0；封存通过，`degraded: []` |
| E2 | 依赖分 v1（含 `sep`、`tail`）与 v2（去掉 `tail`）；原版两版都过，候选（加 `TAIL: <!>`）只在 v1 过；v1 上 bench，依赖改成 v2 后扫描第二份基线；候选加旧收据用第二份基线封存 | `passed: true`；在第二份基线上重新 bench 是 `regressed`，交付树上直接跑探针退出码 1 |
| X2 | 入口加指向 `docs/guide.md` 的反引号必读指令，建该文档；候选压缩入口并经 `.harden-deleted.json` 删它；带 `--ratchet` 封存 | 通过，只有 `dangling_directive_new` 告警 |
| E6 | 同 X2 的夹具；只删文档、不换入口、不带收据 | 通过 |
| E7 | 候选入口写 `See [big](../../docs/big.md).`；`docs/big.md` 是 `'lorem ipsum dolor sit amet\n'.repeat(900)`（24,307 B），bench 之后才写入 | 热压缩率 -14442.86%，仅范围内 +26.19%；带 `--ratchet` 封存通过 |
| E5 与 X1 | `skills/foo/evals/eval.yaml` 与 `skills/foo/evals/cases/a.yaml`，后者 `chmod 000` 后扫描 | 不在 `ruler_hashes` 里，`unreadable_inputs` 为空；可读时在哈希里 |
| E4 | 入口写 `See [secret](../../../secret.txt) for details.`，仓库外放 `secret.txt` | `external_entry_refs` 出现 `../secret.txt`（41 B）与它的哈希 |
| E3 | 两条探针 `p1::` 与 `p2::`，`--k 2`，候选去掉 `MARK-OUTPUT` | 原始结论 `regressed`；只改候选臂 `pass_count` 为 2 后封存通过；删掉失败探针行（`cmds` 两条、`matrix` 一行）后封存通过 |
| E8 | 加 `skills/foo/old.md`；候选目录原样带入口，`.harden-deleted.json` 为 `['skills/foo/old.md']` | bench `verified_equivalent`、`aa_control: false`；封存报 `bench_receipt_not_equivalent` 并带 `aa_control_receipt` |
| E9 | 两条命令都标 `same::`，带 `--keep-outputs-dir` | 两条探针的 A 臂输出目录相同；收据 4 个输出目录只有 2 个不同路径 |
| X3 | 探针按目标内容哈希注入一次失败；`--k 3 --pass-threshold 2`，候选 2/3 对基线 3/3 | `regressed`；带 `--allow-pass-regression` 才得 `passed_with_pass_regression`，封存也要带并记入 `degraded` |

### C. 前序计划未兑现的承诺

前序计划是 `docs/plans/2026-12-09-002-fix-spec-harden-sealing-trust-plan.md`。

- **R1 与 AE2**（把任一收据换到另一基线都拒绝）：v6.5 只覆盖触达路径。未触达依赖的换基线由 U1 补上（AE1）。
- **U5**（读不了的文件记入 `unreadable_inputs`；基线存在、现在缺失即阻断）：范围内做到了。单个标尺与范围外引用的缺口由 U2、U3 补上。
- **KTD10**（版本升级做法）：沿用，升到 v6.6（KTD11）。
- **KTD11**（`degraded` 列出生效的放行开关）：扩展为也列出未绑定的输入（U1、U2、U5）。

### D. 变异确认的做法

- 在仓库外的临时目录建两份副本目录，各含 `<临时目录>/skills/spec-harden/scripts/harden-ir.cjs`（脚本副本）与 `<临时目录>/tests/unit/spec-harden-verification.test.js`（原样拷贝）。
- 对照副本与仓库脚本逐字节一致。变异副本把「补丁文件写进探针工作区」的那一行改成只写非二进制内容：向目标路径按 `utf8` 写入缓冲区的那次调用，加上「内容不是缓冲区才写」的条件。
- 在仓库根对每份副本运行 Verification Contract 里的变异确认命令。
- 预期：对照副本下 N6 通过，变异副本下 N6 失败。v6.5 上两份都通过。
