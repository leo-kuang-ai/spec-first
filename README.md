<div align="center">

# spec-first

**让 AI 编程从一次性对话走向可验证、可复用的工程交付。**

`spec-first` 是面向规格驱动开发（SDD）的 AI Coding Harness，把需求、计划、实现、审查、验证和工程知识连接起来。你可以在 Claude Code 里澄清需求，在 Codex 里继续实现，让评审者依据原始验收标准检查结果，让下一次开发复用已验证的经验。

**需求有依据，执行有边界，结果有证据，经验可复用。**

[![npm version](https://img.shields.io/npm/v/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![npm monthly downloads](https://img.shields.io/npm/dm/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![CI](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml/badge.svg?branch=master)](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml?query=branch%3Amaster)
[![node](https://img.shields.io/node/v/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/package.json)
[![license](https://img.shields.io/npm/l/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/LICENSE)
[![Website](https://img.shields.io/badge/website-spec--first.cn-blue)](https://spec-first.cn/)

[English](README.en.md) · [简体中文](README.md) · [快速开始](#快速开始) · [选用 Skill](#选择合适的-workflow) · [宿主支持](#宿主支持) · [在线文档](https://spec-first.cn/guide/getting-started)

</div>

> **和直接用宿主对话有什么区别？** 宿主提供模型、工具和执行权限；`spec-first` 补上三件宿主不会替项目长期维护的事：跨宿主可交接的规格与计划、用确定性脚本核验输入与交付边界、把验证过的解法按适用条件沉淀回仓库。

## 快速开始

准备好 Node.js `>=20.0.0`、npm、Git 和一个[支持的 AI 编程工具](#宿主支持)。下文把这些工具称为宿主。CLI 负责安装和维护，具体任务在宿主会话中执行。

### 1. 在终端安装并初始化

进入目标 Git 仓库根目录，运行下面两条命令。

```bash
npm install -g spec-first
spec-first quickstart
```

`quickstart` 检查 Node.js、Git 和已安装的宿主 CLI。只检测到一个宿主时会自动选中，其他情况下可以交互选择。核对目标目录、宿主和写入预览后再确认。初始化会生成受管文件，不会自动暂存或提交。

### 2. 在已有仓库里只读试用

重启所选宿主，在初始化输出的目录打开新会话。试试这条请求，或直接描述你的任务。

```text
使用 spec-plan，选一个现有功能，指出实现位置、关键约束和相关测试。
建议一项小改进，说明怎样验收。只在会话里回答，不改文件。
```

**怎样算跑通？** 打开回答中引用的源码和测试，核对它们是否对应同一功能。没有找到测试时，看回答是否指出验证缺口，并给出可操作的检查办法。

<details>
<summary>找不到入口，或提示缺少工具？</summary>

先确认新会话打开的是初始化时选中的项目。以 Codex 为例，在同一目录运行 `spec-first doctor --codex --verbose`。使用其他宿主时替换 `--codex`。若缺少受管文件，先用 `spec-first init --codex --dry-run` 查看范围，再决定是否执行 `spec-first init --codex` 并重启宿主。

只有当前任务缺少必需的 MCP 或辅助工具，或运行环境需要修复时，才在会话中请求 `spec-runtime-setup`。可选工具缺失时可说明限制后继续。多仓库、非 Git 目录和本地源码安装见[快速开始指南](docs/user-guide/01-快速开始.md)和[源码安装](docs/user-guide/06-本地源码安装.md)。

</details>

## 从 Prompt 到可信变更

[![观看约一分钟的中文介绍视频](docs/assets/readme/intro-video-poster.jpg)](https://spec-first.cn/)

以列表导出为例。假设用户能查看 120 条筛选结果，当前页只显示 20 条。导出的文件应该有多少行数据？先澄清这个决定，再安排实现。

```text
使用 spec-brainstorm 澄清 CSV 导出需求。谁能导出？导出当前页还是全部筛选结果？
区分已确认的需求和待决定的问题，给出验收示例。只讨论，不改文件。
```

假设你选择导出全部有权查看的匹配记录。在有此列表的项目里，按需要逐条发送下面的请求。只要方案时，拿到计划就可以停下。

```text
使用 spec-plan 为 CSV 导出制定实施计划。沿用现有查看权限，导出全部筛选结果。
根据代码列出改动位置、权限边界和验收用例。保存计划并返回路径，不改实现。
```

确认计划可执行后，把下文的 `<计划路径>` 换成实际路径。新会话也可以用它接手。若计划只记录了需求，先请 `spec-plan` 补齐实施方案。

```text
使用 spec-work 落实 <计划路径>。验证导出涵盖所有分页，且排除无权查看的数据。
报告改动、运行的检查和未验证项。只做本地修改，不提交。
```

在同一工作目录打开新会话，检查交付结果。

```text
使用 spec-code-review 对照 <计划路径> 只读审查本地未提交变更。
逐项核对验收条件，指出分页和权限测试覆盖了什么、还缺什么。不要修改文件。
```

已有明确工作项时可以直接从 `spec-work` 开始。更多示例见[首次工作流走查](docs/user-guide/09-首次工作流走查.md)。

### 选择交付范围

| 希望在哪里停下 | 如何提出请求 | 交付边界 |
|---|---|---|
| 方案评审 | 请 `spec-plan` 只给方案 | 明确设计取舍和验证办法，保留实施决定 |
| 本地验证 | 请 `spec-work` 实现并验证 | 查看本地差异和测试结果，提交与推送另行授权 |
| PR 和 CI | 明确选择 `spec-lfg` | 规划、实施、一次独立代码审查、最终复验、提交、推送、创建或更新 PR 并跟踪 CI。合并另需授权 |

单说“推送吧”时，启动 `spec-lfg` 前会先说明上述操作并请你确认。正式计划交付前要完成文档审查或说明缺口，本地实现按风险选择代码审查。

![从需求到实施、审查和经验沉淀的工作流](docs/assets/readme/spec-first-cli-workflow-demo.svg)

## 如何验证结果

即使文件恰好有 120 行数据，也可能漏掉一条可见记录，又混入一条受限记录。验收时要核对记录 ID 和访问权限。

**以下为示意，未实际运行。** 真实交付时，请对照当前代码版本、测试命令和日志核查每项结论。

| 验收要求 | 示例结果 | 证据 | 状态 |
|---|---|---|---|
| 导出全部筛选结果 | 导出的 ID 与 120 条可见记录逐一匹配 | 分页集成测试 | 已验证 |
| 遵循原有查看权限 | 额外加入的受限记录未导出 | 权限测试 | 已验证 |
| 空结果可以正常处理 | 仅输出表头 | 边界测试 | 已验证 |
| 大数据量导出性能 | 尚未执行压力测试 | 暂无 | 未验证 |

宿主提供模型、工具和权限。脚本记录命令、退出码和日志，模型解释证据覆盖了哪些行为，项目负责人决定是否验收。模型服务、外部工具及 PR 操作可能涉及数据外发，使用前核对配置和授权。

## 仓库会留下什么

| 位置 | 什么时候回来看 |
|---|---|
| `docs/ideation/`、`docs/brainstorms/` | 回看备选方向或 PRD 澄清过程 |
| `docs/plans/` | 找需求和实施计划。只有需求时先补齐实现方案 |
| `docs/tasks/` | 多人或跨会话执行时核对任务与原计划 |
| `docs/solutions/` | 复用以前解决过的问题，先检查适用条件 |
| `docs/validation/` | 查看项目保存的测试、审查或现场验证记录 |
| `.spec-first/workflows/` | 查找本地运行证据，默认由 Git 忽略 |

产物按任务生成。交给同事时，提供可访问的计划、相关代码版本和验证结果。仅分享本地日志路径，对方可能看不到文件。详见[产物目录](docs/user-guide/10-产物目录.md)。

遇到同类问题时，先检查已有经验的适用范围和失效条件。新解法经过验证且值得复用时，可用 `spec-compound` 保存到 `docs/solutions/`。

一次性问答可直接在宿主里完成。部署、生产运维和团队交付治理由现有系统负责。

## 选择合适的 Workflow

按这次希望拿到的结果选择入口。只想知道下一步时，可以问 `using-spec-first`。宿主支持的调用形式见[公开入口与 Skill 目录](docs/user-guide/24-公开入口与Skill目录.md)。

| 你现在需要什么 | 会话中点名的 Skill | 可以检查的结果 |
|---|---|---|
| 从零比较几个方向 | `spec-ideate` | 候选方向及取舍 |
| 把已有想法说清楚 | `spec-brainstorm` | 范围、成功标准、待决问题 |
| 为现有产品写需求或核对 PRD | `spec-prd` | 结合代码的需求变化与验收示例 |
| 讨论技术方案或准备实施 | `spec-plan` | 按请求交付讨论稿或可执行计划 |
| 把大计划拆给多人执行 | `spec-plan mode:tasks` | 从计划派生的可选任务包 |
| 实现明确的工作项 | `spec-work` | 本地改动、检查结果与剩余风险 |
| 排查报错、失败测试或回归 | `spec-debug` | 复现依据、根因及获授权的修复与复验 |
| 审查已有需求或计划 | `spec-doc-review` | 有出处的问题和修改建议 |
| 审查代码差异、分支或 PR | `spec-code-review` | 缺陷、影响和验证缺口，默认只读 |
| 处理已有 PR 评审意见 | `spec-resolve-pr-feedback` | 逐条判断与获授权的整改 |
| 一条龙规划、实现、审查到绿 PR | `spec-lfg` | 独立代码审查、提交推送、PR 与 CI 跟踪（需显式授权） |
| 保存已验证的解法 | `spec-compound` | 带来源、适用范围和失效条件的经验 |
| 更新过时或重复的经验 | `spec-compound mode:refresh` | 刷新、合并或退役的知识条目 |

<details>
<summary>更多场景 · Skill 维护、跨会话交接、原型与专项验证</summary>

| 场景 | Skill |
|---|---|
| 创建、迁移或校验项目 Skill 包 | `spec-write-skill` |
| 用真实任务优化已有 Skill 或 Agent Prompt，验证下游交付 | `spec-harden`，先试[只读诊断](docs/user-guide/25-spec-harden使用指南.md) |
| 安装、诊断或修复 MCP 与运行环境 | `spec-runtime-setup`，仅缺必需工具时按需运行 |
| 明确要求跨会话交接或恢复 | `spec-handoff`，恢复后由你选择下一步 |
| 解释概念或代码变更 | `spec-explain` |
| 保持行为不变，简化近期代码 | `spec-code-review mode:simplify` |
| 在浏览器里打磨界面或验证用户流程 | `spec-polish` 打磨界面，`spec-dogfood` 验证流程 |
| 在模拟器构建和验证 iOS 应用 | `spec-test-xcode`，需要 XcodeBuildMCP |
| 按指标优化，或围绕可检查的目标迭代 | `spec-optimize`、`autoresearch` |
| 制定产品路线、判断技术选型、试用交互原型 | `spec-strategy`、`spec-pov`、`spec-prototype` |
| 扫描反馈源、汇总产品信号、分析 Riffrec 反馈 | `spec-sweep`、`spec-product-pulse`、`spec-riffrec-feedback-analysis` |
| 为已交付功能起草推广文案 | `spec-promote`，发布另需授权 |

`spec-test-browser`、`spec-worktree` 和 `spec-git-landing` 是内部辅助 Skill，由工作流在授权范围内调用（新项目默认安装 `core` 包，可用 `spec-first init --packs web-ui,...` 或 `--all-packs` 按需启用领域包；选择会持久化到项目 `.spec-first/config.local.yaml` 的 `spec_first_packs`）。

</details>

## 宿主支持

| 宿主 | 启用方式与验证状态 | 初始化参数 |
|---|---|---|
| Claude Code | 默认安装（`init -y` 默认选中） | `--claude` |
| Codex | 默认安装（`init -y` 默认选中） | `--codex` |
| Kiro | 显式选择，通过 Skill 发现入口 | `--kiro` |
| Qoder | 显式选择，提供命令与 Skill | `--qoder` |
| Google Antigravity CLI (`agy`) | 预览（1.5.20 实测通过，[验证方法](docs/user-guide/01-快速开始.md#agy)） | `--agy` |
| Cursor | 仅生成预览（`generated_runtime_preview`） | `--cursor` |
| OpenCode | 仅生成预览（`generated_runtime_preview`） | `--opencode` |
| ZCode | 按需启用，预览支持 | `--zcode` |
| Pi | 按需启用，预览支持 | `--pi` |
| DeepSeek Harness (`dsh`) | 仅生成预览（项目级 `.dsh/skills/`，MCP 配置路径待确认） | `--dsh` |

`spec-first init -y` 未指定宿主时默认选择 Claude Code 和 Codex。交互式安装可多选。`generated_runtime_preview` 表示已验证生成受管文件，宿主能否发现并运行入口还需实际试用。详见[宿主能力目录](docs/catalog/runtime-capabilities.md)。

## CLI 参考

以下命令按需单独运行。宿主相关示例使用 Codex。

| 目的 | 终端命令 |
|---|---|
| 查看全部命令 | `spec-first --help` |
| 检查环境和受管文件 | `spec-first doctor`，脚本可加 `--json` |
| 预览指定宿主的写入范围 | `spec-first init --codex --dry-run` |
| 同时初始化两个宿主 | `spec-first init --claude --codex` |
| 查看已完成计划 | `spec-first plans audit --status completed --json` |
| 预览升级及刷新范围 | `spec-first update --dry-run` |
| 升级已确认的 npm 全局安装 | `spec-first update` |
| 预览清理范围 | `spec-first clean --codex --dry-run` |
| 移除当前项目中该宿主的受管文件 | `spec-first clean --codex` |

`update` 验证新版本后刷新当前目标已安装的宿主。插件通过宿主插件渠道更新。本地依赖、`npx`、开发链接及来源不明的安装只会收到指引。更新原副本后，用同一副本运行 `init` 并预览。`clean` 保留已安装的包和插件。

## 开发与贡献

在源码仓库安装依赖后，按改动范围选择检查。

```bash
npm run typecheck
npm run sync:instructions
npm run lint:skill-entrypoints
npm run lint:workflow-entry-budget
npm run test:unit
npm run test:smoke
npm run test:integration
npm run test:release
npm run build
```

`npm run build` 预览发布包。用 `npm pack --dry-run --loglevel=notice` 查看清单和校验摘要，`npm pack` 才会生成 `.tgz` 文件。

修改行为时，先改 `skills/`、`templates/` 或 `src/cli/` 下的源码。需要同步宿主时，用 `spec-first init` 重建受管副本。参阅[源码与运行时边界](docs/contracts/source-runtime-customization-boundary.md)、[项目角色契约](docs/methodology/结构化项目角色契约.md)、[验证记录](docs/contracts/verification/verification-run-summary.md)和[交付声明校验](docs/contracts/workflows/honest-closeout.md)。

[贡献指南](CONTRIBUTING.md) · [安全策略](SECURITY.md) · [版本记录](CHANGELOG.md) · [GitHub Issues](https://github.com/leo-kuang-ai/spec-first/issues) · [MIT 许可证](LICENSE)

## 相关文档

npm 安装包只包含部分文档。可访问[在线指南](https://spec-first.cn/guide/getting-started)或[仓库完整手册](https://github.com/leo-kuang-ai/spec-first/blob/master/docs/user-guide/README.md)。

- [用户手册](docs/user-guide/README.md) · [常见问题](docs/user-guide/04-常见问题.md) · [Skill 目录](docs/user-guide/24-公开入口与Skill目录.md) · [spec-harden 使用指南](docs/user-guide/25-spec-harden使用指南.md)
- [官网快速开始](https://spec-first.cn/guide/getting-started) · [安装指南](https://spec-first.cn/guide/installation) · [首次工作流走查](https://spec-first.cn/guide/first-workflow) · [故障排查](https://spec-first.cn/guide/troubleshooting)
- [什么是 spec-first](https://spec-first.cn/concepts/what-is-spec-first) · [工作流总览](https://spec-first.cn/concepts/workflow-overview) · [命令总览](https://spec-first.cn/guide/workflow-commands) · [命令行参考](https://spec-first.cn/guide/cli-reference)
