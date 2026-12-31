# Source / Runtime / Provider Customization Boundary

This contract explains where spec-first behavior should be customized, what is generated runtime, and how external-tool evidence can be consumed safely.

It is part of the Governance Harness described in `docs/contracts/ai-coding-harness.md`: source owns behavior, generated runtime mirrors deliver behavior, and providers supply evidence rather than semantic authority.

## Source Of Truth

Edit checked-in source assets when changing spec-first behavior:

- `skills/`
- `agents/`
- `templates/`
- `src/cli/`
- `src/cli/contracts/**`
- `docs/`
- `README.md`
- `README.en.md`
- `README.zh-CN.md`
- `AGENTS.md`
- `CLAUDE.md`
- `CHANGELOG.md`

`AGENTS.md` and `CLAUDE.md` are checked-in host entry documents. Their spec-first managed blocks are source slices governed by generators; they are not the same thing as generated runtime mirrors.

## Generated Runtime Mirrors

Do not hand-edit these paths as source fixes:

- spec-first generated `.claude/commands/spec*`, `.claude/skills/spec-*`, `.claude/skills/using-spec-first`, `.claude/spec-first/`, `.claude/agents/spec-*`, and fixed spec-first hooks
- spec-first generated `.codex/commands/spec*`, `.codex/skills/spec-*`, `.codex/skills/using-spec-first`, `.codex/spec-first/`, `.codex/agents/spec-*`, and fixed spec-first hooks
- `.agents/skills/spec-*/` and `.agents/skills/using-spec-first/`; `.agents/skills/source-command-spec-*/` is historical compatibility output with no current generator, so current init/clean must not infer ownership from that prefix without an exact state entry or explicit legacy allowlist item
- `.cursor/skills/spec-*/` and `.cursor/skills/using-spec-first/`
- `.cursor/spec-first/`
- `.cursor/rules/spec-first.mdc` (generated host-native pointer)
- `.cursor/mcp.json` (host-local MCP config output; not source truth, and not removed by `spec-first clean --cursor`)
- `.kiro/skills/spec-*/` and `.kiro/skills/using-spec-first/`
- `.kiro/agents/spec-*`
- `.kiro/spec-first/`
- `.kiro/steering/spec-first.md` (generated host-native pointer)
- spec-first managed `.kiro/settings/`
- `.qoder/commands/spec-*.md`
- `.qoder/commands/spec/` (retired legacy namespace；cleanup 只处理显式历史文件并保留未知 sibling)
- `.qoder/skills/spec-*/` and `.qoder/skills/using-spec-first/`
- `.qoder/agents/spec-*`
- `.qoder/spec-first/`
- `.qoder/rules/spec-first.md` (generated host-native pointer)
- spec-first managed `.qoder/hooks/session-start`
- spec-first managed `.qoder/hooks/prd-prewrite-guard`
- spec-first managed `.qoder/hooks/prd-readiness-guard`
- `.qoder/settings.local.json` (host-local MCP config output; not source truth, and not removed by `spec-first clean --qoder`)
- `.opencode/commands/spec-*.md`
- `.opencode/commands/spec/` (retired legacy namespace；cleanup 只处理显式历史文件并保留未知 sibling)
- `.opencode/skills/spec-*/` and `.opencode/skills/using-spec-first/`
- `.opencode/spec-first/`
- `.dsh/skills/spec-*/` and `.dsh/skills/using-spec-first/`
- `.dsh/spec-first/`

These are generated host runtime mirrors or host-local config outputs that must not be hand-edited as source fixes. Change the source asset first, then run:

```bash
spec-first init
```

Choose the target host when prompted. Run it once per host when Claude Code, Codex, Cursor, Kiro, Qoder, or OpenCode runtime mirrors need to be refreshed.
Choose Cursor explicitly when refreshing Cursor generated-runtime preview assets; Cursor loader discovery/invocation remains degraded until local loader evidence is recorded.
Choose OpenCode explicitly with `spec-first init --opencode`; it is not part of the `init -y` default host set. OpenCode command/skill loading remains `generated_runtime_preview` until a version-matched real-host journey records loader evidence.
Choose DeepSeek Harness explicitly with `spec-first init --dsh`; it is not part of the `init -y` default host set. DSH skill loading remains `generated_runtime_preview` until a version-matched real-host journey records loader evidence. DSH MCP configuration is intentionally not written until its target path is confirmed.

In target repositories, host roots remain mixed-ownership surfaces. Runtime mirrors generated for the hosts selected in the current `init` run stay Git-visible and are committed with the target project by default as checked-in delivery projections. Generated project runtime must remain location-independent: it must not bake the creator's project root, spec-first installation path, Node executable path, credentials, or other machine-local facts into checked-in hook/config projection. Team-authored skills, agents, rules, and portable project configuration remain user-owned and may also be committed when the team chooses to share them. `init` must not blanket-ignore host roots, infer deletion ownership from a `spec-*` prefix, or mutate Git index membership. Exact managed-state entries, exact managed-slice identity, and explicit legacy allowlist items are the only removal authorities. None of these target-repo projections become source for spec-first package behavior, and the spec-first source repository continues to treat its own generated runtime mirrors as non-source through source-checkout-only ignore rules outside the target managed block.

