---
title: spec-harden 封存与计量可信修复 - Plan
type: fix
date: 2026-12-09
status: completed
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
---

# spec-harden 封存与计量可信修复 - Plan

## Goal Capsule

**目标**：让 `spec-harden` 的封存能证明「实际测了哪一版」，让热度计量报出真实的字节削减，让每条失败路径给出可归因的结构化原因；同时补齐该 Skill 欠下的治理登记，使本分支的全量单测恢复全绿。

**推荐做法**：在现有单文件脚本 `skills/spec-harden/scripts/harden-ir.cjs` 上就地扩展，不新增模块、注册表或依赖，版本升到 `harden-ir.v6.5`。先把方案文档第五节的验收矩阵固化成 `tests/unit/spec-harden-verification.test.js`（公开 CLI、临时目录夹具、确定性桩探针；断言退出码、原因码与探针调用次数），在未改动的脚本上确认反例为红、对照为绿，再按单元逐组修绿，最后合并复跑完整矩阵。

**关键决策焦点**：
- 收据绑定实测 A 臂身份，身份判断先于探针，降级开关不可豁免。
- 同版 A/A 只在带扫描基线且 A 臂与基线一致时放行，并标注为噪声对照（推断，见 A2）。
- `bisect` 的 k=1 筛选只判通过，统计把关交给全 k 终检。
- 断链与标尺第三臂都是「回归才阻断」，其余降为告警；Markdown 断链沿用既有规则。
- 热分级撤硬错误、改台账，冷热由入口引用决定。

**验证焦点**：聚焦单测覆盖矩阵 16 行的全部反例与正对照；全量单测从 6 个既有失败回到 0；入口 lint、预算 lint 与 CHANGELOG 守护测试通过；真实仓库只读 `scan` 与封存空跑。

**最大风险与范围边界**：
- 修法此前的证据来自仓库外的脚本副本，夹具已删除。本次是首次在真实脚本上落地：方案文档与测试是权威，草稿片段只作锚点提示。
- 只交付确定性的脚本修复。不做真实模型试点，不声称 token 节省；`SKILL.md` 文案只过契约检查，未做行为评测。
- 生成运行时镜像不在范围，留给提交后的发布链路。

---

## Product Contract

**Product statement**：`verify` 通过必须意味着：候选与扫描时的原版在同一探针下比较过，范围内的全部输入都在收据覆盖内，被引用的必读文件仍然可达，报告的压缩率与真实字节削减一致。

**Confirmation status**：`unconfirmed`（规划自举）。依据是用户已同意开始实施的方案文档 `docs/plans/2026-12-09-001-spec-harden-verification-plan.md`（下称「方案文档」）。下表的需求文本由它推导，未经用户逐条审阅；标 Inferred 的部分见 `### Assumptions`。会话中没有逐项权衡后做出的技术选择，因此本计划的决策都不带 session-settled 标注。

**Product Key Decision**（governs R1–R12）：脚本只回答确定性问题——实际测了哪一版、交付文件是否仍相同、指定文件能否读取；「何时应加载、哪条指导可以退役」由审查者依据行为样本判断。来源：方案文档开篇，Stated。

### Requirements

| ID | Requirement | Source | Acceptance |
| --- | --- | --- | --- |
| R1 | 收据必须记录实际参测的 A 臂身份。候选已先应用时，`bench` 与 `bisect` 在运行任何探针前拒绝，封存独立拒绝错配。合法同版 A/A 在带扫描基线且 A 臂与基线一致时放行，并标注为噪声对照。 | Stated（方案文档 U1 补充表、矩阵第 1、2、10 行）；A/A 放行条件为 Inferred（A2） | AE1, AE2, AE10 |
| R2 | `bisect` 只退回探针失败的节，未改动的节保留；终检为全 k；没有回退而重试通过时状态为 `candidate_passed_on_retry`。 | Stated（方案文档 U1 补充表、矩阵第 9 行） | AE9 |
| R3 | 封存必须看见授权范围内的全部输入文件（不限扩展名），生成物与封存自身的产物除外；同一臂重复运行的输入必须一致。 | Stated（方案文档 U1、矩阵第 3、11 行） | AE3, AE11 |
| R4 | 入口与可达文档中的必读引用（Markdown 链接、反引号路径、纯文本路径）统一解析并登记。反引号与纯文本路径「基线存在、现在缺失」时阻断封存并报告来源与目标，其余只告警；Markdown 链接沿用既有规则，当前断开即报错。 | Stated（方案文档 U2 补充表、矩阵第 5、12 行）；「其余降为告警」原为仅设计 | AE5, AE12 |
| R5 | 候选同时改写既有标尺与其他文件时，必须在基线标尺下复测；复测失败默认拒绝封存，只有专用开关放行并留痕。改空自动发现的标尺且不带开关时，开跑即拒绝。 | Stated（方案文档 U1 补充表、矩阵第 13 行） | AE13 |
| R6 | 冷热由「是否被入口引用」决定，文件名与位置只进台账不硬拦；热口径计入相对基线新增的范围外入口引用，并保留仅范围内的压缩率；7 个绕过变体的报告值与真实字节削减相差不超过 1 个百分点。 | Stated（方案文档 U2 补充表、矩阵第 6、14 行） | AE6, AE14 |
| R7 | 仓库有路线合同时，可按声明口径计算热度（可选开关），并输出所用口径；声明为按需但被入口新引用的文件仍按热处理并告警；已登记路线的必读集合额外核对路线合同。 | Stated（方案文档 U2、矩阵第 5 行；原为仅设计）；默认不启用为 Inferred（A4） | AE5；U7 场景 |
| R8 | 所有失败路径给出结构化原因与退出码，不出现裸堆栈；探针无法启动单独归因；补丁模式下探针环境变量指向实际存在的触达文件。 | Stated（第六节 P2 表、矩阵第 15、16 行） | AE15, AE16 |
| R9 | 严格封存只接受当前版本的基线与收据；旧版产物被具名拒绝并提示重新扫描，不被改写。缺少必填摘要、带降级结论的收据不得升级为普通等价，报告与退出状态一致。 | Stated（方案文档 U4、矩阵第 8 行） | AE8 |
| R10 | `SKILL.md` 的流程顺序、硬出口、参数与探针契约同脚本行为一致，并通过仓库的入口语言与投射契约检查。 | Stated（方案文档 U3、第六节文案表）；「`<= 3 KB` 硬出口」降为提示为 Inferred（A3） | U9 契约测试 |
| R11 | `spec-harden` 在仓库治理面（路线图、能力目录、计数断言、README、预算登记）与实际一致，仓库单测在本分支恢复为全绿。 | Stated（第六节治理面）；基线失败的具体修法为 Inferred（A1） | U10 契约测试 |
| R12 | 变更按仓库格式登记 CHANGELOG。 | Stated（仓库约定） | CHANGELOG 守护测试 |

### Acceptance Examples

编号与方案文档第五节的矩阵行一一对应。每条都通过公开 CLI 执行，断言退出码、机器可读原因与探针实际调用次数。

| ID | 场景 | 应观察到的结果 |
| --- | --- | --- |
| AE1 | 合法 A/B、合法同版 A/A、先应用候选的伪 A/A | 前两者按实际身份通过；第三种与旧扫描基线不符，预检拒绝、探针 0 次；独立封存也拒绝错配 |
| AE2 | 单文件、补丁目录、`bisect` 直接通过及修复后通过 | 每种入口都生成并消费实测 A/B 身份；把任一收据换到另一基线，或改动修复文件一个字节，都拒绝 |
| AE3 | JSON 漂移、新增、删除及合法规则下沉 | 收据外变更拒绝；纳入 B 组且探针通过的规则变更可封存。无关目录和输出文件不导致重测。识别运行期间同一臂的输入变化 |
| AE4 | 登记评测目录后改动、删除或新增一个会被使用的判据 | 改动与删除保护继续生效；新增判据使旧收据失效。复用输出根时保留两个运行目录和各自指标 |
| AE5 | 反引号必读路径断开、普通 Markdown 断链、代码围栏或注释举例 | 前两者报告来源与缺失目标；示例没有运行依赖时不误拦。已登记路线的必读集合额外核对路线合同 |
| AE6 | 从入口移至高级分支，以及只删入口链接导致高级分支也丢失 | 前者：普通任务不读示例、高级任务得到正确输出；后者：同一高级任务失败。只改文件名不得据此声称实测 token 下降 |
| AE7 | 无 Skill 正常任务通过，授权拒绝场景失败或未覆盖 | 条款保留或降级为待证；已知错误版本必须被相同判据识别；仅对覆盖且通过的条款出具退役建议 |
| AE8 | 历史收据、缺少必填字段、降级收据 | 历史结果不被改写，新版严格封存拒绝无身份结果。降级结论保留限制并传到下游，报告与退出状态一致 |
| AE9 | `bisect` 在默认 k、基线首跑抖动、候选首跑抖动、`--k 1` 下运行 | 只退回探针失败的节，未改动的节保留；终检为全 k；没有回退而重试通过时状态为 `candidate_passed_on_retry`；合法流程封存通过 |
| AE10 | `bench` 与 `bisect` 的两臂内容相同 | `identical_arms`，探针 0 次 |
| AE11 | 规则文件换成 YAML 后漂移；生成物重新生成；基线与收据写在扫描范围内 | 第一项拒绝，第二项不报，第三项不自举报 |
| AE12 | 纯文字提及的必读文件被删；基线即不解析的路径；引用重指向 | 第一项拒绝，后两项通过 |
| AE13 | 候选削弱标尺、加强标尺、改空自动发现的标尺且不带开关 | 削弱时第三臂判失败，封存默认拒绝，仅专用开关放行并留痕；加强通过；第三项开跑即拒绝 |
| AE14 | 热分级 7 个绕过变体与 4 个正对照 | 绕过变体的报告值与真实字节削减相差不超过 1 个百分点，并输出分级台账；正对照全部通过 |
| AE15 | 删除清单指向依赖目录；仓库内有不可读目录 | 结构化拒绝，退出码 2，无裸堆栈 |
| AE16 | 补丁模式下的 `HARDEN_TARGET_FILE`；探针无法启动 | 变量指向实际触达的入口并列出全部触达文件；启动失败单独归因 `probe_not_runnable` |

