---
title: Google Antigravity CLI 宿主支持 - Plan
type: feat
date: 2026-12-02
topic: agy-host-support
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-brainstorm
execution: code
status: completed
---

# Google Antigravity CLI 宿主支持 - Plan

## Goal Capsule

让使用 Google Antigravity CLI（`agy`）的开发者按手册完成项目安装，运行 spec-first 工作流，并实际调用由 Setup 配置的项目级 MCP 服务。以 Product Contract 为产品范围，以当前源码为实现依据。复用现有宿主注册、共享技能投射及 Setup 写入合同。最重要的验收是多宿主共存时写入目标正确，并能把两个必需服务的调用结果归因到项目配置。执行按 U1–U5 及依赖推进，由 `spec-work` 负责本地实施、验证和证据收尾。真实宿主证据不足时保留未完成状态。

---

## Product Contract

### Summary

以显式启用的预览宿主交付 `agy` 支持，覆盖项目初始化、诊断、更新和清理。用户在 `agy` 中通过原生斜杠入口运行 spec-first 工作流，并通过 `/spec-runtime-setup` 完成项目级 MCP 设置。

### Problem Frame

当前 spec-first 注册了八个宿主，安装生命周期和 Runtime Setup 均没有 `agy` 入口。Antigravity CLI 官方文档支持 `AGENTS.md`、`.agents/skills/` 和项目级 MCP 配置。当前即使 `agy` 能从其他宿主留下的共享目录发现技能，spec-first 也无法识别 `agy` 的安装状态、管理共享文件的生命周期或诊断它的项目级 MCP 就绪情况。

### Key Decisions

- **首版包含项目级 MCP 配置与实机调用验证。** 开发者可以在 `agy` 内完成 Setup，并使用 Setup 配置的必需服务。（`session-settled: user-directed`。用户在讨论分阶段交付后，明确要求首版包含这两项。）
- **显式启用的预览支持。** 首版沿用现有新宿主的接入方式，通过 `--agy` 或交互式选择启用。复用共享指令和技能目录。以具体 `agy` 版本的实机证据标记已验证能力。

### Requirements

**安装生命周期**

- R1. `spec-first init --agy` 与交互式宿主选择均能初始化 `agy`，可预览并重复执行。`agy` 可与其他宿主组合选择。无显式宿主选择时，`init -y` 的默认宿主为 Claude Code 和 Codex。
- R2. `spec-first doctor --agy` 能区分 CLI 可用性、项目安装状态、该宿主版本的实测记录和当前项目各必需 MCP 服务的调用状态。仅当实机调用证据适用于当前项目、宿主版本和对应服务的有效配置时，才显示该服务已验证。证据缺失或失效时显示待验证，并给出项目内复验入口。`spec-first update` 能发现并刷新已安装的 `agy`，`spec-first clean --agy` 能清理 `agy` 的 spec-first 受管资产。安装、更新或清理任一宿主时，保留其他已安装宿主正在消费的共享指令和技能，以及用户自有的配置。`clean --agy` 仅移除可确认由 Setup 为 `agy` 写入且当前值仍匹配受管值的 MCP 条目。用户修改过的条目、归属不明的条目和无关字段均保留。

**宿主可用性**

- R3. `agy` 能读取根目录 `AGENTS.md`，从共享 `.agents/skills/` 发现面向该宿主交付的 spec-first 工作流和独立技能，并通过原生 `/<skill-name>` 入口调用。至少用一个代表性工作流实测入口及收到的项目指令。

**项目级 MCP**

- R4. 用户在目标项目中调用 `/spec-runtime-setup`，可预览、配置及复验 `agy` 项目级 MCP。Setup 写入前必须从当前调用入口确认宿主身份。多宿主共存时，共享技能目录只用于发现技能；缺少可信宿主标识时，停止写入并提示从目标宿主重新调用。`agy` 的项目级 MCP 配置目标为 `.agents/mcp_config.json`，必需 MCP 集合以现行 Setup registry 为准，当前包括 `sequential-thinking` 与 `context7`。保留已有用户配置和全局配置，重复设置后受管条目保持稳定。继续沿用 Setup 对其他基线能力的现有就绪判据。
- R5. 首版验收须证明 `agy` 加载了由 Setup 写入目标项目的必需 MCP 服务，并在真实会话中成功调用每个必需服务的至少一个工具。记录宿主版本、配置来源、调用结果及失败原因。服务缺失、未加载、调用失败或来源无法确认时，报告对应的未就绪状态和恢复动作。源码、文件内容和配置列表可用于诊断，实机调用结果用于通过验收。

