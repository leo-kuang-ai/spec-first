# Runtime Capability Catalog

> 本文件由 `scripts/generate-runtime-capability-catalog.js` 从 `src/cli/plugin.js`、`src/cli/contracts/dual-host-governance/skills-governance.json`、`docs/contracts/workflows/*.schema.json` 和当前 `skills/` source 资产派生生成。
> 它是只读 catalog，不是第二套 source of truth；修改 runtime 能力时应先改 source/governance，再重新生成本文件。

## Source Truth

| Source | 职责 |
|---|---|
| `src/cli/plugin.js` | 构建 plugin manifest、filtered asset set、runtime sync 与 drift 检查的实现真相源 |
| `src/cli/contracts/dual-host-governance/skills-governance.json` | workflow / standalone / internal skill 的 host delivery 治理真相源 |
| `templates/claude/commands/spec/*.md` | Unified `spec-*` workflow runtime source templates |
| `skills/*/SKILL.md` | workflow、standalone、agent-facing internal skill source |
| `skills/**/references/agents/`, `skills/**/references/personas/` | skill-local prompt assets；不再通过顶层 `agents/` 作为 runtime source |
| `docs/contracts/workflows/*.schema.json` | docs-side workflow artifact contracts；planned contract 不等于 runtime producer 已实现 |

## Summary

| 范围 | 当前值 |
|---|---|
| Bundled source skills | 32 |
| Bundled source agents | 0 |
| Bundled agent support files | 0 |
| Governance records by entry surface | internal_only: 3, standalone_skill: 15, workflow_command: 14 |
| Claude Code runtime delivery | 14 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| Codex runtime delivery | 0 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| Cursor runtime delivery | 0 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| Kiro runtime delivery | 0 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| Qoder runtime delivery | 14 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| OpenCode runtime delivery | 14 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| ZCode runtime delivery | 0 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| Pi runtime delivery | 0 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| Google Antigravity CLI runtime delivery | 0 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| DeepSeek Harness runtime delivery | 0 commands, 14 workflow skills, 15 standalone skills, 3 agent-facing internal skills, 0 agents, 0 agent support files |
| Cursor support status | generated_runtime_preview |
| Cursor loader evidence | degraded: local Cursor skill discovery/invocation is not verified on this machine; generated skills may not load |
| OpenCode support status | preview |
| OpenCode evidence claim | generated_runtime_preview |
| OpenCode loader evidence | degraded: generated command/skill projection is deterministic, but loader discovery and invocation remain unverified until the versioned host journey runs |
| Google Antigravity CLI support status | preview |
| Google Antigravity CLI evidence | project_instructions_skills_and_mcp_live_verified (1.5.20) |
| DeepSeek Harness support status | preview |
| DeepSeek Harness evidence | generated_runtime_preview |
| DeepSeek Harness loader evidence | degraded: DSH project skill discovery and invocation are not verified on this machine; generated skills may not load |
| Beta workflow entries | none |
| Workflow runtime contracts | 5 |
| Planned runtime contracts | 0 |

## Cursor Preview Status

Cursor is opt-in generated-runtime preview. `spec-first init --cursor` can generate deterministic `.cursor/skills/**` and `.cursor/spec-first/**` assets, but local Cursor skill discovery/invocation has not been confirmed on this machine, so generated skills may not load.

| Status | Meaning | Promotion boundary |
|---|---|---|
| `generated_runtime_preview` | Deterministic source-to-runtime projection and package evidence exist; loader/user journey evidence is degraded. | Current Cursor state. Do not include Cursor in `init -y` defaults or full host support wording. |
| `skill_first_loader_confirmed_preview` | A local or user-provided Cursor journey proves generated skills are discovered and one skill-first workflow can be explicitly invoked. | Requires U0 loader evidence before promotion. |
| `full_host_preview` | Cursor workflow support is proven for delegation-dependent reviewer/worker flows, or that parity is explicitly scoped out of the claim. | Reserved for follow-up work; P0 does not generate `.cursor/agents/**`. |