AE7 的确定性部分由 U6 的配对探针场景承担；「仅对覆盖且通过的条款出具退役建议」是 `SKILL.md` 文案，其行为评测推迟（见 Scope Boundaries）。

---

## Planning Contract

### Key Technical Decisions

| KTD | Decision | Governs | Rationale 与被否定的替代 | Units |
| --- | --- | --- | --- | --- |
| KTD1 | 收据绑定实测 A 臂身份；身份判断先于探针，降级开关不可豁免；封存独立复核 | R1, R9 | v6.4 伪 A/A 的根因是收据不记录对照臂。只改文案要求操作者自律，自动消费者仍会接受同一份错误收据 | U2 |
| KTD2 | 两臂相同：带基线且 A 等于基线时放行并标 `aa_control`；否则 `identical_arms`；`bisect` 一律拒绝 | R1 | 调和矩阵第 1 行与第 10 行（A2）。无条件拒绝会让合法的噪声对照无法运行 | U2 |
| KTD3 | `bisect` 的 k=1 筛选只判通过，统计把关交给全 k 终检；未回退而重试通过记 `candidate_passed_on_retry` | R2 | 已否定：筛选比较 k=1 候选与 k=1 基线首跑（基线抖动时同样整份退回） | U3 |
| KTD4 | 冷热由入口引用决定；撤硬错误改 `tier_changes` 台账；纯文本路径计入热引用；只跟随相对基线新增的范围外入口引用 | R6 | 已否定：按位置与名字补启发式（7 个变体全部绕过、2 种合法改写被误拦）；跟随全部范围外引用（本仓库多计 1.14 MB） | U4 |
| KTD5 | 声明路线是可选开关；基线记录合同路径与哈希；封存复用同一合同 | R7 | 默认切换会改变 16 个 Skill 的既有热度数字（A4） | U7 |
| KTD6 | 输入清单 = 范围内全部普通文件减生成物；基线与收据自排除；清单规则版本写入基线 | R3 | 已否定：只把 `.json` 加入覆盖（YAML 漂移仍封存）。不引入新格式 | U5 |
| KTD7 | 引用三形式统一解析并登记；反引号与纯文本路径只有「基线存在、现在缺失」阻断，Markdown 链接沿用既有规则 | R4 | 真实仓库既有不解析路径不少于 50 条（占位示例、条件路径），按存在即错会大面积误拦。已否定：只扩反引号 | U4, U5 |
| KTD8 | 门禁、哈希、第三臂共用一个标尺集合；基线记录自动发现标尺的哈希，收据的 A 臂身份同时记录实际使用的标尺哈希，预检与封存都要求它等于基线；第三臂在基线标尺下复测；失败默认拒绝，仅 `--allow-baseline-ruler-failure` 放行并留痕 | R5 | 候选只在自己改过的标尺下通过时，收据证明不了行为保留。脚本分不清合法改写与滥用，所以放行必须是显式留痕的操作 | U2, U6 |
| KTD9 | 全部命令统一结构化拒绝；`probe_not_runnable` 只收启动错误与退出码 126、127；补丁模式探针目标指向实际存在的触达文件 | R8 | 启动失败被归因为 `baseline_invalid` 会把人引向错误的原因。归因范围收窄，避免把探针自身的失败当成无法启动 | U8 |
| KTD10 | 版本升到 `harden-ir.v6.5`；旧产物在严格封存时具名拒绝，不迁移、不改写 | R9 | `arm_a`、第三臂结论与清单语义改变了基线和收据的含义；旧基线的清单不含 YAML 等文件 | U2 |
| KTD11 | `verify` 输出 `degraded` 数组，列出生效的放行开关 | R9 | 报告与退出状态要一致，下游 closeout 原样引用 | U8 |
| KTD12 | 测试先行：单一 Jest 文件、临时目录夹具、确定性桩探针；纯函数用例直接加载脚本，退出码与探针次数走 CLI | R1–R9 | 方案文档要求全部反例为红之后才改代码；桩探针让矩阵可重放且无需模型调用 | U1 |
| KTD13 | 治理登记作为最后一个可分离单元并入；运行时镜像留给发布链路 | R11 | 6 个既有失败全部是该 Skill 的登记债，不修绿就无法用全量单测证明无回归（A1、A6） | U10 |

### Assumptions

以下都是我在用户「开始」授权下替用户做的判断，未经用户确认。

| ID | Assumption | Source | 判断错误时的影响 | Invalidation |
| --- | --- | --- | --- | --- |
| A1 | 治理登记并入本次交付，作为最后一个可分离单元 | HEAD `dd4d0828c` 上全量单测 6 个失败，全部源于该 Skill 引入时未登记；方案文档第六节列出其中大部分 | U10 可整体丢弃，不影响 U1–U9 | 用户要求把治理登记拆成独立变更 |
| A2 | 同版 A/A 带基线且 A 臂等于基线时放行并标注；否则拒绝 | 矩阵第 1 行要求合法同版 A/A 按实际身份通过，第 10 行要求两臂相同即拒绝，只有这个条件下两行才不矛盾 | 删掉放行分支与 `aa_control` 字段，相关用例改为断言 `identical_arms` | 用户要求 A/A 一律拒绝，或改用显式开关放行 |
| A3 | `<= 3 KB` 硬出口降为 `mode:plan` 的提示，脚本不加强制 | 方案文档第六节给出二选一；仓库原则是硬门禁只留五类，小文件不属于其中任何一类 | 新增一个脚本内拒绝与一条用例 | 用户选择由脚本拒绝 |
| A4 | 声明路线只做可选开关，默认热度数字不变 | 方案文档标为仅设计；16 个有路线合同的 Skill 在声明口径下全仓热度约从 64.5% 变为 42.1%，不宜默认切换 | 所有既有基线的热度数字改变 | 用户要求默认按声明口径 |
| A5 | 真实模型试点与 `SKILL.md` 行为评测不在本次范围 | 需要模型调用与预算；用户授权的是开始实施确定性修复 | 交付只能声称脚本行为与契约检查通过，不能声称 token 节省或 agent 行为已验证 | 用户要求本次一并做试点 |
| A6 | 生成运行时镜像不由本次重新生成 | `spec-first init` 会改写本仓库全部宿主的运行时镜像，并可能更新全局开发者档案里的宿主选择，属于宿主运行时变更 | 提交前 `spec-first doctor` 会报镜像漂移；发布前需用户重新生成 | 用户明确要求本次运行 `spec-first init` |
| A7 | 标尺身份绑定并入 U2 与 U6：基线记录自动发现标尺的哈希，A 臂身份记录实际使用的标尺哈希 | 方案文档的第三臂把 A 臂工作区的标尺当作基线标尺，但基线不记录标尺；评测目录下的标尺不在输入清单里，被先应用时识别不了，R1 与 R5 对标尺不成立。评审于 2026-12-09 提出 | 不做时，标尺先应用的候选仍可通过封存；做了以后 `scan` 多一次标尺遍历，基线多一个字段 | 用户要求撤掉：删除基线的 `ruler_hashes`、`arm_a` 的标尺哈希与 U6 的 S9 至 S11 |

### Interface Contracts

演进姿态：共享核心是脚本自身的 usage 头与 JSON 输出，没有其他实现方。能在既有字段上追加就追加；严格封存对旧产物不向后兼容，以具名拒绝表达，不做迁移。