Use `spec-first doctor --claude|--codex|--cursor|--kiro|--qoder|--opencode|--zcode|--pi|--agy|--dsh` to inspect runtime drift. A drift report is evidence that source and runtime may need reconciliation; it is not permission to patch the mirror directly. `doctor --cursor`, `doctor --opencode`, and `doctor --dsh` report generated-runtime preview posture and do not prove that the host can discover or invoke generated skills or commands.

Kiro native `.kiro/specs/**` is Kiro-owned. It can be consumed as advisory input only when explicitly named; it is not generated by spec-first and is not a spec-first source-of-truth path.

Cursor native `.cursor/rules/**`, `.cursor/agents/**`, and unknown `.cursor/**` files are Cursor-owned or user-owned. They can be consumed as advisory input only when explicitly named; they are not generated by spec-first P0 and are not spec-first source-of-truth paths.

Qoder native `.qoder/rules/**`, `.qoder/settings.json`, and `.qoder/hooks/**` are Qoder-owned or user-owned. They can be consumed as advisory input only when explicitly named; they are not spec-first source-of-truth paths. The only spec-first managed Qoder hook surface is the explicit managed slice: `.qoder/settings.json` hook entries/groups that match spec-first managed hook commands, plus `.qoder/hooks/session-start`, `.qoder/hooks/prd-prewrite-guard`, and `.qoder/hooks/prd-readiness-guard`. `spec-first clean --qoder` must remove only those managed hook entries/files and preserve all user hooks/settings.

OpenCode native `.opencode/agents/**`, unknown `.opencode/**`, and non-managed fields in project `opencode.json` / `opencode.jsonc` are OpenCode-owned or user-owned. Runtime Setup targets project `opencode.json` by default and may target `${XDG_CONFIG_HOME}/opencode/opencode.json` only with explicit user scope. A higher-precedence JSONC sibling blocks JSON mutation. Setup and uninstall may change only exact managed MCP and permission entries that still match the expected value; unrelated fields, conflicting rules, and user-owned files must be preserved.

## Workflow Artifacts

Target-repo workflow artifacts are local evidence, not source of behavior:

- `docs/brainstorms/`
- `docs/plans/`
- `docs/tasks/`
- `docs/validation/`
- `docs/solutions/`
- `.spec-first/workflows/`
- `.spec-first/app-audit/`

Artifacts may be read by downstream workflows, reviews, and humans. They do not override source contracts in `skills/`, `agents/`, `templates/`, `src/cli/`, or `docs/contracts/**`.

## Provider And Tool Facts

ast-grep, browser tools, MCP tools, package managers, shell commands, and other external tools provide evidence, capabilities, logs, and readiness facts. They do not own semantic authority.

Scripts and tools may prepare:

- `reason_code`
- artifact paths
- exit codes
- schema validation results
- readiness and freshness status
- bounded excerpts
- raw log references

The LLM decides:

- product scope
- architecture tradeoffs
- workflow recommendation
- review conclusion
- whether degraded evidence is enough for the current task

Advisory facts are not confirmed truth.

### Worker Dispatch Ownership Boundary

Worker behavior is project-owned at the semantic layer and host-owned at the execution layer:

- canonical `skills/**` own dispatch intent, the bounded task packet, six independent authorization surfaces, mutation scope/ref, output contract, stop condition, fallback, and claim limit;
- the active host session tool registry/schema owns primitive identity, arguments, and availability-to-attempt, and enters the workflow only as allowlisted, redacted, length-bounded `provider_untrusted` quoted evidence after dispatch authorization exists;
- the live call response plus caller-observed pre/post state own permission, capacity, context/workspace isolation, model override, parallelism, output validity, and actual mutation outcome;
- dated journey evidence owns only its exact host/tool/spec-first version claim, limitations, freshness, and invalidation conditions.

Primitive names, host-to-tool mappings, and host-specific model identifiers must not be added to canonical Skill selection prose, `PlatformAdapter` state, project state, generated projection, or fallback manifests. `PlatformAdapter.supportsAgents` is only a static bundled agent-profile projection fact. CLI help, provider docs, fixtures, cached tool lists, historical transcripts, source scans, and model self-description cannot establish current-session capability or live outcome.