## OpenCode Preview Status

OpenCode is opt-in generated-runtime preview. `spec-first init --opencode` can generate deterministic `.opencode/commands/spec-*.md`, `.opencode/skills/**` and `.opencode/spec-first/**` assets while cleaning the retired `.opencode/commands/spec/` namespace, but loader discovery/invocation is not promoted without exact-version host evidence.

| Status | Meaning | Promotion boundary |
|---|---|---|
| `generated_runtime_preview` | Deterministic source-to-runtime projection and package evidence exist; native loader/user journey evidence is not yet confirmed. | Current OpenCode state. Keep `tested_versions=[]` and do not include OpenCode in `init -y` defaults. |
| `loader_confirmed_preview` | A versioned OpenCode journey proves command and skill discovery plus bounded invocation for the recorded version/config. | Requires checked-in U6 evidence with invalidation conditions; it does not imply worker primitive parity. |

## Public Workflows

所有支持宿主的用户可见 workflow 入口都统一写作 `spec-*`。宿主 runtime delivery 只影响生成文件位置，不改变用户启动口径。

| Workflow | Skill | Unified Entry | Beta | Description |
|---|---|---|---|---|
| brainstorm | spec-brainstorm | spec-brainstorm | no | Run the Spec-First brainstorm workflow |
| code-review | spec-code-review | spec-code-review | no | Run the Spec-First code review or simplification workflow |
| compound | spec-compound | spec-compound | no | Run the Spec-First knowledge capture or refresh workflow |
| debug | spec-debug | spec-debug | no | Run the Spec-First debug workflow |
| doc-review | spec-doc-review | spec-doc-review | no | Run the Spec-First document review workflow |
| dogfood | spec-dogfood | spec-dogfood | no | Run autonomous diff-scoped browser dogfood QA for a branch or PR |
| ideate | spec-ideate | spec-ideate | no | Run the Spec-First ideation workflow |
| optimize | spec-optimize | spec-optimize | no | Run metric-driven iterative optimization loops |
| plan | spec-plan | spec-plan | no | Run the Spec-First planning or derived task-pack workflow |
| polish | spec-polish | spec-polish | no | Start the dev server and iterate on browser-visible polish |
| prd | spec-prd | spec-prd | no | Run the Spec-First PRD requirements workflow |
| runtime-setup | spec-runtime-setup | spec-runtime-setup | no | Install, configure, verify, and refresh required harness runtime readiness facts for spec-first workflows |
| work | spec-work | spec-work | no | Run the Spec-First execution workflow |
| write-skill | spec-write-skill | spec-write-skill | no | Design and author project-owned Agent Skills, or validate packages read-only |

## Standalone Skills

Standalone skills 会安装为宿主可发现的 skills，不是 command-backed workflows。