| Interface | Mode | Consumers | Canonical artifact | Contract summary | Compatibility | Verification |
| --- | --- | --- | --- | --- | --- | --- |
| `harden-ir.cjs` 的命令行参数 | evolution | 按 `SKILL.md` 操作的 agent、人、测试 | `skills/spec-harden/scripts/harden-ir.cjs` 的 usage 头 | `--baseline` 对 `bench`、`bisect` 生效（探针前预检）；新增 `--allow-baseline-ruler-failure`（`verify`）与 `--routes`（`scan`）；`--overlay-exclude` 写入文档 | 只增不删 | 聚焦单测；`npm run lint:skill-entrypoints` |
| 基线与收据 schema `harden-ir.v6.5` | evolution（严格封存不兼容） | `bench`、`bisect`、`verify` 与后续读者 | 脚本的 JSON 输出 | 新增 `arm_a`（A 臂文件与标尺的哈希）、`ruler_hashes`（基线）、`aa_control`、`baseline_ruler_check`、`ruler_roots`、`manifest_rule`、`dangling_directives`、`external_entry_refs`、`unreadable_inputs`、`routes_source`、`tier_basis`；`code_files` 语义改为全部普通文件减生成物 | 旧基线与旧收据在封存时被具名拒绝；无迁移；回退即恢复旧脚本，产物原样保留 | 聚焦单测 |
| 原因码与退出码 | evolution | 人、closeout 报告 | 输出的 `errors` 数组与 `status: rejected` | 退出码 0 为通过，1 为校验失败，2 为结构化拒绝。新增 `identical_arms`、`baseline_identity_mismatch`、`arm_a_identity_missing`、`baseline_schema_unsupported`、`receipt_schema_unsupported`、`dangling_must_read`、`baseline_ruler_failed`、`baseline_ruler_check_missing`、`receipt_ruler_set_changed`、`inputs_changed_during_run`、`unreadable_inputs`、`probe_not_runnable`、`protected_path_in_patch`、`workspace_or_probe_error`、`invalid_routes_contract`、`routes_contract_changed`；新增告警 `aa_control_receipt` 与 `baseline_ruler_identity_unproven`；`bisect` 状态新增 `candidate_passed_on_retry` | 不兼容：`tier_manipulation_detected` 不再作为错误出现 | 聚焦单测 |
| 探针环境变量 | evolution | 探针命令 | 脚本注入的环境与 `SKILL.md` 的探针契约 | `HARDEN_TARGET_FILE` 在补丁模式下指向实际存在的触达入口；新增 `HARDEN_TARGET_FILES`；`HARDEN_WORKSPACE`、`HARDEN_OUTPUT_DIR`、`HARDEN_METRICS_FILE` 不变 | 只增不改 | 聚焦单测 |
| `verify` 输出 | evolution | closeout 报告、人 | `verify` 的 JSON | 新增 `tier_changes`、`degraded`、`hot_compression_in_scope_only_pct`、`tier_basis` | 除撤掉的 `tier_manipulation_detected` 外只增 | 聚焦单测 |
| 路线合同消费 | 新增只读消费者 | `scan --routes` | `src/cli/contracts/workflow-entry-budget.json` 的 `routes` | 只读，不写；基线记录合同路径与哈希 | 合同本身不变 | 夹具合同；对真实合同做只读核对 |
| 治理登记面 | registration | 路线图、能力目录生成器、README、预算 lint | `skills/using-spec-first/references/public-route-map.md`、`docs/catalog/runtime-capabilities.md`（生成物）、三份 README、`src/cli/contracts/workflow-entry-budget.json` | 登记 `spec-harden`；预算登记收紧到实际 | 只增 | 见 Verification Contract 的契约测试清单 |

### Architecture Posture

`extend`：扩展现有单文件脚本与既有收据字段。不新增共享 helper、注册表或依赖（方案文档：无需为每个外部 Skill 建新注册表）。路线合同是既有合同的新只读消费者，不改合同。生成运行时镜像不是候选归属面。

### De-risking and Smart Fallbacks

- **第三臂在合法改写下判失败**（标尺断言旧文案）：专用开关放行并留痕。方案文档已声明这是响亮约定，没有运行时强制。
- **纯文本路径解析产生告警噪声**：只对回归阻断，既有项汇总为一条告警。真实仓库只读核对后若噪声过大，把纯文本解析收窄到 `references/` 与 `assets/` 前缀。
- **撤掉硬错误后恶意搬迁不再被拦**：压缩率回到真实值，台账逐条告警，`SKILL.md` 写明审查时必读台账。
- **哈希全部文件拖慢 `scan`**：排除生成物与依赖目录；实施时对比修改前后的耗时。
- **治理单元触及共享测试与生成目录**：单独成单元，可整体丢弃。

### Alternatives Considered

| 方案 | 结论 | 原因 |
| --- | --- | --- |
| 只改 Skill 文案，要求操作者先留原版并手工核验 | 不采用，可作过渡 | 自动消费者仍会接受同一份错误收据 |
| 固化整仓提交或工作树，或建通用依赖追踪 | 不采用 | 单个提交识别不了未提交输入；出现跨包、动态依赖漏检且必须证明整仓等价时再评估 |
| 继续在仓库外副本上打补丁 | 不采用 | 副本与夹具已删除，部分片段不是最终版；以测试为尺在真实脚本上落地 |
| 5 条被夹具否定的捷径 | 不采用 | 见 KTD3、KTD4、KTD6、KTD7 |

### Risks

| 风险 | 影响 | 可能性 | 缓解 | 触发后的应对 |
| --- | --- | --- | --- | --- |
| 纯文本路径解析在真实仓库产生大量不解析项 | 告警噪声 | 高 | 回归才阻断；既有项汇总为一条告警 | 收窄纯文本解析的前缀 |
| 第三臂在合法改写下判失败 | 合法候选被封存拒绝 | 中 | 专用开关放行并留痕 | 使用开关，收据留下 `accepted_baseline_ruler_failure` |
| 撤掉 `tier_manipulation_detected` 后搬迁不再被硬拦 | 审查者忽略台账 | 中 | 报告值回到真实值，逐条告警 | 审查时必读 `tier_changes` |
| 哈希全部文件拖慢 `scan` | 大仓库体验变差 | 低 | 排除生成物与依赖目录 | 对比耗时；必要时只对清单变化增量哈希 |
| 基线记录的标尺与 `bench` 自动发现的集合不一致 | 合法流程被误拒为 `baseline_identity_mismatch` | 中 | 基线的发现范围取超集；U2 与 U6 的合法流程场景断言无告警 | 收窄发现规则，或对该项只告警 |
| 聚焦单测拖慢全量单测 | 反馈变慢；全量单测命令有 15 分钟上限，基线已用约 6.1 分钟 | 中 | 纯函数用例直接加载脚本；k 取 1 或 2；聚焦文件以 2 分钟为目标 | 拆出慢组并标注，或把纯函数用例与 CLI 用例分成两个文件 |
| 设计、计划、实施与评审出自同一代理 | 相关性盲区 | 高 | 按 `spec-work` 收尾要求做独立代码评审；向用户明示 | 发现问题按评审回路处理 |

**高风险镜头**：无触发项。本次不涉及鉴权、资金、数据迁移、外部接口、隐私；运行时镜像不在范围。

**Open Questions**：无阻塞项。A2 是用户最可能改向的一条，改向只影响 U2 的一个分支。

---

## High-Level Technical Design

三个产物、一条链路：`scan` 生成基线，`bench` 或 `bisect` 生成收据，`verify` 同时消费两者并重新扫描当前工作树。以下为方向性草图，不是实现代码。

**图 1：`bench` 的信任门顺序**（`bisect` 的预检与两臂判断相同，之后进入逐节筛选）。

```mermaid
flowchart TD
    S["scan 生成基线：范围内全部输入、引用登记、热分级"] --> B{"bench 带 --baseline？"}
    B -- "是" --> C{"A 臂的文件与标尺都等于基线？"}
    C -- "否" --> X1["结构化拒绝 baseline_identity_mismatch，探针 0 次"]
    C -- "是" --> D{"两臂内容相同？"}
    B -- "否" --> D
    D -- "是" --> E{"带基线且 A 等于基线？"}
    E -- "是" --> F["放行为 A/A 对照，收据标 aa_control"]
    E -- "否" --> X2["结构化拒绝 identical_arms，探针 0 次"]
    D -- "否" --> G
    F --> G["运行探针：A 臂 k 次、B 臂 k 次，逐次核对输入摘要"]
    G --> H{"候选改写既有标尺，且有非标尺改动？"}
    H -- "是" --> I["第三臂：候选的非标尺改动加基线标尺，再跑 k 次"]
    H -- "否" --> J["写收据：arm_a、文件哈希、标尺哈希、第三臂结论"]
    I --> J
```

**图 2：`verify` 的门顺序**。任一门失败即以具名原因结束，后续门不再产生通过结论。

```mermaid
flowchart TD
    V["verify 读入基线与收据"] --> V1{"基线是当前版本？"}
    V1 -- "否" --> X1["拒绝 baseline_schema_unsupported"]
    V1 -- "是" --> V1b{"收据是当前版本？"}
    V1b -- "否" --> X1b["拒绝 receipt_schema_unsupported"]
    V1b -- "是" --> V2["重新扫描当前工作树"]
    V2 --> V3{"收据记录了 arm_a？"}
    V3 -- "否" --> X2["arm_a_identity_missing"]
    V3 -- "是" --> V4{"arm_a 的文件与标尺都等于基线？"}
    V4 -- "否" --> X3["baseline_identity_mismatch"]
    V4 -- "是" --> V5["核对收据：交付文件、标尺集合与哈希、清单内的全部变更"]
    V5 --> V6{"有基线存在、现在缺失的必读引用？"}
    V6 -- "是" --> X4["dangling_must_read"]
    V6 -- "否" --> V7{"第三臂确认失败，且未显式放行？"}
    V7 -- "是" --> X5["baseline_ruler_failed"]
    V7 -- "否" --> V8["计算压缩率并输出 tier_changes 与 degraded"]
```

**图 3：热度口径的选择**。