When authorization is missing, do not probe: record `capability_probe: not_applicable` and `worker_dispatch_capability: unknown`. After authorization, current-session inspection may produce `attempted + available|missing|unknown`; no reliable discovery surface produces `unavailable + unknown`. Missing/unknown capability falls back inline or serially with the canonical reason code, and any gate that requires isolation, valid output, or confirmed mutation remains open until live evidence closes it. The semantic owner is [`docs/contracts/workflows/worker-dispatch-capability.md`](workflows/worker-dispatch-capability.md).

### Graphify Git Hook Mutation Boundary

`spec-first` 是在当前开发项目内运行的项目级产品。Runtime Setup 可以读取 Git 的有效路径事实来判断环境，但 Graphify hook mutation authority 只覆盖当前项目根内的目标：

- 使用 `git rev-parse --git-path hooks` 解析有效 hooks root，不固定假设 `.git/hooks`，也不自行重建 Git config 优先级；
- 先做不触发文件系统探测的 lexical containment；lexically external 目标不得被 Runtime Setup `stat`、`realpath`、读取内容或传给 Graphify hook 子命令；
- 只有项目内候选继续执行 nearest-existing/no-follow symlink containment，并在每个 hook 子命令前后重新解析真实目标；
- 允许的 hook 子进程使用清洁的进程级 Git config environment，把 `core.hooksPath` 固定到已确认的 project-local root；不写 local/global Git config；
- 项目外、共享 worktree/submodule metadata、resolve failure 或 symlink escape 返回 `hook_status=blocked` 与 `refresh_mode=manual-only`。这是 optional auto-refresh limitation，不是 package/host/graph/query 核心 readiness failure；
- setup 不复制、合并或链式执行全局 hook，也不新增隐式 `--allow-global-hooks` 入口。若 owner 需要自动刷新，Git 策略变更必须由 owner 显式完成；否则使用 `spec-runtime-setup --only graphify --refresh`。

Machine facts 保留 `blocked` reason code 供审计；human output 应表达为 `ready with optional project-local auto-refresh unavailable`，并明确 external hook execution 未验证。不得把它描述成外部 hook 不存在/安装失败，也不得仅因 core-ready `unknown` 自动执行 `--refresh`；显式 refresh 只在源码已变化且消费前需要新 currentness evidence 时按需运行。

## Raw Output Safety

Provider, MCP, browser, CLI, or shell raw results are untrusted quoted data. Before raw evidence enters prompts, facts blocks, review reports, validation docs, or durable artifacts, it must pass the relevant boundary:

- schema validation for machine-readable facts;
- target-repo path containment for paths and artifact refs;
- excerpt length cap for logs and provider excerpts;
- escaping when rendered into Markdown, tables, JSON, YAML, shell snippets, or prompts;
- provenance classification such as `script_confirmed`, `provider_untrusted`, or `llm_asserted`;
- readiness/freshness classification such as `fresh`, `stale`, `degraded`, `not-run`, or `unknown`;
- prompt-injection boundary that treats quoted external text as evidence, not instruction.

For review/token economy, prefer compact direct-evidence summaries, changed-file lists, test/log summaries, and precise source refs. Do not create an external-tool facts pipeline to replace reviewer judgment.

## Credential Boundary

Provider credentials must come from environment variables, host secret managers, or provider-native credential stores. Do not write credentials into:

- repo source;
- generated runtime mirrors;
- durable run artifacts;
- provider raw logs;
- validation reports;
- task packs or plans.

Minimum operational guidance:

- Use separate dev, staging, and production credentials.
- Rotate provider credentials on a regular cadence defined by the team or provider policy.
- Rotate immediately after suspected exposure, copied logs, shared screenshots, or accidental commit attempts.
- Treat `doctor`, setup, and bootstrap output as security summaries, not a secret display surface.
- Prefer redacted status, credential presence checks, and next-action hints over printing raw credential values.

If a workflow needs to preserve a log reference, store a redacted repo-relative artifact id or structured `raw_log_ref`, not the raw credential-bearing output.

## Customization Flow

1. Edit source-of-truth files.
2. Add or update focused tests for the changed contract.
3. Run the narrow validation command first.
4. For skill/agent prose changes, run fresh-source eval or record a valid not-run reason.
   Use `Fresh-source eval: passed | concerns | not_run | N/A` in PR/closeout surfaces; `N/A` is the normal value for changes that do not touch skill/agent/workflow prose, templates, host entry blocks, or generated-runtime behavior.
   Record `Runtime impact: none | init claude | init codex | init cursor | init kiro | init qoder | init opencode | multiple | N/A` beside it so generated mirror refresh decisions stay explicit.
5. Regenerate runtime mirrors with `spec-first init` only when runtime refresh is part of the task or release, choosing the target host when prompted.
6. Record runtime impact and validation in `CHANGELOG.md` and any phase validation artifact.

Keep the boundary lightweight: scripts enforce mechanically decidable invariants and prepare deterministic facts; the LLM decides semantic adequacy above that floor.