| Skill | Claude Code Delivery | Codex Delivery | Cursor Delivery | Kiro Delivery | Qoder Delivery | OpenCode Delivery | ZCode Delivery | Pi Delivery | Google Antigravity CLI Delivery | DeepSeek Harness Delivery | Description |
|---|---|---|---|---|---|---|---|---|---|---|---|
| autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | standalone skill: autoresearch | Autonomous iteration, debugging, fixing, security, regression gating, and research loops against explicit metrics or goals. Supports classic metric loop, 13 subcommands, and orchestrator mode. Not for calibrated multi-arm statistical tuning (spec-optimize). |
| spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | standalone skill: spec-explain | Create a visual teaching artifact for a concept, diff, or recent work with optional Check Yourself prompts. Use when asked to teach deeply; not for brief Q&A, debugging, or status updates. |
| spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | standalone skill: spec-handoff | Create a durable cross-session handoff or resume from a selected continuity source. Use ONLY when explicitly asked to hand off or resume; never for in-session continuation or summaries. |
| spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | standalone skill: spec-harden | Audit, repair, or slim an existing Skill or agent prompt against real tasks using isolated probes, red-to-green defect checks, and deterministic sealing. Use for a read-only optimization plan, verified edits to existing prompt source, or model-upgrade rule ablation. Route new Skill authoring to spec-write-skill and product bug fixes to spec-debug. |
| spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | standalone skill: spec-lfg | Run the full hands-off pipeline from planning through a green PR. Use only when the current user explicitly requests spec-lfg or explicit landing approval; never infer authorization. |
| spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | standalone skill: spec-pov | Judge an external adoption choice, supplied doc direction, or candidate set against project evidence for a second opinion. Not for doc findings (spec-doc-review), explainers (spec-explain), or new ideas (spec-ideate). |
| spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | standalone skill: spec-product-pulse | Generate single-page, time-windowed product pulse reports from analytics, tracing, payments, and read-only DB signals into docs/pulse-reports/. Not for shipping status (spec-promote) or fixing bugs (spec-debug). |
| spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | standalone skill: spec-promote | Draft user-facing launch or promotion copy grounded in delivered repository evidence. Use for tweets/X, LinkedIn, email, changelog, or blog copy; draft-only, never posts, publishes, commits, or opens PRs. |
| spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | standalone skill: spec-prototype | Build a throwaway runnable prototype to resolve a behavior or visual question requiring human experience. Not for product discovery (spec-ideate/spec-brainstorm), routine polish, production code, or unattended runs. |
| spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | standalone skill: spec-resolve-pr-feedback | Evaluate and resolve existing PR review comments or threads. Not for starting a fresh diff/branch code review (use spec-code-review). |
| spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | standalone skill: spec-riffrec-feedback-analysis | Analyze explicit Riffrec captures (`riffrec-*.zip`, bundle, or labeled media/notes) for setup, transcripts, quick bug reports, or extensive brainstorm material. Not for generic audio/video transcription or meetings. |
| spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | standalone skill: spec-strategy | Create or update STRATEGY.md. Use when starting a product, changing direction or roadmap, or when spec-ideate, spec-brainstorm, or spec-plan need upstream product grounding. Not for PRDs or implementation plans. |
| spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | standalone skill: spec-sweep | Sweep configured feedback sources (Slack, GitHub Issues; experimental email) to acknowledge, analyze recordings, verify fixes, and emit a spec-lfg-ready plan; supports mode:headless. Not for fixing bugs directly (route to spec-debug). |
| spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | standalone skill: spec-test-xcode | Build and test iOS apps on simulator via XcodeBuildMCP after iOS changes or crashes; returns build, screen, log, and human-check evidence. Not for web checks or fixes. |
| using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | standalone skill: using-spec-first | Standalone entry governor for spec-first before substantial work or "what next?" routing into one public workflow, skill, CLI command, or Direct Lane. Not for active workflows, bounded workers, simple lookups, single-doc edits, or trivial changes. |

## Internal Skill Governance

Most `internal_only` governance records are source governance entries and are not copied into the user-facing runtime skill set. Current runtime delivery only installs agent-facing internal skills that subagents need directly.

| Category | Skills |
|---|---|
| Delivered agent-facing internal skills | spec-git-landing, spec-test-browser, spec-worktree |
| Governance-only internal records | none |

## Runtime Paths