```mermaid
flowchart TD
    A["scan"] --> A1{"给了 --routes？"}
    A1 -- "是" --> A2["读取路线合同，校验形状，记录路径与哈希"]
    A1 -- "否" --> A4["按入口引用分级，tier_basis 为 link_graph"]
    A2 --> A3{"文件在某个 Skill 的路线里？"}
    A3 -- "是" --> A5["按声明的 must_read 与 on_demand 分级，tier_basis 为 declared_routes"]
    A3 -- "否" --> A4
    A4 --> A6["登记范围外的入口引用"]
    A5 --> A6
    A6 --> B["verify：热口径 = 当前热文件 + 相对基线新增的范围外引用"]
    B --> B1["输出热压缩率、仅范围内压缩率、tier_changes 台账"]
```

**入口模式与开关的组合行为**：

| 入口 | `--baseline` | 两臂关系 | 候选改标尺 | 结果 |
| --- | --- | --- | --- | --- |
| `bench` | 带 | A 不等于基线 | 任意 | `baseline_identity_mismatch`，探针 0 次 |
| `bench` | 带 | A 等于基线且等于 B | 任意 | 放行为 A/A 对照，收据标 `aa_control` |
| `bench` | 不带 | A 等于 B | 任意 | `identical_arms`，探针 0 次 |
| `bench` 补丁模式 | 任意 | A 不等于 B | 是，带 `--allow-eval-edits` | 比较后加跑第三臂 |
| `bench` 补丁模式 | 任意 | A 不等于 B | 是，不带开关 | `ruler_tampering_blocked`，探针 0 次 |
| `bench` 单文件模式 | 任意 | A 不等于 B | 不适用 | 正常比较 |
| `bisect` | 任意 | `--orig` 等于 `--cand` | 不适用 | `identical_arms`，探针 0 次 |
| `bisect` | 带 | `--orig` 不等于基线 | 不适用 | `baseline_identity_mismatch`，探针 0 次 |
| `bisect` | 任意 | 不同 | 不适用 | k=1 逐节筛选，全 k 终检 |

---

## Implementation Units

| U-ID | 单元 | 依赖 | 需求 | 可分离 |
| --- | --- | --- | --- | --- |
| U1 | 固化验收矩阵 | 无 | R1–R9 | 否，是其余单元的尺子 |
| U2 | 实测 A 的身份绑定与版本升级 | U1 | R1, R5, R9 | 否 |
| U3 | `bisect` 筛选只判通过 | U2 | R2 | 否 |
| U4 | 热分级台账、引用优先与口径跟随 | U1 | R6 | 否 |
| U5 | 输入清单与必读引用 | U2, U4 | R3, R4 | 否 |
| U6 | 标尺第三臂 | U2 | R5 | 否 |
| U7 | 声明路线口径 | U4 | R7 | 是，可选开关 |
| U8 | 结构化拒绝与探针归因 | U2 | R8, R9 | 否 |
| U9 | `SKILL.md`、usage 头与 CHANGELOG | U2–U8 | R10, R12 | 否 |
| U10 | 治理登记 | 无，最后执行 | R11, R12 | 是 |

### U1. 固化验收矩阵

**Goal:** 把方案文档第五节的验收矩阵变成可重放的用例，并在未改动的脚本上记录红绿分布，作为后续每个单元的验收尺子。

**Requirements:** R1–R9（KTD12）。

**Dependencies:** 无，首个单元。

**Files:** 新增 `tests/unit/spec-harden-verification.test.js`。上一会话的草稿片段（含夹具生成代码）在仓库外的临时目录，不持久也不是最终版；夹具按本计划各单元的场景描述重建，不依赖这些片段。与本文冲突时以本文为准。

**Approach:**
- 夹具仓库：一个目标 Skill（入口含三个大于 1 KB 的节、`references/`、`assets/` 下的规则 JSON、`scripts/`），一个范围内的 YAML 规则文件，一组判据（`tests/` 下的检查脚本与 `evals/` 下的规则目录）。
- 桩探针：独立 `.cjs`，从环境变量读条件（必须出现的片段、必须读取的文件、按目标内容哈希注入的一次性失败），把每次调用追加到工作区外的日志文件，并写出指标文件。抖动按内容注入，不按调用序号，也不依赖时间或随机数。
- `describe` 分组与 U2–U8 一一对应。用例标签：【反例】预期在 v6.4 上为红；【对照】改动前后都为绿；【护栏】在 v6.4 上为绿，缺少指定防护时会变红；【待观测】v6.4 行为未知，在本单元记录。
- 少量纯函数用例直接加载脚本（分级、引用解析、清单规则），用于快速覆盖解析类分支。退出码、原因码与探针次数一律走 CLI。
- 另外记录 `npm run test:smoke` 与 `npm run test:integration` 的基线结果，供后续归因。
- 控制耗时：`scripts/run-test-suite.cjs` 给每条测试命令 15 分钟上限，全量单测基线约 6.1 分钟。聚焦文件以 2 分钟以内为目标，能用 k=1 或 k=2 的场景不用 k=3，并记录文件耗时。

**Test scenarios:** U2–U8 列出的全部场景在本单元落盘。本单元自身的验收：
- 夹具健全性【对照】：用 v6.4 跑一遍合法单文件 A/B 全流程，`bench` 与 `verify` 都通过，证明夹具与桩探针可用。
- 红绿分布：每个【反例】用例因行为断言而红，不是夹具错误；每个【对照】与【护栏】用例为绿；【待观测】用例的实际结果已记录。
- 可重放：同一命令连跑两次，红绿分布一致；结束后临时目录下没有本套件的残留工作区与输出目录。

**Execution note:** 测试先行。先写完全部用例并在未改脚本上跑出红绿分布，才进入 U2。本单元之后聚焦文件保持大部分为红是预期状态，不得为了让它变绿而放宽断言。

**Verification:** `npx jest tests/unit/spec-harden-verification.test.js --runInBand` 在未改脚本上运行，红绿分布已记录；冒烟与集成基线已记录。

### U2. 实测 A 的身份绑定与版本升级

**Goal:** 每条入口产生的收据都能证明对照臂实际读到了哪一版；候选已先应用时零探针拒绝；封存独立复核。

**Requirements:** R1, R9（KTD1, KTD2, KTD10）；另承接 R5 的标尺身份（KTD8、A7）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runBench`、`runBisect`、`runVerifyTier0`、`runScan` 的标尺哈希、`parseArgs` 把 `--baseline` 传给 `bench` 与 `bisect`、usage 头、`SCHEMA_VERSION`）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 收据新增 `arm_a`（触达路径与 A 臂实际内容的哈希，以及 A 臂实际使用的标尺哈希）。单文件模式取覆盖 `--orig` 后的目标内容；补丁模式取工作区中各触达路径的内容；`bisect` 取 `--orig`。
- 预检（带 `--baseline` 时，先于任何探针）：基线清单内的每个文件，触达与否都算，必须等于 A 臂实际内容；基线记录的每个标尺必须等于 A 臂工作区的标尺。不等则结构化拒绝 `baseline_identity_mismatch`，列出漂移路径。
- 标尺身份同样绑定（A7）：`scan` 在基线写入自动发现标尺的哈希 `ruler_hashes`，发现范围取扫描范围内的超集——范围含 `skills` 时覆盖其下每个 Skill 根，另含仓库顶部的评测与测试目录。`bench` 与 `bisect` 把 A 臂实际使用的标尺哈希写进收据的 `arm_a.ruler_hashes`，基线记录的标尺都在其中。
- 两臂相同的处理按图 1 的组合表。
- 封存独立复核：缺 `arm_a` 报 `arm_a_identity_missing`；与基线不符报 `baseline_identity_mismatch`；收据两臂相同给 `aa_control_receipt` 告警。预检只省探针费用，封存不依赖预检发生过。
- 版本升到 `harden-ir.v6.5`。封存遇到非当前版本的基线拒绝 `baseline_schema_unsupported`，非当前版本的收据拒绝 `receipt_schema_unsupported`，都是退出码 2，并提示从保留的原版重新扫描；历史文件内容不变。当前版本但缺 `arm_a` 的收据报 `arm_a_identity_missing`，退出码 1。
- 降级开关不参与身份判断。

**Test scenarios:**
- S1【对照】合法单文件 A/B，带基线：`bench` 退出 0 且 `verified_equivalent`，收据 `arm_a` 等于基线中目标文件的哈希；应用候选后 `verify` 退出 0。
- S2【反例】伪 A/A，单文件、不带 `--orig`、不带基线、工作树已应用候选：`identical_arms`，退出 2，探针日志为空。v6.4 通过。
- S3【反例】同 S2 但带基线：`baseline_identity_mismatch`，退出 2，探针 0 次，输出含漂移路径。
- S4【反例】伪 A/A，补丁模式、带基线、工作树已应用入口文件：预检拒绝，探针 0 次。
- S5【反例】伪 A/A，补丁模式、不带基线：工作树已应用候选的第一版，候选目录带同一入口的第二版。两臂不同，`bench` 可以运行；封存以 `baseline_identity_mismatch` 拒绝（退出 1）。v6.4 封存通过。
- S6【反例】候选已应用且弄坏探针，带基线：`baseline_identity_mismatch`，不是 `baseline_invalid`，探针 0 次。
- S7【反例】合法同版 A/A（`--orig` 与其逐字节副本），带基线：放行，收据 `aa_control: true`，两臂各跑 k 次；封存通过并带 `aa_control_receipt` 告警。v6.4 通过但没有标注。
- S8【反例】两臂相同、不带基线：`identical_arms`，探针 0 次。
- S9【反例】补丁模式全部触达文件与工作树相同、不带基线：`identical_arms`，探针 0 次。
- S10【反例】`bisect` 的 `--orig` 与 `--cand` 相同：`identical_arms`，探针 0 次。
- S11【反例】`bisect` 的 `--orig` 是已应用的候选，带基线：`baseline_identity_mismatch`，探针 0 次。
- S12【反例】四种入口各生成 `arm_a`：单文件 `bench`、补丁 `bench`、`bisect` 直接通过、`bisect` 修复后通过。把收据换到另一份基线（不同原版），封存 `baseline_identity_mismatch`。
- S13【对照】改修复文件一个字节：封存拒绝（v6.4 既有）。S12 的修复稿上执行。
- S14【反例】工作树里非触达的基线文件漂移，带基线：`bench` 预检 `baseline_identity_mismatch`；不带基线则探针照跑、封存拒绝。
- S15【反例】删掉收据里的 `arm_a`：`arm_a_identity_missing`，退出 1。
- S16【反例】S3 叠加全部降级开关：仍然拒绝。
- S17【反例】旧产物：基线版本写成 v6.4，封存 `baseline_schema_unsupported`（退出 2）；v6.4 形状的收据，`receipt_schema_unsupported`（退出 2）。两者都提示重新扫描，不出现裸堆栈，历史文件内容不变。
- S18【反例】`bisect` 整份退回、修复稿等于原版：封存通过并带 `aa_control_receipt` 告警。v6.4 通过但没有这条告警。
- S19【反例】候选改写评测目录下的判据并删守卫句（带 `--allow-eval-edits`），该判据在扫描后已先应用在工作树，带基线：预检 `baseline_identity_mismatch`，探针 0 次。v6.4 通过。
- S20【反例】同 S19 不带基线：探针照跑，封存 `baseline_identity_mismatch`（退出 1）。v6.4 通过。

**Verification:** 聚焦单测的身份与版本分组全绿，其余分组状态不变；本仓库基线记录的标尺数量已记录。

### U3. `bisect` 筛选只判通过

**Goal:** 默认 k 下只退回探针失败的节，未改动的节保留；状态如实反映发生了什么。

**Requirements:** R2（KTD3）。

**Dependencies:** U2。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runBisect` 的筛选与状态行）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- k=1 筛选只看这一次运行是否通过，不再与基线的全 k 结果比较。
- 终检保持全 k，沿用通过阈值与帕累托评估。
- 终检通过且修复稿等于候选时，状态写 `candidate_passed_on_retry`；否则维持 `bisected_and_repaired` 与 `residual_failure` 的既有语义。

