---
title: Google Antigravity CLI 宿主支持 - Plan
date: 2026-12-02
topic: agy-host-support
artifact_contract: spec-unified-plan/v1
artifact_readiness: requirements-only
product_contract_source: spec-brainstorm
execution: code
status: active
---

# Google Antigravity CLI 宿主支持 - Plan

## Goal Capsule

让使用 Google Antigravity CLI（`agy`）的开发者能在项目中安装并运行 spec-first 工作流，使用 `spec-runtime-setup` 配置当前项目的必需 MCP 服务，并从 `agy` 会话实际调用这些服务。用户已明确将项目级 MCP 配置和实机验证列为首版验收条件。目前可以进入规划。`agy` 上的项目指令加载、技能调用和 MCP 激活均待实现后验证。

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