| Host | Runtime surface | Generated path |
|---|---|---|
| Claude Code | `spec-*` workflow runtime files | `.claude/commands/spec-*.md` |
| Claude Code | standalone and agent-facing internal skills | `.claude/skills/` |
| Claude Code | workflow skill mirrors for command-backed workflows | `.claude/spec-first/workflows/` |
| Claude Code | agents | `.claude/agents/` |
| Codex | workflow, standalone, and agent-facing internal skills | `.agents/skills/` |
| Codex | agents | `.codex/agents/` |
| Cursor | workflow, standalone, and agent-facing internal skills | `.cursor/skills/` |
| Cursor | spec-first managed state | `.cursor/spec-first/` |
| Cursor | project MCP config surface | `.cursor/mcp.json` |
| Cursor | user MCP config surface | `~/.cursor/mcp.json` (requires `--user-scope` / `CURSOR_USER_SCOPE=1`) |
| Cursor | native rules advisory input | `.cursor/rules/**` (Cursor-owned; not generated by spec-first) |
| Cursor | native agents surface | `.cursor/agents/**` (not generated in P0 preview) |
| Kiro | workflow, standalone, and agent-facing internal skills | `.kiro/skills/` |
| Kiro | agents | `.kiro/agents/` |
| Kiro | spec-first managed state | `.kiro/spec-first/` |
| Kiro | MCP config surface | `.kiro/settings/mcp.json` / `~/.kiro/settings/mcp.json` |
| Kiro | native specs advisory input | `.kiro/specs/**` (Kiro-owned; not generated by spec-first) |
| Qoder | `spec-*` workflow runtime files | `.qoder/commands/spec-*.md` |
| Qoder | workflow, standalone, and agent-facing internal skills | `.qoder/skills/` |
| Qoder | agents | `.qoder/agents/` |
| Qoder | spec-first managed state | `.qoder/spec-first/` |
| Qoder | local MCP config surface | `.qoder/settings.local.json` |
| Qoder | user MCP config surface | `~/.qoder/settings.json` (requires `--user-scope` / `QODER_USER_SCOPE=1`) |
| Qoder | native rules advisory input | `.qoder/rules/**` (Qoder-owned; not generated by spec-first) |
| OpenCode | `spec-*` workflow runtime files | `.opencode/commands/spec-*.md` |
| OpenCode | workflow, standalone, and agent-facing internal skills | `.opencode/skills/` |
| OpenCode | spec-first managed state | `.opencode/spec-first/` |
| OpenCode | bundled agents | not generated while `supportsAgents=false` |
| OpenCode | project config surface | `opencode.json` / `opencode.jsonc` (host-local; U4/U6 own shape and precedence validation) |
| ZCode | workflow, standalone, and agent-facing internal skills | `.agents/skills/` (shared AGENTS.md-ecosystem root with Codex/Pi) |
| ZCode | spec-first managed state | `.zcode/spec-first/` |
| ZCode | MCP config surface | `.zcode/config.json` (`mcp.servers` container; hooks managed slice owned by `zcode-settings.js`) |
| Pi | workflow, standalone, and agent-facing internal skills | `.agents/skills/` (shared AGENTS.md-ecosystem root; project-level discovery requires `/trust`) |
| Pi | spec-first managed state | `.pi/spec-first/` |
| Pi | project MCP config surface | `.pi/mcp.json` (`mcpServers` container; consumed by `pi-mcp-extension`) |
| Pi | user MCP config surface | `~/.pi/agent/mcp.json` (requires `--user-scope`; server-level replacement merge in `pi-mcp-extension`) |
| Google Antigravity CLI | workflow and standalone skills | `.agents/skills/` (shared) |
| Google Antigravity CLI | spec-first managed state | `.agents/spec-first/agy/` |
| Google Antigravity CLI | project MCP config | `.agents/mcp_config.json` (`mcpServers`) |
| DeepSeek Harness | workflow and standalone skills | `.dsh/skills/` (native project skill root) |
| DeepSeek Harness | spec-first managed state | `.dsh/spec-first/` |
| DeepSeek Harness | MCP config surface | not declared until the DSH target path is confirmed |

## Source Runtime Customization Boundary