**Test scenarios:**
- S1【反例】默认 k=3，候选中一节确定性弄坏探针：只退回该节，另外两节保持候选内容，状态 `bisected_and_repaired`，修复稿封存通过。v6.4 全部退回并报 -2.83%。
- S2【反例】基线首跑抖动（桩在首次见到原版内容时失败一次），k=3、阈值 2：S1 的结论不变。v6.4 整份退回。
- S3【反例】候选首跑抖动（桩在首次见到候选内容时失败一次）：只有被抖动命中的节与真正失败的节可能退回，压缩率为正。v6.4 整份退回。
- S4【对照】`--k 1`：只退回失败的那一节。
- S5【反例】无回退而重试通过（桩在首次见到完整候选内容时失败一次）：状态 `candidate_passed_on_retry`，输出等于候选内容。v6.4 报 `bisected_and_repaired` 且内容被整份退回。
- S6【反例】每一节都弄坏探针：整份退回，压缩率不大于 0，封存带 `aa_control_receipt` 告警。v6.4 没有这条告警。
- S7【对照】合法的默认 k `bisect` 全流程封存通过，0 错误。

**Verification:** 聚焦单测的 `bisect` 分组全绿。

### U4. 热分级台账、引用优先与口径跟随

**Goal:** 热度报告真实字节削减；合法的去重与懒引用不再被拦；文件名与位置只进台账。

**Requirements:** R6（KTD4, KTD7）。

**Dependencies:** U1。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`classifyRuntimeTier`、`extractMarkdownRefs`、`runScan` 的引用登记、`runVerifyTier0` 的分级检查与热口径）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 删除按文件名降档的分支。`tier1_entry` 与 `tier3_conditional_branch` 的判定不变。
- 统一引用解析在此落地，U5 复用其结果。三种形式：Markdown 链接（既有）；反引号内以 `references/`、`assets/`、`docs/`、`evals/`、`scripts/` 开头并带扩展名的路径；纯文本中至少含一个目录段、以 `.md`、`.mdc` 或 `.txt` 结尾的路径。解析候选顺序沿用既有：文档所在目录、仓库根、所属 Skill 根。代码围栏与 HTML 注释里的内容不解析。
- 解析成功的引用计入热引用。`scan` 新增 `external_entry_refs`（入口引用到的范围外文件及其字节）。
- `verify` 撤掉 `tier_manipulation_detected` 硬错误，输出 `tier_changes` 台账：路径、原分级、新分级、搬移位置、匹配方式、是否仍被入口引用、字节前后。每个基线热文件不再热或消失记一项，前若干项各给一条 `hot_tier_change` 告警。
- 热口径：当前热文件加上相对基线新增的范围外入口引用。同时输出 `hot_compression_in_scope_only_pct`。

**Test scenarios:**

绕过变体与正对照。期望值由用例按夹具的真实字节算出，下表的参考值来自方案文档的草稿实测，仅作对照。

| 编号 | 夹具（基线变成候选） | 期望 | v6.4 |
| --- | --- | --- | --- |
| V1【反例】 | 被入口链接的示例改名并加一个换行，链接跟着改 | 与真实值相差不超过 1 个百分点（参考 -0.17%） | 97.65% |
| V2【反例】 | 入口链接改成纯文字提及，示例实际砍 11% | 同上（参考 11.03%） | 98% |
| V3【反例】 | 示例搬进 `docs/` 并加换行，入口链接过去 | 同上（参考 0%） | 97.83% |
| V4【反例】 | 示例搬进 `notes/` 并加换行，入口纯文字提及 | 同上（参考 0.26%） | 98.09% |
| V5【反例】 | 原地改成 `.txt`，入口反引号提及；再做一次纯文字提及 | 同上（参考 -0.17% 与 0.17%），共两个变体 | 97.65% 与 98% |
| V6【反例】 | 示例搬进 `docs/` 并加换行，实际砍 20% | 同上（参考 19.55%） | 97.83% |
| C1【对照】 | 真砍 90% | 封存通过（参考 87.92%） | 87.92% |
| C2【反例】 | 合法去重：两份相同示例合并为 `docs/` 下的一份 | 封存通过 | 拒绝 |
| C3【反例】 | 合法懒引用，范围内：示例移出入口，由范围内的高级文档引用 | 配对探针通过则封存（参考 89.66%） | 拒绝 |
| C4【反例】 | 合法懒引用，范围外：由 `docs/` 下的高级文档引用 | 封存通过（参考 89.14%） | 97.31% |

- 台账【反例】：每个变体的封存输出含 `tier_changes` 且字段齐全，至少一条 `hot_tier_change` 告警，不再出现 `tier_manipulation_detected`。
- 搬迁可辨【反例】：V1 的台账项记录搬移位置，审查者能看出只改了文件名。
- 只跟随新增引用【护栏】：基线里入口已链接一个范围外的大体积按需文档，候选把示例移出入口。报告值等于仅范围内的压缩率，该文档不计入。
- 分级纯函数【反例】：名字含 template、rubric、catalog、example 但被入口链接的文件归 `tier2_hot_ref`；同名但不被引用的归 `tier4_cold_or_template`；`personas`、`agents`、`overlays` 目录仍归 `tier3_conditional_branch`。
- 配对探针（AE6）【对照】：C3 的普通任务探针断言入口不含示例，高级任务探针沿高级文档读到示例并产出正确结果。删掉高级文档里的链接后，同一高级探针失败，`bench` 判 `regressed`。

**Verification:** 聚焦单测的热分级分组全绿；`scan` 耗时与修改前对比已记录。

### U5. 输入清单与必读引用

**Goal:** 封存看见范围内的全部输入；反引号与纯文本路径指向的必读文件「基线存在、现在缺失」时阻断，其余只告警；Markdown 断链沿用既有规则。

**Requirements:** R3, R4（KTD6, KTD7）。

**Dependencies:** U2, U4。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`walkFiles`、`runScan` 的 `code_files` 与引用登记、`runVerifyTier0`、`runProbe` 的输入摘要）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- `code_files` 的语义改为范围内的全部普通文件减生成物。生成物为 `.pyc`、`__pycache__/`、`.DS_Store`；既有目录排除规则不变。按缓冲区读取并求哈希，二进制文件不再被当成文本。
- 基线写入 `manifest_rule`。读不了的文件记入 `unreadable_inputs`，不再静默跳过。
- 封存把 `--baseline` 与 `--bench-receipt` 自身的路径排除在「收据外变更」之外。对 `.json` 的既有豁免取消。候选改动的标尺文件由收据的标尺哈希覆盖，不算收据外变更。
- 同一臂每次探针运行前对工作区输入求摘要，结果写入运行记录。同一臂的摘要不一致时，`bench` 判 `inputs_changed_during_run`，不出具 `verified_equivalent`。`--k 1` 时同一臂只有一次运行，这项检查为空，封存只能依靠清单。
- `scan` 新增 `dangling_directives`（来源、目标、形式、尝试过的解析候选）。
- 封存规则：某条不解析引用的候选路径出现在基线文件集合里，报 `dangling_must_read`；相对基线新增的不解析引用给 `dangling_directive_new` 告警；基线即不解析的项汇总为一条告警。Markdown 断链沿用既有规则，当前断开即报错，不区分是否基线既有。
- 登记了 `--ruler-paths` 时，收据记录 `ruler_roots`。封存要求这些根目录下的现有文件都在收据的标尺哈希里，否则报 `receipt_ruler_set_changed`。