**用户文档与发布说明**

- R6. 用户从任一 README 的宿主支持表都能找到 Google Antigravity CLI（`agy`）、显式安装命令 `spec-first init --agy`、预览支持状态和手册入口。同步 `README.md`、`README.zh-CN.md` 和 `README.en.md`，各语言版本对默认宿主、支持范围和已验证能力的表述一致。
- R7. 用户手册提供一条可复现的 `agy` 使用路径。`docs/user-guide/README.md` 负责导航，`01-快速开始.md` 串起安装、启动 `agy`、运行 `/spec-runtime-setup`、验证项目级 MCP 和调用 `/spec-plan`。`02-核心概念.md` 说明诊断、更新和清理的范围，`04-常见问题.md` 说明如何处理宿主身份不明、服务冲突和调用待验证；`24-公开入口与Skill目录.md` 和 `07-内部培训使用讲稿.md` 同步入口写法及宿主清单。实现交付时按已验证能力更新 `CHANGELOG.md`，并从源码重新生成 `docs/catalog/runtime-capabilities.md`。

### Key Flows

- **首次使用（R1、R3–R5）。** 开发者在项目根目录初始化 `agy`，启动 `agy` 并通过 `/spec-runtime-setup` 完成项目级配置。按宿主要求重新加载后，在实际会话中使用已配置的 MCP 和 spec-first 工作流。
- **维护和恢复（R2、R4–R5）。** 开发者用 `doctor --agy` 或 Setup 复验定位缺口，按诊断修复并复验。升级或移除 `agy` 时，项目自有配置和其他宿主的共享安装仍可使用。

### Acceptance Examples

- AE1（R1、R3）。一次性测试仓库完成 `init --agy` 后，指定版本的 `agy` 能发现并显式运行 `/spec-plan`，对给定任务产生可核对的规划结果，并遵循测试仓库内可辨识的 `AGENTS.md` 指令。
- AE2（R4–R5）。测试仓库已有一条用户自配 MCP 服务。通过 `agy` 内的 `/spec-runtime-setup` 完成两次设置后，该条目保留，必需条目各有一份。打开或重新加载 `agy`，会话能列出并实际调用 `sequential-thinking` 和 `context7` 的工具。测试环境隔离全局、插件或其他来源的同名服务，使成功结果可归因于目标项目配置。
- AE3（R4–R5）。测试项目存在无效配置、同名冲突或服务启动失败，诊断指出受影响服务和修复方式，已有用户配置受到保护。恢复配置并成功复验后，就绪状态随实机结果更新。
- AE4（R1–R2）。项目同时启用 `agy` 和一个共享技能目录的宿主。更新能识别两个已安装宿主。清理其中任一个后，另一个仍能读取共享指令和技能，用户自配 MCP 服务保留。用包含三类条目的项目验收 `clean --agy`：Setup 原样写入的受管条目被移除，用户后来修改过的受管条目和用户自行添加的服务均按原值保留。既有八个宿主的安装生命周期通过回归验证。
- AE5（R4）。项目同时安装 Codex 和 `agy`。从 `agy` 调用 `/spec-runtime-setup`，对比前后各宿主的 MCP 配置，只有目标项目的 `.agents/mcp_config.json` 收到预期变更。通过同一共享技能入口在缺少可信宿主标识的条件下重试，所有宿主配置写入次数为零，诊断给出重试入口。
- AE6（R2、R5）。已知当前 `agy` 版本通过发布前实测。在尚未实测的新项目运行 `doctor --agy`，应同时看到该版本已验证、当前项目调用待验证及复验入口。按 AE2 实测后，对应服务显示已验证；修改其中一个服务的启动配置后，该服务的旧证据失效，再次调用成功后恢复已验证。

- AE7（R6–R7）。分别从三份 README 的宿主支持表进入手册，在一次性项目按快速开始的命令完成 AE1、AE2，可复用同一次实机记录。按常见问题能找到 AE5、AE6 的诊断和复验入口。对照该版本 CLI 帮助、生成的能力目录和实机记录，核对文档链接、命令拼写、预览状态及发布说明；每项标为已验证的能力均有对应证据。

### Scope Boundaries

首版范围为 Antigravity CLI 的项目级集成。Antigravity App、IDE 扩展、全局 MCP 管理、插件分发和远程 agent 派发属于独立交付范围。SessionStart 等 Hooks 留待有独立需求和宿主激活证据时评估。

### Evidence & Limitations