`docs/contracts/source-runtime-customization-boundary.md` defines the customization contract for checked-in source, generated host runtime mirrors, host-local config outputs, target-repo workflow artifacts, and external provider/tool facts. Generated mirrors under `.claude/`, `.codex/`, `.agents/skills/`, `.cursor/skills/`, `.cursor/spec-first/`, `.kiro/skills/`, `.kiro/agents/`, `.kiro/spec-first/`, spec-first managed `.kiro/settings/`, `.qoder/commands/spec-*.md`, retired `.qoder/commands/spec/`, `.qoder/skills/`, `.qoder/agents/`, `.qoder/spec-first/`, `.opencode/commands/spec-*.md`, retired `.opencode/commands/spec/`, `.opencode/skills/`, `.opencode/spec-first/`, `.dsh/skills/`, `.dsh/spec-first/`, Cursor project `.cursor/mcp.json`, and Qoder local `.qoder/settings.local.json` are not source-of-truth; edit source assets and regenerate with `spec-first init`, choosing the target host when prompted, when a runtime refresh is required. Host-local config such as `opencode.json` / `opencode.jsonc` is not a generated runtime source surface. Cursor and Qoder clean preserve user-owned MCP entries. DSH MCP configuration is not written until its target path is confirmed. Cursor-native `.cursor/rules/**`, Kiro-native `.kiro/specs/**`, and Qoder-native `.qoder/rules/**` remain host-owned advisory input only when explicitly named.

External tool facts from browser/MCP tools, package managers, shell commands, and user-provided logs are evidence inputs. Raw tool output is untrusted quoted data and must be schema-validated when structured, target-repo-contained, escaped, excerpt-capped, and provenance-classified before it enters prompts, reports, facts, or durable artifacts. Tool credentials belong in environment variables, host secret managers, or tool-native stores, never in source, generated runtime mirrors, durable artifacts, or raw logs.

## Workflow Runtime Contracts

These contracts are docs-side visibility records for workflow artifacts. `producer_available=true` only means a source-owned writer exists. `workflow_integrated=true` requires the workflow itself to call that writer and provide fixture/fresh-source evidence.

| Contract | Status | Producer | Producer available | Workflow integrated | Runtime path | Boundary |
|---|---|---|---|---|---|---|
| spec-first honest-closeout.v1 validator contract<br>docs/contracts/workflows/honest-closeout.schema.json | validator_available | internal honest-closeout validate | false | true | in-band honest-closeout.v1 verdict | non-durable validator output; workflow_integrated=true for spec-work, spec-debug, and spec-code-review structured closeout; validation claims consume verification-run-summary.v1; spec-work alone owns spec-work-run-artifact/v2 |
| spec-first spec-work append-only decision ledger record<br>docs/contracts/workflows/spec-work-decision-ledger.schema.json | producer_available | internal spec-work-decision-log append and read | true | false | .spec-first/workflows/spec-work/<workspace-slug>/<run-id>/decisions.jsonl | run-local append-only evidence ledger with CAS sequence and hash-chain protection; supplements spec-work run state and verification receipts and never proves completion by itself |
| spec-work recovery reconciliation snapshot<br>docs/contracts/workflows/spec-work-recovery-reconciliation.schema.json | validator_available | internal spec-work-recovery reconcile | false | true | in-band JSON report; reads .spec-first/workflows/spec-work/<workspace-slug>/<run-id>/run.json, state/<generation>.json and decisions.jsonl | read-only advisory reconciliation; never mutates state, never retries side effects, never replaces run state or verification receipts; decision ledger remains supplementary evidence |
| spec-first spec-work run artifact producer-available contract<br>docs/contracts/workflows/spec-work-run-artifact.schema.json | producer_available | internal spec-work-run-artifact write | true | true | .spec-first/workflows/spec-work/<workspace-slug>/<run-id>/run.json | source-owned write-side producer; spec-work-run-artifact/v2 is owned by spec-work only; same workspace/run-id artifacts are immutable and return artifact-already-exists instead of overwriting; workflow_integrated true only when spec-work closeout calls the producer with durable evidence trigger reason_code |
| spec-work append-only run state snapshot<br>docs/contracts/workflows/spec-work-run-state.schema.json |  |  | false | false |  |  |