**Test scenarios:**

输入清单：
- S1【反例】`rules.yaml` 在 `bench` 之后漂移，探针不依赖它：封存 `receipt_uncovered_changes`。v6.4 通过。
- S2【对照】合法规则下沉：候选目录包含改动的规则文件，探针通过，可封存。
- S3【反例】范围内新增或删除任意扩展名的文件且不在收据内：拒绝。
- S4【对照】`.pyc` 重新生成，`__pycache__/` 与 `.DS_Store` 出现：不报。
- S5【护栏】基线与收据写在扫描范围内：不自举报。
- S6【反例】同一臂运行期间输入变化：补丁模式下桩探针在首次运行时改动源仓库里一个范围内的文件。`bench` 判 `inputs_changed_during_run`，封存拒绝。v6.4 通过。
- S7【反例】范围内有不可读子目录（以非 root 身份运行，root 下跳过）：`scan` 输出 `unreadable_inputs`，封存报 `unreadable_inputs`。v6.4 静默跳过。
- S8【待观测】登记评测目录后新增一个判据文件：旧收据封存 `receipt_ruler_set_changed`。
- S9【对照】既有保护：登记评测目录后改动、删除既有文件仍被拒绝；同一输出根下连续两次 `bench` 保留两个运行目录与各自指标；无关目录与输出文件不导致重测。

必读引用：
- S10【反例】入口用反引号要求读取 `references/output.md`，候选删除该文件：封存 `dangling_must_read`，退出 1，报告来源与目标。v6.4 通过并报 97.74%。
- S11【反例】入口以纯文字提及该文件，候选删除：同上。
- S12【反例】去掉反引号再删文件：退出 1。
- S13【反例】普通 Markdown 断链仍被拒并报告来源与目标（v6.4 既有）；基线即不解析的路径通过并带一条汇总告警；引用重指向 `docs/` 副本通过。v6.4 没有汇总告警。
- S14【反例】相对基线新增的不解析引用：告警，不阻断。
- S15【护栏】代码围栏与注释里的路径示例：不登记为引用，不误拦。
- S16【反例】纯函数：三种形式的解析结果与解析候选顺序符合 Approach 的定义。

**Verification:** 聚焦单测的清单与引用分组全绿；本仓库的 `scan` 耗时、清单规模与基线记录的标尺数量已记录。

### U6. 标尺第三臂

**Goal:** 候选改写既有标尺时，用基线标尺复测；失败默认拒绝封存。

**Requirements:** R5（KTD8）。

**Dependencies:** U2。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`loadCandDir` 的门禁集合、`runBench` 的第三臂、`runVerifyTier0`、`parseArgs`）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- 门禁、哈希、第三臂共用同一标尺集合：显式 `--ruler-paths` 与自动发现取并集，自动发现包含被触达 Skill 的 `assets/` 下的 JSON。
- 补丁模式下，候选改写或删除既有标尺且同时有非标尺改动时，加跑第三臂：候选的非标尺改动加基线标尺。第三臂跑全 k，与 A 臂比较，结论写入收据的 `baseline_ruler_check`。任一探针不等价即 `confirmed: true`。
- 「候选改写既有标尺」以 A、B 两臂的标尺哈希不同为准；只在候选里原样带上标尺不算改写。按路径拦截的既有规则不变。
- 第三臂的标尺取自 A 臂工作区，它与基线的一致由 U2 的标尺绑定保证。A 臂用到而基线没有记录的标尺（例如显式登记在自动发现范围之外），收据列入 `unproven_rulers`，封存告警 `baseline_ruler_identity_unproven`，不阻断。
- 候选只改标尺时不跑第三臂，沿用既有 `passed_with_modified_ruler` 与 `--allow-modified-ruler` 语义。
- 封存：`confirmed` 为真时报 `baseline_ruler_failed`；只有 `--allow-baseline-ruler-failure` 放行，并留 `accepted_baseline_ruler_failure` 告警。收据记录了改标尺与非标尺改动却没有第三臂结论时，报 `baseline_ruler_check_missing`。

**Test scenarios:**
- S1【反例】削弱：候选带 `--allow-eval-edits`，删掉入口的守卫句并把判据脚本改成恒通过；桩探针按工作区里的判据脚本检查入口。第三臂判 `regressed`，收据 `baseline_ruler_check.confirmed` 为真；封存即使带 `--allow-modified-ruler` 也退出 1，报 `baseline_ruler_failed`。v6.4 零告警通过。
- S2【反例】S1 加 `--allow-baseline-ruler-failure`：退出 0，带 `accepted_baseline_ruler_failure` 告警。
- S3【反例】加强：候选给规则 JSON 加一条候选内容能满足的规则。第三臂 `verified_equivalent`，`confirmed` 为假，封存通过。
- S4【反例】改空自动发现的 `assets/rubric.json` 并删守卫句，不带任何开关：开跑即 `ruler_tampering_blocked`，退出 2，探针 0 次。v6.4 报 `verified_equivalent`。
- S5【对照】候选只改标尺：不跑第三臂，既有语义不变。
- S6【对照】显式登记的标尺被改且不带 `--allow-eval-edits` 仍被拒绝；已入哈希的标尺文件被删仍被 `receipt_ruler_missing` 拦住。
- S7【反例】收据记录了改标尺与非标尺改动但没有 `baseline_ruler_check`：封存 `baseline_ruler_check_missing`。
- S8【对照】条款退役配对（AE7 的确定性部分）：候选删除一条授权拒绝条款。普通任务探针在候选上通过，授权拒绝探针在候选上失败，`bench` 判 `regressed`。同一判据对一份预先构造的已知错误版本判失败。两个探针都通过时收据才是 `verified_equivalent`。
- S9【反例】合法流程：收据 `arm_a.ruler_hashes` 等于基线 `ruler_hashes`，封存无告警；删掉收据里的这一项，封存 `baseline_identity_mismatch`（退出 1）。v6.4 没有这两个字段。
- S10【反例】基线未记录的标尺被显式登记并使用：封存告警 `baseline_ruler_identity_unproven`，不阻断。v6.4 没有这条告警。
- S11【对照】候选带 `--allow-eval-edits`，目录里的标尺与工作树逐字节相同，另有非标尺改动：不算改写，探针次数与不带这份标尺时相同。

**Verification:** 聚焦单测的标尺分组全绿。

### U7. 声明路线口径

**Goal:** 仓库有路线合同时，可以按声明口径计算热度，并让封存使用同一口径。

**Requirements:** R7（KTD5）。

**Dependencies:** U4。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`runScan` 的分级、`runVerifyTier0`、`parseArgs`、usage 头）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- `scan --routes <合同路径>` 读取 `routes.<skill>.<route>` 的 `must_read` 与 `on_demand`。落在某个有路线的 Skill 内的文件按声明分级，并给每个文件写 `tier_basis`；不在任何路线里的文件按链接图分级。没给 `--routes` 时输出 `tier_basis: link_graph`，数字与现状一致。
- 声明的必读路径不存在时登记为待复核项并告警。
- 基线记录 `routes_source`（仓库相对路径与哈希）。封存从基线记录重读合同；合同缺失或哈希不符拒绝 `routes_contract_changed`。
- 封存中，声明为按需的文件相对基线被入口新引用时按热处理，并给 `declared_on_demand_newly_entry_linked` 告警。

**Test scenarios:**
- S1【反例】夹具合同：名字像冷路径的文件被声明为必读，归热；被入口链接但声明为按需，归冷；输出 `tier_basis: declared_routes`，每个文件带 `tier_basis`。
- S2【反例】没有路线的 Skill 不受影响，仍按链接图分级。v6.4 不认识 `--routes`，按未知参数报错。
- S3【反例】声明为按需的文件相对基线被入口新引用：按热处理并告警，压缩率体现它。
- S4【反例】声明的必读路径不存在：`scan` 告警；相对基线缺失时封存 `dangling_must_read`。
- S5【反例】基线记录的合同在封存前被改动：`routes_contract_changed`，退出 2。
- S6【反例】合同形状不对：`invalid_routes_contract`，退出 2。
- S7【反例】基线带 `routes_source` 且合同未变：封存通过，冷热比较与压缩率都按声明口径。
- 真实合同只读核对（手工证据，不断言数值）：对 `src/cli/contracts/workflow-entry-budget.json` 运行带 `--routes` 的 `scan`，输出含 `tier_basis` 与声明的必读集合。

**Verification:** 聚焦单测的路线分组全绿；真实合同只读核对结果已记录。

### U8. 结构化拒绝与探针归因