- 项目基线为 `264a49f36` 上的当前工作树。CLI 读得八个已注册宿主，Setup registry 也列出八个宿主。现有共享面见 [`src/cli/adapters/platform-registry.js`](../../src/cli/adapters/platform-registry.js)，Setup 基线见 [`skills/spec-runtime-setup/SKILL.md`](../../skills/spec-runtime-setup/SKILL.md) 和 [`setup-registry.json`](../../skills/spec-runtime-setup/setup-registry.json)，共享资产清理先例见 [Pi 宿主计划](2026-09-04-002-feat-pi-host-support-plan.md#requirements)。宿主注册表、Setup registry 或共享面归属变化时应重新核对。
- 2026-12-02 本机 `agy --version` 返回 `1.5.20`，`agy help mcp` 列出 MCP 管理子命令。官方文档确认项目指令、技能目录、斜杠入口和项目级 MCP 文件，并提示存在同名服务时已运行实例可能占用该名称。当前证据覆盖文档和 CLI 可用性，加载与工具调用仍需在适用版本复验。当前环境没有独立复核记录。[迁移指南](https://antigravity.google/docs/cli/gcli-migration/) · [技能文档](https://antigravity.google/docs/skills?tab=cli) · [MCP 文档](https://antigravity.google/docs/mcp?tab=cli) · [CLI 设置](https://antigravity.google/docs/settings?tab=cli)

### Outstanding Questions

宿主配置在当前版本的重载方式、同名服务处理细节，以及实机验收证据的采集方式，由规划阶段基于官方合同和最小探针确定。涉及 MCP 的实现和发布验收均按 R4–R5 执行。

---

## Planning Contract

### Key Technical Decisions

- **KTD1 · 扩展宿主注册和共享投射。** 以 `src/cli/adapters/index.js` 与 `src/cli/adapters/platform-registry.js` 注册 `agy`，用独立项目安装状态判定安装归属。沿用 Pi 的共享目录消费和预览交付模式，按宿主能力声明投射。Codex、ZCode、Pi、`agy` 对共享目录的生成结果应兼容安装顺序，清理沿用消费者保护。将 `agy --version` 用于 CLI 探测。
- **KTD2 · 延伸现有 Setup 写入链路。** `setup-registry.json` 承载 `agy` 的项目级 JSON 目标及 `mcpServers` 容器，沿用 `setup.cjs`、`host-authority.cjs` 和 `host-config.cjs` 的授权、目标解析、加锁和受管写入。共享技能内提供宿主中立的调用指引，写入须经当前入口的显式 `MCP_SETUP_HOST=agy` 与 loaded-root 检查。先核对真实会话能提供的宿主标识。若当前宿主无法自动提供可信标识，使用在 `agy` 会话内由用户显式选择当前宿主的路径，仍走同一 Setup 检查。缺标识、标识冲突、目标越界及异常配置沿现有失败闭合路径处理。
- **KTD3 · 归属写在 Setup，清理由生命周期消费。** 在 Setup 成功写入或实际更新受管条目后记录目标项目、宿主、服务键和写入值的规范摘要，优先扩展现有项目状态或 Setup 事实。预先存在的用户条目即使值相同，也以原归属保留。`clean --agy` 在写入锁内重读配置并比对归属与当前值，经现有 JSON 安全写入器移除匹配项。缺少归属、半途失败、重新执行或遇到并发修改时以保留用户配置为准，诊断指向复验与恢复动作。
- **KTD4 · 复用 Setup 事实到 `doctor` 的诊断链。** 发布实测由版本绑定的验证记录支撑。项目调用状态由同一项目、`agy` 版本、服务键、有效单服务配置摘要以及真实调用结果支撑。优先在现有 Setup 事实合同中增加可选字段并覆盖消费者兼容测试。如果现有事实只记录配置或安装，新增最小化的项目调用证据并明确生产者与读取者。采集以 `agy` 能提供的结构化调用事件为首选，以可关联的会话与服务端记录为备选。工具列举、配置解析、普通工具调用和模型文字分别只证明各自观察到的事实。

### Evidence & Limitations

- 规划基线为分支 `leo-2026-12-02-update` 的 `9baf37ebb`。注册、共享投射和项目诊断以 `src/cli/adapters/pi.js`、`src/cli/adapters/codex.js`、`src/cli/commands/doctor.js` 和 `src/cli/commands/clean.js` 为当前依据。已有工作区改动涉及另一份计划和 `CHANGELOG.md`。后续更新日志时按条目合并。
- 本机可读探针确认 `agy 1.5.20` 和 `stream-json` 参数。官方页面确认项目配置、容器及同名服务行为。结构化输出中工具事件的可用字段、重载行为及来源归因，由 U1 在隔离项目中取证。规划中仅核对公开文档和 CLI 元信息。[MCP](https://antigravity.google/docs/mcp?tab=cli) · [CLI 设置](https://antigravity.google/docs/settings?tab=cli) · [Headless](https://antigravity.google/docs/cli/headless/)

---

## Implementation Units

### U1. 验证 `agy` 的项目入口和证据来源

- **目标与需求** 给 U2–U4 建立版本匹配的载入、宿主标识、重载和调用观察方式。覆盖 R3–R5 的宿主侧前提。
- **依赖** 无。**文件** `docs/validation/` 下本功能的验证记录。
- **做法** 在一次性 Git 项目用独特标记验证 `AGENTS.md` 和 `/skill-name`。使用本地无凭据测试服务确定项目配置加载、重新启动或刷新行为，以及日志或事件如何关联服务和工具调用。隔离全局及插件同名服务，以移除测试项目配置后的失败作为归因对照。记录实际宿主授权方式和观测版本。
- **场景与验证** 验证普通会话和候选非交互入口是否暴露实际调用事件。结构化输出不够时，用可关联的真实客户端和测试服务记录。标识或可信调用证据仍缺失时，将受影响项交回规划处理。正式交付通过 U4 的实际服务验收。

### U2. 交付第九个宿主的安装生命周期

- **目标与需求** 覆盖 R1–R3 及 AE4 的共享消费者部分。**依赖** U1 的入口结论。
- **文件** `src/cli/adapters/agy.js`（新增）、`src/cli/adapters/index.js`、`src/cli/adapters/platform-registry.js`、`src/cli/adapters/codex.js`、`src/cli/commands/{init-args,doctor,clean,update}.js`、`src/cli/contracts/dual-host-governance/skills-governance.json`。测试扩展 `tests/unit/host-flag-registry-derivation.test.js`、`tests/unit/doctor-platform-cli.test.js` 和 `tests/integration/init-six-host-lifecycle.integration.test.js`。
- **做法** 按 KTD1 接入适配器及已有宿主管理入口。把宿主列表、rewrite 检查、打包和治理矩阵中仍硬编码的消费面纳入此单元，沿 registry 派生或保持已有合同。按实测声明启用能力。
- **场景与验证** 测试显式和组合安装、默认宿主选择、重复初始化、更新发现、裸 `.agents/` 不构成安装证据，以及切换安装顺序后共享内容一致。对共存宿主双向运行清理并核对共享资产。

### U3. 实现项目级 MCP 配置及归属清理

- **目标与需求** 实现 R4、R2 的清理部分，覆盖 AE3–AE5。**依赖** U1、U2。
- **文件** `skills/spec-runtime-setup/SKILL.md`、`skills/spec-runtime-setup/setup-registry.json`、`skills/spec-runtime-setup/setup-registry.schema.json`（现有 schema 无法表达时）、`skills/spec-runtime-setup/scripts/setup.cjs`、`skills/spec-runtime-setup/scripts/lib/{host-authority,host-config}.cjs`、`src/cli/commands/clean.js`。测试扩展 `tests/unit/mcp-setup-entrypoint.test.js`、`tests/unit/mcp-setup-config-consumers.test.js` 和生命周期集成测试。
- **做法** 按 KTD2、KTD3 复用 Setup 写入链。发现同名现有条目时按现有冲突语义诊断，确认归属和值以后才执行清理。用写入功能来源的可验证记录作归属来源。
- **场景与验证** Covers AE5。真实共享投射、Codex 和 `agy` 共存，确认 `agy` 写入只落一个目标，缺可信标识时配置零写入。Covers AE4。分别检查原样受管、用户修改和用户自建条目。Covers AE3。无效 JSON、异宿主标识、链接越界和并发改写会保留原有用户配置并给出可复验诊断。核对失败重试与重复运行。

### U4. 实测 MCP 并把项目证据接入诊断

- **目标与需求** 实现 R2 的诊断部分，完成 R3、R5 及 AE1、AE2、AE6。**依赖** U1–U3。
- **文件** `src/cli/adapters/agy.js`、`src/cli/commands/doctor.js`、`skills/spec-runtime-setup/scripts/setup.cjs` 及其现有事实生产者与 schema、`tests/unit/doctor-output.test.js`、`tests/unit/doctor-workspace-readiness.test.js`、`docs/validation/` 下本功能的验证记录。
- **做法** 依 KTD4 落实单服务证据及失效判断。使用实际安装后的 `agy` 和 `/spec-runtime-setup` 重复配置，走官方支持的重载路径，调用 `sequential-thinking` 和 `context7` 各一个工具。用可核对的项目指令和一个代表性规划任务验证 `/spec-plan`。版本记录和项目证据只收录脱敏后的相关字段及原始证据引用。
- **场景与验证** Covers AE1、AE2。保留用户自配项，必需服务各一份，在真实会话得出可归因的调用结果。Covers AE6。空项目、切换版本、变更一个服务配置、另一个服务配置未变和失败调用分别验证，只有对应有效证据可产生已验证状态。证据缺失时保留恢复入口。

### U5. 同步 README、用户手册和发布材料

- **目标与需求** 交付 R6–R7 和 AE7。**依赖** U2–U4。
- **文件** `README.md`、`README.zh-CN.md`、`README.en.md`、`docs/user-guide/README.md`、`docs/user-guide/01-快速开始.md`、`docs/user-guide/02-核心概念.md`、`docs/user-guide/04-常见问题.md`、`docs/user-guide/07-内部培训使用讲稿.md`、`docs/user-guide/24-公开入口与Skill目录.md`、`CHANGELOG.md`、`docs/catalog/runtime-capabilities.md`、`tests/unit/readme-community-entry.test.js`。宿主清单如需同步，更新受管源并按 `npm run sync:instructions` 合同校验。
- **做法** 从实际 CLI 帮助及 U4 实测记录写文档，控制三份 README 的现有体积预算。由 `npm run docs:runtime-catalog` 从源重新生成能力目录。用户手册覆盖入口、诊断复验和清理，发布说明对应实际验证等级。
- **场景与验证** Covers AE7。从三份 README 对照手册入口，在一次性项目按同一版手册复跑 AE1、AE2，或让 U4 用该手册走查并复用证据。验证链接、字节预算、命令、支持状态和目录生成结果。

---

## Verification Contract

| 证据 | 验证动作 | 适用边界 |
|---|---|---|
| CLI、投射和共享清理（U2、U3） | `npx --no-install jest --runInBand tests/unit/host-flag-registry-derivation.test.js tests/unit/supported-host-flags.test.js tests/unit/platform-registry-patterns.test.js tests/unit/pi-adapter.test.js tests/unit/doctor-platform-cli.test.js tests/integration/init-six-host-lifecycle.integration.test.js` | 证明本地生命周期和共享保护，宿主执行由实机记录覆盖。 |
| 目标、归属及 Setup 兼容（U3、U4） | `npm run test:mcp-setup` 和 `npx --no-install jest --runInBand tests/unit/mcp-setup-entrypoint.test.js tests/unit/mcp-setup-config-consumers.test.js tests/unit/doctor-output.test.js tests/unit/doctor-workspace-readiness.test.js` | 证明配置动作及诊断判断，真实工具结果由会话证据覆盖。 |
| 发布及文档（U2、U5） | `npm run typecheck`、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget`、`npm run sync:instructions`、`npm run docs:runtime-catalog`、`npm run build` 及 `npx --no-install jest --runInBand tests/unit/readme-community-entry.test.js`。检查目录生成差异和手册链接。 | 校验包内资产和文档合同，仍须完成手册实地走查。正式发布时另按仓库发布流程办理。 |
| `agy` 实机（U1、U4、U5） | 一次性项目运行 `agy --version`、`spec-first init --agy`、`agy` 内 `/spec-runtime-setup` 和 `/spec-plan`、`spec-first doctor --agy`。按 AE2、AE5、AE6 记录配置前后、两项调用及失败对照。 | 只支持记录里的版本、项目条件和所调用工具。保留真实调用记录和关联上下文。 |

按 `spec-work` 的收尾合同逐项对账 AE1–AE7，在最终代码状态记录 `verification-run-summary` 并调用 `honest-closeout`。测试日志、实机观察及源状态绑定到同一执行批次。实机遇到认证、服务或可观察性阻塞时，记录具体缺口、恢复动作和未验证项。

---

## Definition of Done

- U1–U5 均达到各自的验证条件，AE1–AE7 有对应证据。既有宿主通过回归验证。
- 发布支持矩阵与实际 CLI 行为、当前版本证据及项目验证提示一致。共存时的写入、清理和配置变更后的诊断失效均有反向用例。
- 首版的两个必需 MCP 服务在 `agy` 会话中实际调用成功且来源明确。完成目标的前提是保留并对账这两项实机证据。
- 清理失败尝试留下的临时配置和目录，清理操作按已核对的归属执行。保留有后续价值的脱敏证据。
