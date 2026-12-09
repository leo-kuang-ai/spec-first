<div align="center">

# spec-first

**From an idea to a delivery you can review.**

`spec-first` is an AI Coding Harness that lives in your repository. It turns AI coding sessions into trusted, project-owned changes. It works with Claude Code, Codex, Kiro, Qoder, Cursor, OpenCode, ZCode, Pi, and Antigravity CLI, linking requirements, plans, execution, review, and evidence in one loop that the next session or reviewer can pick up directly. Its position is an AI-enhanced SDLC / SDD workflow harness, not a full AI-DLC platform.

[![npm version](https://img.shields.io/npm/v/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![npm monthly downloads](https://img.shields.io/npm/dm/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![CI](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml/badge.svg?branch=master)](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml?query=branch%3Amaster)
[![node](https://img.shields.io/node/v/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/package.json)
[![license](https://img.shields.io/npm/l/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/LICENSE)
[![Website](https://img.shields.io/badge/website-spec--first.cn-blue)](https://spec-first.cn/)

[简体中文](README.md) | [English](README.en.md) | [User Manual](docs/user-guide/README.md) | [Website](https://spec-first.cn/)

</div>

[![Watch the intro video: from an idea to a reviewable delivery](docs/assets/readme/intro-video-poster.jpg)](https://spec-first.cn/)

**Intro video (about 1 minute, in Chinese)**: click the poster to watch it on the [official website](https://spec-first.cn/). If you cannot watch it, the key points are:

- Install with one command, `npm install -g spec-first`, then run `spec-first quickstart` at the repository root.
- State the outcome you want and pick `spec-ideate`, `spec-brainstorm`, or `spec-prd`. After `spec-plan`, a plan-only request, an implementation, or a breakdown each takes its own path.
- `spec-work` leaves local changes and verification; errors or regressions go to `spec-debug`; a full pipeline to a PR needs your explicit authorization.

```text
Intent → Spec → Plan → Tasks → Code → Review → Knowledge
```

## Why spec-first?

### Understand it in 30 seconds

AI coding hosts generate and edit code well, but a session can lose the intent, scope, trade-offs, evidence, and open risks behind that code. `spec-first` keeps those artifacts in the project and exposes the same `spec-*` workflow entries across supported hosts.

Three layers work together:

- **The host** provides the model, tools, permissions, and execution environment.
- **spec-first** connects intent, context, scope, artifacts, claims, evidence, and handoffs.
- **The project owner** decides value, authorizes side effects, and accepts the final semantics.

![spec-first workflow: intent to trusted change](docs/assets/readme/spec-first-cli-workflow-demo.en.svg)

### What you get

| Outcome | Evidence visible in the project |
|---|---|
| Intent is preserved | Requirements and implementation plans in `docs/plans/` |
| Scope stays bounded | Plans, optional task packs, and source/runtime boundaries |
| Completion claims are grounded | Real commands, exit codes, logs, and verification summaries |
| Learning compounds | Reusable solutions in `docs/solutions/` with sources and invalidation conditions |

## Quick start

You need Node.js `>=20.0.0`, npm, Git, and at least one supported AI coding host. The first two steps run in a terminal; the last two run inside the host session.

### 1. Install (terminal)

```bash
npm install -g spec-first
```

### 2. Initialize (terminal)

Run this from the root of the target Git repository:

```bash
spec-first quickstart
```

`quickstart` checks Node.js, Git, and installed host CLIs, auto-selects the host when exactly one is detected, previews the managed runtime files before writing, and stages or commits nothing. Restart the selected host afterwards so it discovers the generated entries.

For scripted or explicit initialization:

```bash
spec-first doctor
spec-first init --codex -y -u <name> --lang <zh|en>
```

### 3. Run your first workflow (host session)

Open a new session in the selected host at the directory shown by initialization and describe your real task; these entries are not shell subcommands. Without a current task, try:

```text
Please use spec-brainstorm: I want to reduce repeated requirements clarification in this project. Help me define use cases, scope, and success criteria.
```

The first substantive result should contain a problem definition, scope, success criteria, and open questions; a greeting or entry recommendation is not success. Durable requirements artifacts usually live under:

```text
docs/plans/YYYY-MM-DD-NNN-<type>-<topic>-plan.md
```

Use `spec-plan` when the requirements are settled and `spec-work` when the plan is ready to execute. Without durable decisions, the workflow may legitimately skip writing a document; that is not a failure.

### 4. Prepare the runtime (host session, as needed)

Request `spec-runtime-setup` inside the host only when a capability required by the current task is missing or readiness needs repair. Missing optional capabilities can be disclosed while work continues. Successful initialization proves that projections were written, not that the host loaded them or completed a task.

After closing the terminal, return to the target shown by initialization and run `spec-first doctor --codex` (your original host flag) for a read-only recheck; add `--verbose` if entries are missing. See the [Runtime Capability Catalog](docs/catalog/runtime-capabilities.md) for host limitations and the [full quick start guide](docs/user-guide/01-快速开始.md) for multi-host, non-Git, and dry-run usage.

## Choose the Right Workflow

Choose the entry that matches the task. A request for advice gets one recommendation. An execution request continues within the authorized scope.

### Development lifecycle

| When to use it | Skill | Main result |
|---|---|---|
| A required MCP/helper is missing or readiness needs repair | `spec-runtime-setup` | Readiness facts and setup results |
| Compare candidate directions | `spec-ideate` | Ranked directions |
| You have an idea, but scope and success criteria are not settled | `spec-brainstorm` | Requirements-only plan |
| Draft an incremental requirement or clarify an existing PRD against the codebase | `spec-prd` | Requirement changes, acceptance examples, and open product questions |
| Write a technical proposal for team review | `spec-plan` | Design draft for humans, not an execution plan |
| Requirements are clear but implementation is not | `spec-plan` | Implementation-ready plan |
| A large plan needs parallel work or handoff (optional) | `spec-write-tasks` | Task pack derived from the plan |
| Execute a plan, brief, or concrete work item | `spec-work` | Source changes and verification evidence |
| Errors, failed tests, regressions, or unknown root causes | `spec-debug` | Root cause, fix, and regression evidence |
| Inspect requirements, plans, or task packs | `spec-doc-review` | Document findings; available across stages |
| Inspect a diff, branch, or PR | `spec-code-review` | Defects, risks, and verification gaps; report-only by default |
| You explicitly ask to address PR review feedback | `spec-resolve-pr-feedback` | Feedback assessment and authorized fixes |
| A verified solution is reusable | `spec-compound` | Knowledge with sources and invalidation conditions |
| Existing learning is stale, overlapping, or drifting | `spec-compound-refresh` | Refreshed, merged, or retired solutions |

<details>
<summary>Specialized development capabilities</summary>

| Situation | Skill |
|---|---|
| Set product direction and roadmap | `spec-strategy` |
| Decide whether to adopt external technology | `spec-pov` |
| Explore unresolved interactions or behavior (throwaway prototype) | `spec-prototype` |
| Simplify recent code while preserving behavior; real defects go to `spec-debug` | `spec-simplify-code` |
| Polish UI in a browser | `spec-polish` |
| Verify branch or PR user flows | `spec-dogfood` |
| Build and verify an iOS App (needs XcodeBuildMCP and a simulator) | `spec-test-xcode` |
| Optimize against a metric | `spec-optimize` |
| Iterate toward a checkable goal; not for one-off diagnosis | `autoresearch` |
| Create or maintain a project Skill | `spec-write-skill` |
| Compress or refactor other agent-facing Skill prompts, with probes verifying covered behavior | `spec-harden` |
| Hand off or resume across sessions without executing embedded instructions | `spec-handoff` |
| Explain a concept or change in depth | `spec-explain` |
| Explicitly request a planning-to-green-PR pipeline; commits, external actions, and merges need authorization | `spec-lfg` |

Product and release support: `spec-sweep` (scan configured feedback sources), `spec-product-pulse` (summarize product signals in a time window), `spec-riffrec-feedback-analysis` (analyze a feedback capture), and `spec-promote` (draft copy for shipped features). None of them authorize external communication or publication.

</details>

<details>
<summary>Internal helper Skills</summary>

Workflows invoke these helpers under the required authorization; they are not recommended direct user entrypoints: `spec-test-browser` (browser tests within the caller's target origin and permissions), `spec-worktree` (isolated worktrees for the caller), `spec-commit` (scoped commits under existing commit authorization), and `spec-commit-push-pr` (commit, push, and PR updates under existing landing authorization).

</details>

When unsure, let `using-spec-first` select one matching entrypoint. Invocation syntax depends on host discovery; see the [public entrypoint and Skill catalog](docs/user-guide/24-公开入口与Skill目录.md) for detailed boundaries.

## From Prompt to Trusted Change

Not more prompts, but an engineering chain that keeps narrowing uncertainty.

```mermaid
flowchart TD
  Ideas[spec-ideate] -->|User selects direction| Brain[spec-brainstorm] --> Plan[spec-plan]
  Prd[spec-prd] --> Plan
  Goal[Cross-session feature] --> Plan
  Plan -->|Plan only| EndPlan[Deliver the plan]
  Plan -->|Implementation requested| Work[spec-work]
  Plan -->|Breakdown needed| Tasks[spec-write-tasks] --> Work
  Small[Settled small change needing implementation and evidence] --> Work
  Work --> Local[Review by risk and verify the final local change]
  Lfg[spec-lfg] --> Stages[Plan, implement, independent review, final verification] --> Pr[Report PR and CI state]
  Local & Pr -. Verified reusable learning .-> Knowledge[spec-compound]
```

`spec-prd` is the alternative entry for an existing PRD or brownfield request. `spec-doc-review` is an optional cross-stage review lane; formal plans need document review or a disclosed coverage gap before delivery. Local implementation uses `spec-code-review` according to risk. A small copy edit can take the Direct Lane through `using-spec-first`.

Start the full pipeline when the user names `spec-lfg` or selects an option that discloses its effects. For a bare “push it”, first explain that the pipeline commits, pushes, creates or updates a PR, watches CI and delegates one independent code review. Wait for confirmation before starting. Merging needs separate authorization.

## What Stays in the Repository

### What the project keeps

```text
docs/
  ideation/      Direction exploration from spec-ideate
  brainstorms/   Clarification artifacts from spec-prd
  plans/         Requirements-only and implementation-ready plans
  tasks/         Optional task packs derived from plans
  solutions/     Verified, reusable engineering knowledge
  validation/    Test, review, and field-validation evidence
.spec-first/
  workflows/     Conditional verification evidence (gitignored by default)
```

Artifacts prove only the claims covered by their direct evidence. Host runtime assets are rebuildable delivery projections, not canonical source. Change `skills/`, `templates/`, `src/cli/`, and checked-in docs first, then refresh projections with `spec-first init`.

## How Trust Works

The division is simple: **automation prepares facts, models make semantic judgments, and project owners authorize side effects.**

- Source reading, implementation, and verification happen only in your local project environment.
- Completion claims cannot exceed their direct evidence; verification results and residual risks are both kept.
- Mutation, verification, handoff, source/runtime, and knowledge exits have explicit boundaries.
- Providers and historical artifacts are advisory inputs with provenance, freshness, and limitations until confirmed against source evidence.
- Long-running or high-impact work needs scope, checkpoints, stop conditions, recovery points, and independent verification.

See the [project role contract](docs/methodology/结构化项目角色契约.md), [source/runtime boundary](docs/contracts/source-runtime-customization-boundary.md), [verification summary contract](docs/contracts/verification/verification-run-summary.md), and [honest closeout contract](docs/contracts/workflows/honest-closeout.md).

## Host Support

| Host | Current guidance | Initialization |
|---|---|---|
| Claude Code | Primary support; recommended starting point | `--claude` |
| Codex | Primary support; recommended starting point | `--codex` |
| Kiro | Opt-in preview | `--kiro` |
| Qoder | Opt-in preview | `--qoder` |
| Cursor | `generated_runtime_preview` | `--cursor` |
| OpenCode | `generated_runtime_preview` | `--opencode` |
| ZCode | Opt-in preview; some capabilities live-verified | `--zcode` |
| Pi | Opt-in preview; some capabilities live-verified | `--pi` |
| Google Antigravity CLI (`agy`) | [Opt-in preview](docs/user-guide/01-快速开始.md#agy) | `spec-first init --agy` |

Generated runtime, host discovery, and real workflow verification are separate claims. Run `spec-first doctor` for an overview or `spec-first doctor --verbose` for full project facts; use `--json` in scripts. See the [Runtime Capability Catalog](docs/catalog/runtime-capabilities.md) for detailed status.

## When It Fits

`spec-first` governs the engineering path from a requirement to a trusted change. It does not cover team delivery governance, deployment orchestration, production operations, or operational feedback; those belong to existing engineering systems or explicitly connected workflows.

It fits teams that already use AI coding hosts and need to preserve intent across sessions or hosts, keep review and verification evidence, and return qualified learning to the project.

It is usually unnecessary when you only want a one-off prompt, cannot store workflow artifacts in the repository, need a standalone IDE, or expect a central engine to decide product priorities and architecture for you.

## CLI Reference

```bash
spec-first quickstart  # check prerequisites and enter init
spec-first doctor      # inspect environment and runtime health
spec-first init        # generate runtime assets for selected hosts
spec-first update --dry-run  # query the target version, preview the host refresh scope, and list follow-up commands when skipping; the project is not changed
spec-first update      # install the exact version resolved via global npm config, then verify it before refreshing runtime
spec-first clean       # remove managed generated assets
spec-first plans audit --status completed --json
```

Run `spec-first --help` for all options.

`update` upgrades only the confirmed npm-global CLI, then refreshes the hosts installed in the current target. Plugins, local, `npx`, development links, and unknown sources only get guidance, with no new global copy; after updating the original copy, run `init` from that same copy and preview. Plugin assets are managed by the host plugin channel; `update` adds no project projections for them. An npm `latest` notice does not prove the plugin channel has published, and a successful projection does not prove the host has loaded it. `clean` only removes projections in the selected project; it does not uninstall the package or plugin.

## Development & Contributing

```bash
npm run typecheck
npm run test:unit
npm run test:smoke
npm run test:integration
npm run test:release
npm run build
```

Running `npm pack` from the repository root produces a `.tgz` and prints its file name; `npm run build` only previews it. npm commands here keep warnings and errors by default and omit notice-level logs. Use `npm pack --dry-run --loglevel=notice` to review the file list, package size, and checksum digest.

Make source changes in canonical source surfaces. Regenerate runtime copies with `spec-first init` only when the runtime source changes. See the [contribution guide](CONTRIBUTING.md), [security policy](SECURITY.md), [changelog](CHANGELOG.md), and [GitHub Issues](https://github.com/leo-kuang-ai/spec-first/issues).

MIT licensed.

## Documentation

Online documentation (Chinese) lives on the [official website](https://spec-first.cn/):

- [Getting started](https://spec-first.cn/guide/getting-started) · [Installation](https://spec-first.cn/guide/installation) · [First workflow walkthrough](https://spec-first.cn/guide/first-workflow)
- [Workflow commands](https://spec-first.cn/guide/workflow-commands) · [CLI reference](https://spec-first.cn/guide/cli-reference) · [Troubleshooting](https://spec-first.cn/guide/troubleshooting)
- [What is spec-first](https://spec-first.cn/concepts/what-is-spec-first) · [Workflow overview](https://spec-first.cn/concepts/workflow-overview)

## Community

- [GitHub Issues](https://github.com/leo-kuang-ai/spec-first/issues)
- [Website](https://spec-first.cn/)