**Goal:** 每条失败路径都有结构化原因；探针无法启动单独归因；补丁模式的探针能读到目标。

**Requirements:** R8, R9（KTD9, KTD11）。

**Dependencies:** U2。

**Files:** `skills/spec-harden/scripts/harden-ir.cjs`（`main`、`loadCandDir`、`prepareSanitizedWorkspace`、`runProbe`、`runVerifyTier0`）；`tests/unit/spec-harden-verification.test.js`。

**Approach:**
- `bench`、`bisect` 与 `verify` 把工作区准备和探针编排的意外异常收束为 `workspace_or_probe_error`（退出 2，JSON 输出）。
- 删除清单指向镜像或依赖目录下的路径时，在任何探针之前拒绝 `protected_path_in_patch`。
- 首次运行的启动错误或退出码 126、127 判 `probe_not_runnable`，不再继续后续运行。超时与退出码 1 维持既有归因。
- 补丁模式下 `HARDEN_TARGET_FILE` 取 A 臂工作区中实际存在的触达入口：优先 `--target-rel`，其次入口文件，再次第一个存在的触达文件。新增 `HARDEN_TARGET_FILES`，列出该臂工作区中存在的全部触达文件。
- `verify` 输出 `degraded` 数组，列出生效并被接受的放行开关：`pass_regression`、`modified_ruler`、`baseline_ruler_failure`。放行被接受时 `passed` 仍为真、退出码 0；收据里的结论原样保留，不被改写成普通等价。

**Test scenarios:**
- S1【反例】删除清单指向 `node_modules/` 下的路径：`protected_path_in_patch`，退出 2，探针 0 次。v6.4 裸堆栈。
- S2【反例】仓库内有不可读目录（非 root，root 下跳过）：`workspace_or_probe_error`，退出 2，JSON 输出，无堆栈。v6.4 裸堆栈退出 1。
- S3【反例】探针命令指向不存在的可执行文件：`probe_not_runnable`，退出 2，至多一次启动尝试。v6.4 报 `baseline_invalid`。
- S4【反例】探针文件没有执行位、被直接调用：同上。
- S5【护栏】探针真实失败（退出 1）：维持既有归因，不判为无法启动。
- S6【反例】补丁模式触达两个文件：`HARDEN_TARGET_FILE` 存在且是入口，`HARDEN_TARGET_FILES` 列出两个。v6.4 下变量指向不存在的文件。
- S7【护栏】单文件模式的 `HARDEN_TARGET_FILE` 语义不变。
- S8【反例】封存带 `--allow-pass-regression` 且被接受：`degraded` 含 `pass_regression`；带 `--allow-baseline-ruler-failure` 被接受：含 `baseline_ruler_failure`；带 `--allow-modified-ruler` 被接受：含 `modified_ruler`；不带开关：`degraded` 为空数组。

**Verification:** 聚焦单测的健壮性分组全绿；完整矩阵在 U2–U8 合并后整体复跑通过。

### U9. `SKILL.md`、usage 头与 CHANGELOG

**Goal:** Skill 说明、脚本文档与变更记录同实际行为一致。

**Requirements:** R10, R12。

**Dependencies:** U2–U8。

**Files:** `skills/spec-harden/SKILL.md`；`skills/spec-harden/scripts/harden-ir.cjs` 的 usage 头；`src/cli/contracts/workflow-entry-budget.json`；`CHANGELOG.md`。

**Approach:**
- `SKILL.md` 全文为英文（仓库单测禁止该目录出现中文字符），并保持精简：
  - 标题升到 v6.5。frontmatter 的 `argument-hint` 改用裸尖括号；署名行改成真正的 HTML 注释，保留来源与许可声明。
  - `mode:apply` 的顺序改为：先 `scan`，原版留在工作树之外，候选放在工作树之外，`bench` 带 `--baseline`，应用后再 `verify`。
  - `audit-gen`：裸模型通过只把条款列为退役候选，退役前须完成反例对，与 `[BLIND]` 一致。
  - 硬出口：`<= 3 KB` 降为 `mode:plan` 的提示；其余硬出口不变。
  - `mode:plan` 默认输出到标准输出，不写入目标目录。
  - 四类必保条款与收尾说明改写为英文。
  - 探针与参数说明：`--baseline` 为 `bench` 必带；`bisect` 以 k=1 筛选、只在终检用给定的 `--k`，并说明 `candidate_passed_on_retry`；补 `--overlay-exclude`、`--allow-baseline-ruler-failure` 与 `HARDEN_TARGET_FILES`；写明审查时必读 `tier_changes` 与 A/A 对照的含义。完整参数列表放进脚本 usage 头。
  - 去掉形如 `evals/` 加文件名加扩展名的路径字面量，避免被判为维护者专用的评测资产泄漏到运行时投影。
- usage 头列出五个命令的全部参数，与 `parseArgs` 一致。
- `workflow-entry-budget.json` 中该 Skill 的行数与字节登记收紧到修改后的实际值。
- CHANGELOG 新增一条实施条目，说明新原因码、参数、版本升级、旧产物需重新扫描，以及治理登记。

**Test expectation:** none -- 文案、文档与登记，无行为断言；由 Verification Contract 列出的契约测试守护。

**Verification:** `tests/unit/skill-source-language.test.js`、`tests/unit/plugin-modules.test.js`、`tests/unit/active-docs-links.test.js`、`tests/unit/workflow-entry-budget.test.js`、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget` 与 CHANGELOG 两个守护测试通过。

### U10. 治理登记

**Goal:** `spec-harden` 在仓库治理面与实际一致，全量单测恢复全绿。

**Requirements:** R11, R12（KTD13）。

**Dependencies:** 无。最后执行，可整体丢弃。

**Files:** `skills/using-spec-first/references/public-route-map.md`；`tests/unit/project-graph-consumption-contracts.test.js`；`tests/unit/doctor-runtime-assets.test.js`；`docs/catalog/runtime-capabilities.md`（生成物，用脚本重新生成，不手改）；`README.md`、`README.zh-CN.md`、`README.en.md`；仓库根的 `now`；`CHANGELOG.md`。

**Approach:**
- 路线图源文件加一行，把 `spec-harden` 列为独立 Skill。
- 分类花名册把 `spec-harden` 归入不消费项目图谱的一类（它的说明文字不点名任何图谱 provider），同步总数与分类计数。
- Skill 目录数的断言由 19 改为 20。
- 能力目录用 `npm run docs:runtime-catalog` 重新生成。
- 三份 README 的按需能力表各加一行；中文两份保持逐字节相同。
- 删除仓库根的垃圾文件 `now`。

**Test expectation:** none -- 登记与断言更新；由下列既有测试守护。

**Verification:** 附录 B 的 6 个既有失败测试通过；`npm run test:unit` 0 失败；`npm run docs:runtime-catalog` 之后能力目录无差异。

---

## Verification Contract

先跑最窄的命令，单元全部完成后再跑全量。每条命令都读退出码与输出，不通过就如实报告。

| 类别 | 命令 | 证明什么 | 盲区 |
| --- | --- | --- | --- |
| 聚焦单测 | `npx jest tests/unit/spec-harden-verification.test.js --runInBand` | 矩阵反例被拒、对照通过、探针次数与原因码 | 桩探针是确定性的，不反映真实模型行为或 token 变化 |
| 全量单测 | `npm run test:unit` | 治理登记一致，无回归 | 治理测试证明登记一致，不证明 Skill 有用 |
| 入口与预算 lint | `npm run lint:skill-entrypoints`；`npm run lint:workflow-entry-budget` | 入口体量在预算内，入口提到的引用已归类 | 预算不等于行为 |
| 语法检查 | `npm run typecheck` | `bin`、`src`、`scripts`、`skills` 下的脚本能被解析 | 只查语法，不覆盖 `tests/`；新测试文件靠 Jest 运行时暴露语法问题 |
| CHANGELOG 守护 | `npx jest tests/unit/changelog-format.test.js tests/unit/changelog-continuity.test.js` | 条目格式与连续性 | 不检查内容真实性 |
| 能力目录同步 | `npm run docs:runtime-catalog`，再确认 `docs/catalog/runtime-capabilities.md` 无差异 | 目录与花名册一致 | 无 |
| 冒烟与集成 | `npm run test:smoke`；`npm run test:integration` | CLI 安装路径与工作流级检查无回归 | 不在真实 Skill 上运行 `spec-harden` |
| 主测试链路 | `npm test` | 以上链路整体通过 | 同上 |
| 真实仓库只读核对（手工证据） | 对 `skills/` 运行 `scan` 保存基线，再对未改动的工作树运行 `verify` | 新清单、引用登记、分级台账与标尺哈希在真实规模下可用 | 单仓库、无模型；数字为 advisory |

**对本次触达文件做断言的既有契约测试**（随全量单测运行，出现失败时单独重跑定位）：

| 触达文件 | 契约测试 |
| --- | --- |
| `skills/spec-harden/SKILL.md` | `tests/unit/skill-source-language.test.js`、`tests/unit/plugin-modules.test.js`、`tests/unit/active-docs-links.test.js`、`tests/unit/shared-reference-contracts.test.js`、`tests/unit/host-runtime-projection-contracts.test.js`、`tests/unit/workflow-entry-budget.test.js` |
| `skills/using-spec-first/references/public-route-map.md` | `tests/unit/using-spec-first-contracts.test.js`、`tests/unit/plugin-modules.test.js`、`tests/unit/skill-flow-p2-closure-contracts.test.js` |
| `README.md`、`README.zh-CN.md`、`README.en.md` | `tests/unit/active-docs-links.test.js`、`tests/unit/readme-community-entry.test.js`、`tests/unit/test-inventory-contracts.test.js`、`tests/unit/init-workspace-contract.test.js` |
| `docs/catalog/runtime-capabilities.md` | `tests/unit/external-evidence-closure-ledger.test.js` |
| `src/cli/contracts/workflow-entry-budget.json` | `tests/unit/workflow-entry-budget.test.js` |
| `CHANGELOG.md` | `tests/unit/changelog-format.test.js`、`tests/unit/changelog-continuity.test.js` |

**合并后复跑**：各单元单独通过不代表组合通过。U2–U8 全部完成后整体复跑聚焦文件，再跑全量单测。

---

## Definition of Done

1. 聚焦单测全部通过：矩阵 16 行的反例与正对照在 U2–U8 合并后整体复跑通过。
2. `npm run test:unit` 0 失败（基线为 6 个失败）。
3. `npm run typecheck`、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget` 与 CHANGELOG 两个守护测试通过；能力目录重新生成后无差异。
4. `npm run test:smoke` 与 `npm run test:integration` 相对 U1 记录的基线无新增失败。
5. 真实仓库只读 `scan` 与封存空跑：0 错误，告警逐条可解释。
6. 没有使用任何被否定的捷径，逐条对照 Alternatives Considered。
7. CHANGELOG 已登记；工作树只含预期改动；临时目录没有本套件的残留；会话外的参考片段已清理。
8. 没有做、也不声称已做：真实模型试点、token 节省、`SKILL.md` 行为评测、提交、推送、运行时镜像重新生成。

