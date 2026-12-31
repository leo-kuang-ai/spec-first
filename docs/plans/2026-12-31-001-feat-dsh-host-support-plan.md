---
title: DeepSeek Harness（dsh）宿主支持 - Plan
type: feat
date: 2026-12-31
topic: dsh-host-support
artifact_contract: spec-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: spec-plan-bootstrap
execution: code
status: completed
---

# DeepSeek Harness（dsh）宿主支持 - Plan

## Goal Capsule

让 DeepSeek Harness（CLI 标识 dsh）可以通过 spec-first init --dsh 安装并消费 DSH 官方项目级 `.dsh/skills/` 与根目录 `AGENTS.md` 投影，同时让 doctor、update、clean、Setup 宿主权威和宿主枚举保持一致。实现复用现有 Codex/Pi/agy 的 skill 生命周期骨架，不为尚未确认的 DSH MCP 配置路径写入宿主配置。验收以当前源码、CLI 生命周期和静态合同为准，真实 DSH 版本与模型会话证据单独标为未运行。

## Product Contract

### Problem Frame

当前适配器注册表没有 DeepSeek Harness。DSH 已公开支持项目级 AGENTS.md 指令链和优先级更高的 `.dsh/skills/` 项目技能发现，因此 spec-first 复用现有 skill 生命周期骨架并投射到 DSH 原生目录，同时保持独立的安装状态归属。

### Goals

- 支持 dsh 作为显式可选的预览宿主，覆盖 init、doctor、update、clean、host flags 和支持矩阵。
- 让 DSH 使用官方优先级更高的 `.dsh/skills/`，并保持其 managed state 与其他 AGENTS 生态宿主隔离。
- 将 dsh 纳入 Setup 的 canonical host 与 loaded-surface authority 校验，缺少 DSH 已确认配置面时保持可诊断的 degraded 状态。
- 同步用户可见 README、能力目录、host governance 合同、CHANGELOG 和聚焦测试。

### Non-goals

- 不新增 DSH 专属 hooks、agents 或 command files。DSH 项目级 `.dsh/skills/` 作为官方 discovery surface 使用。
- 不猜测或写入 DSH 的全局/项目 MCP 配置，不宣称 DSH 真机调用或模型 field outcome 已验证。
- 不修改 generated host mirrors，除非源代码变更后按仓库既有生成流程验证其可重建性。

### Key Technical Decisions

- KTD1 采用 compose / thin-glue。新增 DshAdapter 继承 CodexAdapter 的 skill 生命周期骨架，覆盖 DSH 专属路径、host pin 文案和 no-op runtime lifecycle。
- KTD2 以 `.dsh/spec-first/` 作为 DSH 的 managed root，以 `.dsh/skills/` 作为 skills/workflows root，以 `AGENTS.md` 作为 instruction file。这样 DSH 不依赖其他宿主的共享 skills root，也不会把裸 `.agents/` state 当作 DSH 安装证据。
- KTD3 将 dsh 加入 canonical host authority 和 receipt enum，Setup registry 提供无 MCP target 的宿主 definition 以保持枚举闭合。未有已确认的 DSH MCP target 时返回现有 unsupported/degraded 语义。

## Implementation Units

### U1. 注册 DSH adapter 与宿主投影

- Files: src/cli/adapters/dsh.js（新增）、src/cli/adapters/index.js、src/cli/adapters/platform-registry.js、src/cli/adapters/codex.js。
- Behavior: id=dsh，runtimeRoot=.dsh，managedRoot=.dsh/spec-first，skillsRoot/workflowsRoot=.dsh/skills，instructionFile=AGENTS.md，supportsAgents=false，supportState=preview，所有专属 runtime lifecycle no-op。技能内容的运行时路径与 setup host pin 均指向 dsh。
- Scenarios: getSupportedPlatforms、display name、host flags、registry keys、runtime rewrite exclusions 和 init/clean state ownership 均包含 dsh。选中 DSH 初始化后只生成 `.dsh/spec-first` state 与 `.dsh/skills`，未选中时不生成 DSH state。

### U2. 扩展 Setup canonical host 与源快照边界

