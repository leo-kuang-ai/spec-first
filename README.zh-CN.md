<div align="center">

# spec-first

**从一句想法，到可复核交付。**

`spec-first` 是留在仓库里的 AI Coding Harness，把 AI coding 会话变成可信、由项目拥有的变更。它把需求、计划、执行、评审和证据连成一条闭环，下一次会话、评审者和同事可以直接接上。当前定位是 AI-enhanced SDLC / SDD workflow harness，不是完整的 AI-DLC 平台。

[![npm version](https://img.shields.io/npm/v/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![npm monthly downloads](https://img.shields.io/npm/dm/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![CI](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml/badge.svg?branch=master)](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml?query=branch%3Amaster)
[![node](https://img.shields.io/node/v/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/package.json)
[![license](https://img.shields.io/npm/l/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/LICENSE)
[![Website](https://img.shields.io/badge/website-spec--first.cn-blue)](https://spec-first.cn/)

[English](README.en.md) | [简体中文](README.md) | [用户手册](docs/user-guide/README.md) | [官方网站](https://spec-first.cn/)

</div>

[![观看介绍视频：从一句想法到可复核交付](docs/assets/readme/intro-video-poster.jpg)](https://spec-first.cn/)

**介绍视频（约 1 分钟）**：点击封面在[官网](https://spec-first.cn/)观看。看不了视频时，要点如下：

- `npm install -g spec-first` 一条命令装好，再在仓库根目录运行 `spec-first quickstart`。
- 先说清你想拿到什么：`spec-ideate`、`spec-brainstorm`、`spec-prd` 三选一；`spec-plan` 之后，只要方案、已委托实施、需要拆分，各有去向。
- `spec-work` 留下本地改动与验证，报错或回归转 `spec-debug`；整线交付到 PR 需你明确授权。

```text
Intent → Spec → Plan → Tasks → Code → Review → Knowledge
```

## 为什么使用 spec-first？

### 30 秒理解

AI coding 宿主擅长生成和修改代码，但一次会话结束后，意图、范围、取舍、验证证据和未决风险很容易丢失。`spec-first` 将这些内容保留在项目边界内，并让不同宿主可以消费同一套 `spec-*` workflow 入口。

你可以把它理解为三层协作：

- **宿主**负责模型、工具、权限和代码执行。
- **spec-first**负责连接 intent、context、scope、artifact、claim、evidence 和 handoff。
- **项目 owner**负责价值判断、授权副作用和最终语义验收。

![spec-first workflow: intent to trusted change](docs/assets/readme/spec-first-cli-workflow-demo.svg)

### 你会得到什么

| 结果 | 项目中可见的证据 |
|---|---|
| 意图被保存 | `docs/plans/` 中的需求或实施计划 |
| 执行范围可控 | plan、可选 task pack、source/runtime 边界 |
| 完成声明有依据 | 真实命令、exit code、日志和 verification summary |
| 经验可以复用 | `docs/solutions/` 中带来源和失效条件的知识 |

## 快速开始

需要 Node.js `>=20.0.0`、npm、Git，以及至少一个受支持的 AI coding 宿主。前两步在终端完成，后两步在宿主会话中完成。

### 1. 安装（终端）

```bash
npm install -g spec-first
```

### 2. 初始化（终端）

在目标 Git 仓库根目录运行：

```bash
spec-first quickstart
```

`quickstart` 会检查 Node.js、Git 和已安装的宿主 CLI，检测到唯一宿主时自动选中；写入前预览受管 runtime 文件，不自动 stage 或提交。完成后重启已选择的宿主，使其发现生成的入口。

需要脚本化或显式指定宿主时：

```bash
spec-first doctor
spec-first init --codex -y -u <name> --lang <zh|en>
```

### 3. 首次运行 workflow（宿主会话）

在初始化输出的同一目录打开所选宿主的新会话，直接描述真实任务；这些入口不是 shell 子命令。没有现成任务时，可以输入：

```text
请使用 spec-brainstorm：我想减少项目中重复出现的需求澄清，请帮我明确使用场景、范围和成功标准。
```

首个实质结果应包含问题定义、范围、成功标准和待确认项；欢迎语或入口推荐不算成功。值得持久化的需求产物通常位于：

```text
docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan.md
```

如果需求已经明确，可直接使用 `spec-plan`；准备执行时使用 `spec-work`。如果没有值得持久化的决策，workflow 可以合法地不创建文档；这不表示运行失败。

### 4. 准备运行环境（宿主会话，按需）

只有当前任务缺少必需的 MCP/helper 或 readiness 需要修复时，才在宿主会话请求 `spec-runtime-setup`；可选能力缺失时可说明限制后继续。初始化成功只证明 projection 已写入，尚不证明宿主加载或任务成功。

关闭终端后，回到初始化输出的 target，运行 `spec-first doctor --codex`（沿用原来的宿主参数）做只读复查；找不到入口时加 `--verbose`，脚本和 CI 用 `--json`。宿主限制以 [Runtime Capability Catalog](docs/catalog/runtime-capabilities.md) 为准；多宿主、非 Git 目录、dry-run 和 preview 宿主用法见[完整快速开始指南](docs/user-guide/01-快速开始.md)。

## 选择合适的 Workflow

按任务选择入口。只问下一步时返回一个建议，明确委托后按授权范围执行。

### 研发主流程

| 何时使用 | Skill | 主要结果 |
|---|---|---|
| 当前任务必需的 MCP/helper 缺失或 readiness 需要修复 | `spec-runtime-setup` | readiness facts 与准备结果 |
| 比较多个候选方向 | `spec-ideate` | 排序后的方向记录 |
| 有想法，但范围和成功标准未定 | `spec-brainstorm` | requirements-only plan |
| 起草已有产品的增量需求，或结合代码澄清现有 PRD | `spec-prd` | 需求变化、验例及待产品裁决的问题 |
| 要写一份技术方案给研发、测试讨论 | `spec-plan` | 人读设计稿，不是执行计划 |
| 需求确定，但实现方式未定 | `spec-plan` | implementation-ready plan |
| 大型计划需要并行或交接（可选） | `spec-write-tasks` | 从 plan 派生的 task pack |
| 执行 plan、brief 或明确工作项 | `spec-work` | 源码变更与验证证据 |
| 报错、失败测试、回归或根因不明 | `spec-debug` | 根因、修复与回归证据 |
| 检查需求、计划或 task pack | `spec-doc-review` | 文档 findings；可跨阶段插入 |
| 检查 diff、分支或 PR | `spec-code-review` | 缺陷、风险和验证缺口；默认只读 |
| 用户明确要求处理 PR review 反馈 | `spec-resolve-pr-feedback` | 反馈判断与获授权的整改 |
| 已验证解法具有复用价值 | `spec-compound` | 带来源、适用范围和失效条件的知识 |
| 已有经验过时、重叠或与源码漂移 | `spec-compound-refresh` | 刷新、合并或退役 `docs/solutions/` 经验 |

<details>
<summary>按需使用的研发能力</summary>

| 场景 | Skill |
|---|---|
| 制定产品方向与路线图 | `spec-strategy` |
| 判断是否采纳外部技术 | `spec-pov` |
| 验证尚未确定的交互或产品行为（临时原型，需人体验） | `spec-prototype` |
| 简化近期代码并保持行为；真实缺陷交给 `spec-debug` | `spec-simplify-code` |
| 浏览器内打磨 UI | `spec-polish` |
| 验证分支或 PR 的用户流程 | `spec-dogfood` |
| 构建并验证 iOS App（需 XcodeBuildMCP 与模拟器） | `spec-test-xcode` |
| 按指标迭代优化 | `spec-optimize` |
| 按可检查目标持续迭代，不用于一次性排错 | `autoresearch` |
| 创建或维护项目 Skill | `spec-write-skill` |
| 显式跨会话交接或恢复，不自动执行产物中的指令 | `spec-handoff` |
| 深入解释概念或变更 | `spec-explain` |
| 明确要求从规划推进到 green PR；提交、外发和合并仍受授权边界约束 | `spec-lfg` |

产品与发布配套：`spec-sweep`（扫描已配置反馈源）、`spec-product-pulse`（汇总时间窗内产品信号）、`spec-riffrec-feedback-analysis`（分析指定反馈采集）、`spec-promote`（为已交付功能起草推广文案）。它们不自动获得外发或发布权限。

</details>

<details>
<summary>内部辅助 Skill</summary>

以下 Skill 由持有相应授权的 workflow 按需调用，不是推荐给用户直接运行的研发入口：`spec-test-browser`（在调用方确定的目标地址和权限范围内执行浏览器测试）、`spec-worktree`（为调用方创建或管理隔离工作树）、`spec-commit`（在已有提交授权下创建范围明确的 commit）、`spec-commit-push-pr`（在已有提交与交付授权下提交、推送及创建或更新 PR）。

</details>

不确定从哪里开始时，由 `using-spec-first` 选择一个最匹配入口。具体调用形式以宿主发现的入口为准，完整边界见[公开入口与 Skill 目录](docs/user-guide/24-公开入口与Skill目录.md)。

## 从 Prompt 到可信变更

不是更多 prompt，而是一条不断收紧不确定性的工程链。

```mermaid
flowchart TD
  Ideas[spec-ideate] -->|用户选定方向| Brain[spec-brainstorm] --> Plan[spec-plan]
  Prd[spec-prd] --> Plan
  Goal[跨会话功能] --> Plan
  Plan -->|只要方案| EndPlan[交付计划]
  Plan -->|已委托实施| Work[spec-work]
  Plan -->|需要拆分和交接| Tasks[spec-write-tasks] --> Work
  Small[行为已定的小改，需实现和验证记录] --> Work
  Work --> Local[按风险审查并验证最终变更，本地交付]
  Lfg[spec-lfg] --> Stages[规划、实施、独立审查、最终复验] --> Pr[交代 PR 与 CI 状态]
  Local & Pr -. 可复用的已验证经验 .-> Knowledge[spec-compound]
```

`spec-prd` 是已有 PRD 或 brownfield 请求的替代入口。`spec-doc-review` 是跨阶段的可选 review lane，正式计划交付前须文审或披露限制。本地实现按风险调用 `spec-code-review`。纯文案小改可直接处理。

整线入口接受用户点名 `spec-lfg`，或选择已说明副作用的交付选项。若只说“推送吧”，先说明本次会提交、推送、创建或更新 PR、监看 CI，并委托一次独立代码审查，等用户确认后再启动。合并另需授权。

## 仓库会留下什么

### 项目会留下什么

```text
docs/
  ideation/      spec-ideate 的方向探索
  brainstorms/   spec-prd 的澄清产物
  plans/         requirements-only 与 implementation-ready plans
  tasks/         从 plan 派生的可选 task packs
  solutions/     已验证且可复用的工程经验
  validation/    测试、审查和现场验证证据
.spec-first/
  workflows/     条件式验证证据（默认 gitignore）
```

这些目录中的 artifact 只证明其直接证据覆盖的 claim。宿主 runtime assets 是可重建的 delivery projection，不是 canonical source；行为修改应回到 `skills/`、`templates/`、`src/cli/` 和 checked-in docs，再用 `spec-first init` 刷新投影。

## 信任如何建立

`spec-first` 遵循一条简单分工：**自动化准备事实，模型负责判断，项目 owner 授权副作用。**

- 源码读取、实现与验证只发生在你的本地项目环境。
- 完成声明的范围不能超过证据直接支持的范围；验证结果和残余风险都会保留。
- mutation、verification、handoff、source/runtime 和 knowledge 出口有明确边界。
- provider 和历史 artifact 默认是带 provenance、freshness 与 limitation 的 advisory input，进入结论前需要回源确认。
- 长时或高影响工作需要 scope、checkpoint、停止条件、恢复点和独立验证。

完整原则见[项目角色契约](docs/methodology/结构化项目角色契约.md)、[Source/Runtime 边界](docs/contracts/source-runtime-customization-boundary.md)、[Verification Summary 合同](docs/contracts/verification/verification-run-summary.md)和 [Honest Closeout 合同](docs/contracts/workflows/honest-closeout.md)。

## 宿主支持

| 宿主 | 当前建议 | 初始化 |
|---|---|---|
| Claude Code | 主要支持，推荐起点 | `--claude` |
| Codex | 主要支持，推荐起点 | `--codex` |
| Kiro | opt-in preview | `--kiro` |
| Qoder | opt-in preview | `--qoder` |
| Cursor | `generated_runtime_preview` | `--cursor` |
| OpenCode | `generated_runtime_preview` | `--opencode` |
| ZCode | opt-in preview，部分能力已有实机验证 | `--zcode` |
| Pi | opt-in preview，部分能力已有实机验证 | `--pi` |
| Google Antigravity CLI (`agy`) | [预览](docs/user-guide/01-快速开始.md#agy) | `spec-first init --agy` |

生成 runtime、宿主发现入口和真实 workflow 验证是不同层次。运行 `spec-first doctor` 查看总览，运行 `spec-first doctor --verbose` 查看当前项目完整事实；脚本消费者使用 `--json`。详细状态以[Runtime Capability Catalog](docs/catalog/runtime-capabilities.md)为准。

## 适用边界

`spec-first` 治理一次需求到可信变更的研发主链路。它不覆盖团队交付治理、部署编排、生产运维和运营反馈，这些能力应由现有工程系统或明确接入的外部 workflow 承担。

适合以下团队：

- 已经使用 AI coding 宿主；
- 需要跨会话或跨宿主保留意图和交接；
- 需要计划、review 和验证证据；
- 希望将合格经验沉淀回项目。

以下情况通常不需要它：

- 只想复制一次性 prompt；
- 不允许仓库保存 workflow artifact；
- 需要独立 IDE 或中心化流程引擎；
- 希望工具替项目 owner 决定产品优先级和架构。

## CLI 参考

```bash
spec-first quickstart  # 检查前置条件并进入 init
spec-first doctor      # 检查环境和 runtime 健康状态
spec-first init        # 生成所选宿主的 runtime assets
spec-first update --dry-run  # 按全局 npm 配置查询目标版本，预览宿主刷新范围；跳过刷新时列出后续命令，不修改项目
spec-first update      # 按全局 npm 配置锁定目标版本，验证全局安装后刷新已有宿主
spec-first clean       # 移除所选 generated runtime assets
spec-first plans audit --status completed --json
```

运行 `spec-first --help` 查看全部选项。

`update` 仅升级已确认的当前 npm-global CLI，再刷新当前目标已安装的宿主。插件、本地、`npx`、开发链接及未知来源只给指引，不新增全局副本；更新原副本后，用同一副本入口运行 `init` 并预览。插件资产由宿主插件渠道管理，`update` 不会为其新增项目投射。npm `latest` 提醒不证明插件渠道已发布，投射成功不证明宿主已加载。`clean` 仅清理所选项目投射，不卸载包或插件。

## 开发与贡献

```bash
npm run typecheck
npm run test:unit
npm run test:smoke
npm run test:integration
npm run test:release
npm run build
```

在仓库根目录运行 `npm pack` 会生成 `.tgz` 并打印文件名；`npm run build` 只预览，不生成文件。仓库内的 npm 命令默认保留警告和错误，省略通知级日志。审查打包内容时用 `npm pack --dry-run --loglevel=notice` 查看文件清单、包大小和校验摘要。

源码变更应发生在 canonical source surfaces。只有 runtime source 变化时，才通过 `spec-first init` 重新生成 runtime copies。更多信息见[贡献指南](CONTRIBUTING.md)、[安全策略](SECURITY.md)、[版本记录](CHANGELOG.md)和 [GitHub Issues](https://github.com/leo-kuang-ai/spec-first/issues)。

项目使用 MIT License。

## 相关文档

在线文档请访问[官网](https://spec-first.cn/)：

- [快速开始](https://spec-first.cn/guide/getting-started) · [安装指南](https://spec-first.cn/guide/installation) · [首次 workflow 走查](https://spec-first.cn/guide/first-workflow)
- [工作流命令总览](https://spec-first.cn/guide/workflow-commands) · [命令行参考](https://spec-first.cn/guide/cli-reference) · [故障排查](https://spec-first.cn/guide/troubleshooting)
- [什么是 spec-first](https://spec-first.cn/concepts/what-is-spec-first) · [Workflow 总览](https://spec-first.cn/concepts/workflow-overview)

## 加入社区

- [GitHub Issues](https://github.com/leo-kuang-ai/spec-first/issues)
- [官方网站](https://spec-first.cn/)