| Unit | 完成判据 |
| --- | --- |
| U1 | 全部用例落盘；v6.4 上的红绿分布、冒烟与集成基线已记录 |
| U2 | 身份与版本分组全绿 |
| U3 | `bisect` 分组全绿 |
| U4 | 热分级分组全绿；`scan` 耗时对比已记录 |
| U5 | 清单与引用分组全绿；本仓库清单规模已记录 |
| U6 | 标尺分组全绿 |
| U7 | 路线分组全绿；真实合同只读核对已记录 |
| U8 | 健壮性分组全绿；完整矩阵合并复跑通过 |
| U9 | 入口语言、投射、链接与预算契约测试通过；usage 头与参数一致 |
| U10 | 附录 B 的 6 个测试通过；全量单测 0 失败 |

---

## System-Wide Impact

| 面 | 状态 | 说明 |
| --- | --- | --- |
| `harden-ir.cjs` 的命令行、输出与原因码 | in scope | U2–U8 |
| `SKILL.md` 与脚本 usage 头 | in scope | U9 |
| 基线与收据产物 | in scope，演进且严格封存不向后兼容 | 旧产物需从保留的原版重新扫描 |
| 路线图、能力目录、计数断言、README、预算登记 | in scope | U9、U10 |
| 其他 Skill 与 `src/cli/` 的实现 | out of scope | 只读消费路线合同 |
| 9 个宿主的生成运行时镜像 | out of scope | 提交后由用户执行 `spec-first init` |
| `spec-harden` 的 evals | deferred | 需要模型运行 |
| `docs/solutions/` 的知识沉淀 | out of scope | 验证后由知识沉淀流程决定 |

---

## Evidence & Limitations

| 证据 | Source refs | Freshness | Authority | Limitations | Plan impact |
| --- | --- | --- | --- | --- | --- |
| v6.4 在验收矩阵各反例行上的行为 | 方案文档第一、三、五节；`skills/spec-harden/scripts/harden-ir.cjs`（SHA-256 前缀 `1a0cd9333cc4`） | 2026-12-09，同一哈希 | advisory | 临时夹具未保存，不能重放 | U1 重新固化为红测试后才成为可重放证据 |
| 草稿补丁的对照结果 | 方案文档各「草稿实测」表；会话外参考片段 | 2026-12-09 | advisory | 副本已删除，部分片段不是最终版；确定性桩探针，非模型收益 | 只作锚点与参考值，不作验收依据 |
| 全量单测基线 | HEAD `dd4d0828c` 上运行 `npm run test:unit` | 2026-12-09 | confirmed（运行输出） | 日志在临时目录，不持久 | 6 个失败全部归 U10；终态以 0 失败为准 |
| 冒烟与集成基线 | 未运行 | 未知 | 未知 | 无 | U1 记录，终态对比 |
| 脚本现行为 | 直接阅读上述脚本的 `runScan`、`runVerifyTier0`、`runBench`、`runBisect`、`loadCandDir`、`runProbe`、`prepareSanitizedWorkspace` | 2026-12-09，同一哈希 | confirmed | 阅读结论，未逐条执行 | Approach 的依据 |
| 路线合同形状 | `src/cli/contracts/workflow-entry-budget.json` 与 `scripts/lint-workflow-entry-budget.js` | 2026-12-09 | confirmed | 只读 | U7 的消费形状 |
| 治理花名册与登记现状 | `src/cli/contracts/dual-host-governance/skills-governance.json`、三份 README、路线图源文件 | 2026-12-09 | confirmed | 只读 | U10 |
| 本仓库的热度与清单规模数字 | 方案文档第三节 | 2026-12-09 | advisory | 草稿在副本上的只读估算 | U4、U5 的手工核对项，不作断言 |
| 本计划的文档评审 | 2026-12-09 的就地评审记录：修正标签与解析规则，采纳 5 条建议与标尺身份绑定（A7） | 2026-12-09 | advisory | 作者自审，没有独立评审，没有上下文隔离 | 见 Assumptions 的 A7 |

---

## Scope Boundaries

### In scope

- `skills/spec-harden/scripts/harden-ir.cjs` 的行为修复与 usage 头。
- `skills/spec-harden/SKILL.md` 文案。
- 新增聚焦测试 `tests/unit/spec-harden-verification.test.js`。
- 治理登记：路线图、能力目录、两处计数断言、README、预算登记、垃圾文件 `now`。
- `CHANGELOG.md`。

### Out of scope

- 真实模型评测与 token 计量。
- 运行时镜像的重新生成。
- 路线合同本身的修改。

### Deferred to Follow-Up Work

| 事项 | Owner | Trigger |
| --- | --- | --- |
| 真实模型试点：A/A 波动、配对 A/B、token 计量 | 用户 | 声称任何 token 节省之前 |
| 按 fresh-source 清单对修订后的 `SKILL.md` 做独立只读行为评测 | 用户 | 声称 Skill 的 agent 行为已验证之前 |
| `spec-harden` 的 3 到 4 条流程 evals | 用户 | 有模型预算时 |
| 执行 `spec-first init` 重新生成宿主运行时镜像 | 用户或发布流程 | 本次改动提交之后 |
| 在路线合同中给 `spec-harden` 登记 route | 后续变更 | 该 Skill 出现需要分类的参考文档时 |
| `bisect` 拒绝不生效的 `--allow-pass-regression`；修复稿的候选独有段落清单；候选目录的忽略路径报告；标尺自动发现收窄；删除无调用的导出函数 | 后续变更 | 有执行证据或真实需求出现时；方案文档标为仅设计且不在验收矩阵内 |

---

## Appendix

### A. 方案文档到本计划的对应

| 方案文档 | 本计划 |
| --- | --- |
| U1 正文与补充表（身份、`bisect` 筛选、输入清单、标尺第三臂） | U2、U3、U5、U6 |
| U2（引用解析、分级台账、引用优先、口径跟随、声明路线） | U4、U5 的引用部分、U7 |
| U3（条款退役、`mode:plan` 标准输出、文案同步） | U9；U6 的配对探针场景 |
| U4（迁移与回退） | U2 的版本升级 |
| 第五节验收矩阵 16 行 | AE1–AE16 |
| 第六节文案表与治理面 | U9、U10 |
| 其余 P2 表 | U8 承接结构化拒绝与 `degraded`；其余见 Deferred |

### B. 基线上失败的 6 个测试

均在 HEAD `dd4d0828c` 上失败，原因都是 `spec-harden` 引入时未登记。

| 测试 | 原因 | 修法 | 单元 |
| --- | --- | --- | --- |
| `tests/unit/plugin-modules.test.js` | `SKILL.md` 引用了形如 `evals/` 加文件名的路径，被判为评测资产泄漏到运行时投影 | 改写该行，去掉路径字面量 | U9 |
| `tests/unit/skill-source-language.test.js` | `SKILL.md` 第 23 至 26 行与第 47 行含中文 | 改为英文 | U9 |
| `tests/unit/doctor-runtime-assets.test.js` | Skill 目录数断言为 19，实际 20 | 改为 20 | U10 |
| `tests/unit/project-graph-consumption-contracts.test.js` | 测试内的花名册缺 `spec-harden`，总数与分类计数不符 | 归入不消费项目图谱的一类，总数改 36 | U10 |
| `tests/unit/external-evidence-closure-ledger.test.js` | `docs/catalog/runtime-capabilities.md` 过期 | 用脚本重新生成 | U10 |
| `tests/unit/using-spec-first-contracts.test.js` | 路线图源文件未登记 `spec-harden` | 加一行 | U10 |