## Quality Gate Evidence

The AI development gate runs a focused set of current workflow/runtime contract tests. The checked-in test inventory is fail-fast: an active test path must exist instead of being silently skipped.

| Command | Artifact | Gate behavior | Boundary |
|---|---|---|---|
| `npm run test:ai-dev:gate` | `.spec-first/workflows/quality-gates/ai-dev-quality-gate/ai-dev-quality-gate-result.json` | Runs the declared focused workflow/runtime contract suite and fails when a suite fails or an active path is missing. | Deterministic contract evidence only; it does not run LLM workflows or judge semantic output quality. |

## Release Package Evidence

Release package evidence is deterministic package-content proof for maintainers and release reviewers. It does not claim an isolated installation smoke or decide whether a release should ship.

| Command | Artifacts | Evidence | Boundary |
|---|---|---|---|
| `npm run build` | `npm pack --dry-run` output | Verifies the current package can be packed and exposes the files npm would publish. | Package-content evidence only; no isolated install, global shim, cross-platform matrix, or user-journey proof. |

## Readiness Meaning

Runtime delivery describes what commands, skills, and agents were generated. It does not mean MCP helpers or external tools are ready. Downstream workflows should read the layer-specific artifacts below instead of treating one pass/fail value as global readiness.

| Layer | Entry | Canonical artifacts | Means | Does not mean |
|---|---|---|---|---|
| CLI/runtime health | `spec-first doctor` | doctor text/JSON report | Node/Git/package checks, generated host runtime assets, workflow surface, and stale verification evidence were inspected. | MCP/helper setup is complete or any external tool evidence is available. |
| Harness setup | `spec-runtime-setup` | `.spec-first/config/tool-facts.json`, `.spec-first/config/runtime-capabilities.json` | Required MCP/helper runtime facts were prepared. | Any external tool result is semantically relevant; the LLM still decides how to use direct evidence. |

## Maintenance Contract

- 不手改 `.claude/`、`.codex/`、`.agents/skills/`、`.cursor/skills/`、`.cursor/spec-first/`、`.kiro/skills/`、`.kiro/agents/`、`.kiro/spec-first/`、spec-first managed `.kiro/settings/`、`.qoder/commands/spec-*.md`、retired `.qoder/commands/spec/`、`.qoder/skills/`、`.qoder/agents/`、`.qoder/spec-first/`、`.opencode/commands/spec-*.md`、retired `.opencode/commands/spec/`、`.opencode/skills/`、`.opencode/spec-first/`、`.dsh/skills/`、`.dsh/spec-first/`、`.cursor/mcp.json` 或 `.qoder/settings.local.json` 作为 source fix；需要刷新 runtime 时运行 `spec-first init` 并按引导选择目标宿主。`opencode.json` / `opencode.jsonc`、`.cursor/mcp.json` 和 `.qoder/settings.local.json` 是 host-local config output，不是 runtime source；DSH MCP 配置路径未确认，Runtime Setup 不写入 DSH MCP 配置；clean 必须保留冲突或用户维护 entry。`.cursor/rules/**`、`.kiro/specs/**` 和 `.qoder/rules/**` 是 host-native advisory input，不是 spec-first generated mirror。
- 不在本 catalog 中手写能力数量；能力数量必须由 generator 从 source/governance 推导。
- Workflow runtime contracts 必须由 `docs/contracts/workflows/*.schema.json` 的 `x-spec-first-*` metadata 派生；不能在 catalog 手写 planned/producer/integrated 状态。
- 新增、删除或改变 host delivery 时，同步更新 governance/source，运行 `npm run docs:runtime-catalog`，再运行 targeted governance tests。
- 该 catalog 只描述 delivery surface，不判断某个 MCP/helper 当前是否 ready；setup readiness 由 `spec-runtime-setup` 产物表达。