- Files: skills/spec-runtime-setup/scripts/lib/host-authority.cjs、registry.cjs、source-snapshot.cjs、setup-registry.json、setup-registry.schema.json、skills/spec-runtime-setup/SKILL.md、docs/contracts/verification/host-invocation-receipt.schema.json。
- Behavior: 将 dsh 纳入 canonical host、`.dsh/skills` surface 和生成态排除清单。Setup registry 增加 dsh host definition，保持 schema/host key/override 校验闭合。DSH 没有已确认的 MCP 写入目标时不添加虚构 target，保持 unsupported/degraded 诊断和零写入。
- Scenarios: MCP_SETUP_HOST=dsh 在加载 `.dsh/skills/spec-runtime-setup` 时能通过 surface binding，receipt 的 host enum 接受 dsh。未配置 DSH target 时检查路径只读且返回可解释状态。

### U3. 回归测试、文档和发布元数据

- Files: 现有宿主枚举、registry、init lifecycle、managed removal、runtime setup、source snapshot、README、docs/contracts/dual-host-governance/README.md、docs/catalog/runtime-capabilities.md、CHANGELOG.md 及新增 tests/unit/dsh-adapter.test.js。
- Behavior: 以动态枚举替换仍硬编码的十宿主集合，补 DSH 预览状态、安装命令、`.dsh/skills` 技能面和限制说明。能力目录从源重新生成，避免手工维护第二份清单。
- Scenarios: 聚焦单测覆盖 adapter 和 authority，集成测试覆盖 init --dsh、重复 init、组合 init、doctor、clean 与共享消费者保护。运行 typecheck、unit 目标集、smoke 和文档/入口门禁。

## Verification Contract

| Layer | Checks | Claim ceiling |
| --- | --- | --- |
| Structure | npm run typecheck、host registry/flag/adapter focused Jest、npm run lint:skill-entrypoints、npm run lint:workflow-entry-budget | 证明源码结构、枚举闭合和技能入口合同 |
| Behavior | DSH init/doctor/clean integration slice、Setup authority/source-snapshot focused tests、npm run test:mcp-setup | 证明本地 CLI 生命周期和 authority 语义，不证明 DSH 真机加载 |
| Packaging/docs | npm run build、npm run sync:instructions、runtime catalog generator/check、README and changelog format tests | 证明包内容和文档投射可重建 |
| Field outcome | DSH --version、真实会话入口和 MCP 调用 | 当前无授权实机证据，保持 not_run，不得升级为 confirmed |

## Risks and Limitations

- DSH developer preview 可能改变技能发现或指令加载细节。版本未实测前只声明源码投影和合同支持。
- DSH 的 MCP/插件配置面未从当前官方仓库确认，故首版不写入配置。若后续要支持该面，应另立计划并先补目标路径、归属和真实调用证据。
- 工作树已有与本任务无关的未提交改动。实施只触碰本计划列出的源文件和测试/文档，验证时使用当前工作树指纹区分既有改动。

## Definition of Done

- U1–U3 完成，dsh 在 canonical adapter registry、Setup authority、receipt schema、CLI lifecycle 和用户文档中闭合。
- 聚焦测试与类型、入口、打包检查通过，未修改 generated runtime mirrors。
- 返回结构化 verification evidence、工作树指纹和明确的 DSH 真机未运行限制。

## Closeout

- U1–U3 已完成。DSH adapter、canonical host/receipt/governance 枚举、CLI 生命周期、Setup authority、文档与回归测试已同步。
- 已执行并通过：`npm run typecheck`、`npm run test:unit`（271 suites / 3507 tests）、`npm run test:smoke`、`npm run test:mcp-setup`（35 suites / 796 tests）、`npm run test:integration`（18 passed / 2 skipped）、`npm run lint:skill-entrypoints`、`npm run lint:workflow-entry-budget`、`npm run sync:instructions`、`npm run docs:runtime-catalog`、`npm run build`、`npm run test:release:governance`，以及提交归档 JavaScript 语法检查。
- PR #66 的远端 `ai-dev-gate`、Skill Entrypoint Gate 和 npm install 矩阵通过。Windows Node 20/22 的 MCP setup job 仍失败于 6 个既有跨平台 suite（13 个测试），共同表现为 `C:\Users\RUNNER~1` 短路径触发 `host-config-path-escape`，该失败在 DSH 提交前一轮 CI 已复现，保留为独立的 Windows 路径兼容性残余，不纳入本次 DSH 范围。
- 未手改 generated runtime mirrors。验证以当前源码、CLI lifecycle、合同和本地测试为证据上限。
- DSH 真机版本与会话加载、Skill 调用、MCP 行为和模型现场收益均为 `not_run`。DSH MCP 配置目标未确认，因此未写入 DSH MCP 配置。
- tracker deferral authorization 未提供，未创建 `tracker-defer.md`，残余事项按 `no_sink` 处理。
