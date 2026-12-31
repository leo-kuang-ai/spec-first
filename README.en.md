<div align="center">

# spec-first

**Turn AI coding chats into changes you can verify and lessons you can reuse.**

`spec-first` is an AI Coding Harness for spec-driven development (SDD). It connects requirements, plans, implementation, review, verification, and reusable engineering knowledge. Clarify a request in Claude Code, continue implementation in Codex, let reviewers check the result against the original acceptance criteria, and carry verified lessons into the next task.

**Ground the intent. Bound the work. Verify the result. Reuse what you learn.**

[![npm version](https://img.shields.io/npm/v/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![npm monthly downloads](https://img.shields.io/npm/dm/spec-first.svg)](https://www.npmjs.com/package/spec-first)
[![CI](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml/badge.svg?branch=master)](https://github.com/leo-kuang-ai/spec-first/actions/workflows/npm-install-matrix.yml?query=branch%3Amaster)
[![node](https://img.shields.io/node/v/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/package.json)
[![license](https://img.shields.io/npm/l/spec-first.svg)](https://github.com/leo-kuang-ai/spec-first/blob/master/LICENSE)
[![Website](https://img.shields.io/badge/website-spec--first.cn-blue)](https://spec-first.cn/)

[简体中文](README.md) · [English](README.en.md) · [Quick start](#quick-start) · [Choose a Skill](#choose-the-right-workflow) · [Host support](#host-support) · [Online documentation](https://spec-first.cn/guide/getting-started)

</div>

> **Why not just chat with your host directly?** Your host provides the model, tools, and execution permissions. `spec-first` adds three things the host does not maintain for your repository: specs and plans that transfer across hosts, deterministic scripts that verify inputs and delivery boundaries, and verified lessons stored with invalidation conditions.

## Quick start

You need Node.js `>=20.0.0`, npm, Git, and a [supported AI coding tool](#host-support), called a host below. Use the CLI for installation and maintenance. Send task requests in your host session.

### 1. Install and initialize in a terminal

Run these two commands at the root of the Git repository you want to work in.

```bash
npm install -g spec-first
spec-first quickstart
```

`quickstart` checks Node.js, Git, and installed host CLIs. It selects the host automatically if it detects exactly one. Otherwise, you can choose interactively. Check the target directory, host selection, and planned changes before confirming. Initialization generates managed files and leaves them unstaged and uncommitted.

### 2. Try a read-only task in an existing repository

Restart the selected host and open a fresh session in the directory shown by initialization. Try this request or describe your own task.

```text
Use spec-plan to pick an existing feature. Point to its implementation, key constraints, and tests.
Suggest one small improvement and explain how to verify it. Reply in chat only. Do not edit files.
```

**What counts as a useful first result?** Open the cited code and tests. Do they cover the same feature? If the model found no tests, look for a clear description of the gap and a check you can perform.

<details>
<summary>Missing a Skill or a required tool?</summary>

Check that your session opened in the project you initialized. For Codex, run `spec-first doctor --codex --verbose` in the same directory. Substitute your host flag as needed. If managed files are missing, preview the scope with `spec-first init --codex --dry-run` before deciding whether to run `spec-first init --codex` and restart the host.

Request `spec-runtime-setup` in your session when the task needs a missing MCP server or helper, or when the environment needs repair. You can continue with disclosed limitations if an optional tool is missing. See the [quick start guide (Chinese)](docs/user-guide/01-快速开始.md) for multi-repository and non-Git setups, or [install from source (Chinese)](docs/user-guide/06-本地源码安装.md).

</details>

## From Prompt to Trusted Change

[![Watch the one-minute introduction in Chinese](docs/assets/readme/intro-video-poster.jpg)](https://spec-first.cn/)

Suppose a user can view 120 matching records, but only 20 appear on the current page. How many data rows should a CSV export contain? Settle that decision before planning the implementation.

```text
Use spec-brainstorm to clarify the CSV export. Who can export? Should it include the current page
or all matching records? Separate confirmed requirements from open decisions and give acceptance
examples. Discuss only. Do not edit files.
```

Suppose you choose all matching records the user can view. In a project with this list, send the following requests separately. Stop after the plan if that is all you need.

```text
Use spec-plan to plan a CSV export of all filtered results under existing read permissions.
Identify where to change the code, permission boundaries, and acceptance tests.
Save the plan and return its path. Leave the implementation unchanged.
```

Once the plan is ready for implementation, replace `<plan-path>` with the returned path, even in a new session. If it only contains requirements, ask `spec-plan` to add the implementation details first.

```text
Use spec-work to implement <plan-path>. Check that the export includes matches across all pages
and excludes inaccessible records. Report changes, checks run, and gaps. Keep changes local and uncommitted.
```

Open a fresh session in the same working directory to review the result.

```text
Use spec-code-review to review local uncommitted changes against <plan-path>.
Check each acceptance criterion. Identify what pagination and permission tests cover and what
remains untested. Do not edit files.
```

If you already have a concrete work item, start with `spec-work`. See the [first workflow walkthrough (Chinese)](docs/user-guide/09-首次工作流走查.md) for more examples.

### Choose where to stop

| Where to stop | What to request | Scope |
|---|---|---|
| Design review | Ask `spec-plan` for a plan only | Review trade-offs and verification steps before deciding whether to implement |
| Local verification | Ask `spec-work` to implement and verify | Inspect local changes and checks. Commits and pushes require separate authorization |
| PR and CI | Explicitly choose `spec-lfg` | Plan, implement, delegate one independent code review, verify the final change, commit, push, create or update a PR, and watch CI. Merging requires separate authorization |

If you only say “push it,” the workflow describes those additional actions and asks for confirmation before starting `spec-lfg`. Formal plans require document review or disclosure of the gap. Local work gets a code review appropriate to its risk.

![Workflow from requirements through implementation, review, and reusable solutions](docs/assets/readme/spec-first-cli-workflow-demo.en.svg)

## How to Verify the Result

A file with 120 data rows could omit one visible record and include one restricted record. Check record IDs and permissions as well as the count.

**Illustration only. No tests were run for this example.** For a real change, check each claim against the code revision, test commands, and logs.

| Acceptance criterion | Example result | Evidence | Status |
|---|---|---|---|
| Export all filtered results | Exported IDs match all 120 visible records exactly | Pagination integration test | Verified |
| Preserve existing read permissions | An extra restricted record is absent | Permission test | Verified |
| Handle an empty result | Export contains the header only | Boundary test | Verified |
| Handle a large export efficiently | No load test has run | None | Unverified |

Your host supplies the model, tools, and permissions. Scripts record commands, exit codes, and logs. The model interprets which behaviors the evidence covers. Project owners decide whether to accept the result. Model providers, external tools, and PR operations can send data outside your environment. Check configuration and permissions before use.

## What Stays in the Repository

| Location | When to look there |
|---|---|
| `docs/ideation/`, `docs/brainstorms/` | Revisit alternatives or the reasoning behind a PRD |
| `docs/plans/` | Find requirements and implementation plans. Add implementation details before executing a requirements-only plan |
| `docs/tasks/` | Check delegated work against the source plan |
| `docs/solutions/` | Reuse a previous solution after checking when it applies |
| `docs/validation/` | Inspect test, review, or field evidence saved by the project |
| `.spec-first/workflows/` | Find local run evidence, ignored by Git by default |

Each task produces the artifacts it needs. For a handoff, share an accessible plan, the relevant code revision, and verification results. A teammate may have no access to local log paths. See the [artifact directory guide (Chinese)](docs/user-guide/10-产物目录.md).

Before reusing a solution, check when it applies and what would invalidate it. Use `spec-compound` to save verified lessons worth reusing in `docs/solutions/`.

For one-off questions, ask your host directly. Existing systems handle deployment, operations, and team delivery governance.

## Choose the Right Workflow

Choose the result you want. If you only need a recommendation, ask `using-spec-first`. See the [public entrypoint and Skill catalog (Chinese)](docs/user-guide/24-公开入口与Skill目录.md) for host-specific invocation details.

| What you need | Skill to name in the session | What to look for |
|---|---|---|
| Explore directions from scratch | `spec-ideate` | Options and trade-offs |
| Clarify an idea | `spec-brainstorm` | Scope, success criteria, and open questions |
| Draft requirements for an existing product or check a PRD | `spec-prd` | Changes and acceptance examples grounded in the codebase |
| Discuss a technical design or prepare to implement | `spec-plan` | A discussion draft or an executable plan, as requested |
| Split a large plan across a team | `spec-plan mode:tasks` | An optional task pack derived from the plan |
| Implement a concrete work item | `spec-work` | Local changes, checks, and remaining risks |
| Diagnose errors, failing tests, or regressions | `spec-debug` | Reproduction, cause, and verified fixes when authorized |
| Review existing requirements or plans | `spec-doc-review` | Findings with sources and suggested revisions |
| Review a diff, branch, or PR | `spec-code-review` | Defects, impact, and verification gaps. Read-only by default |
| Address existing PR feedback | `spec-resolve-pr-feedback` | Per-comment assessment and authorized fixes |
| Run end-to-end from plan to green PR | `spec-lfg` | Independent code review, commit, push, PR, and CI watch (explicit authorization required) |
| Save a verified solution | `spec-compound` | Sources, applicability, and when to revisit it |
| Maintain existing solutions | `spec-compound mode:refresh` | Updated, consolidated, or retired entries |

<details>
<summary>More Skills for maintenance, handoffs, prototyping, and testing</summary>

| Task | Skill |
|---|---|
| Create, migrate, or validate a project Skill package | `spec-write-skill` |
| Optimize an existing Skill or agent prompt on real tasks and verify downstream results | `spec-harden` with a [read-only first pass (Chinese)](docs/user-guide/25-spec-harden使用指南.md) |
| Install, diagnose, or repair MCP servers and runtime tools | `spec-runtime-setup` (on demand when a required tool is missing) |
| Explicitly hand off or resume a session | `spec-handoff` lets you choose the next step after resuming |
| Explain a concept or change | `spec-explain` |
| Simplify recent code while preserving behavior | `spec-code-review mode:simplify` |
| Polish a UI or test a user journey in a browser | `spec-polish` for UI work, `spec-dogfood` for journeys |
| Build and test an iOS app in a simulator | `spec-test-xcode` with XcodeBuildMCP |
| Improve a metric or iterate toward a checkable goal | `spec-optimize`, `autoresearch` |
| Plan a roadmap, assess technology adoption, or try a prototype | `spec-strategy`, `spec-pov`, `spec-prototype` |
| Scan feedback sources, summarize product signals, or analyze Riffrec feedback | `spec-sweep`, `spec-product-pulse`, `spec-riffrec-feedback-analysis` |
| Draft copy for shipped features | `spec-promote`. Publishing needs separate authorization. |

Workflows call `spec-test-browser`, `spec-worktree`, and `spec-git-landing` as internal helpers within their existing permissions (fresh `spec-first init` installs `core` by default; pass `--packs <list>` or `--all-packs` for optional domain packs, with the selection persisted as `spec_first_packs` in `.spec-first/config.local.yaml`).

</details>

## Host Support

| Host | Activation & verification status | Initialization flag |
|---|---|---|
| Claude Code | Default selection (`init -y`) | `--claude` |
| Codex | Default selection (`init -y`) | `--codex` |
| Kiro | Opt in, Skill discovery entrypoints | `--kiro` |
| Qoder | Opt in, commands and Skills | `--qoder` |
| Google Antigravity CLI (`agy`) | Preview (live-verified on 1.5.20, [guide (Chinese)](docs/user-guide/01-快速开始.md#agy)) | `--agy` |
| Cursor | Generation-only preview (`generated_runtime_preview`) | `--cursor` |
| OpenCode | Generation-only preview (`generated_runtime_preview`) | `--opencode` |
| ZCode | Opt-in preview | `--zcode` |
| Pi | Opt-in preview | `--pi` |
| DeepSeek Harness (`dsh`) | Generation-only preview (`.dsh/skills/`, MCP config path unconfirmed) | `--dsh` |

With no host flags, `spec-first init -y` defaults to Claude Code and Codex. You can select multiple hosts interactively. `generated_runtime_preview` covers generation of managed files. Discovery and invocation still need a real host session. See the [Runtime Capability Catalog](docs/catalog/runtime-capabilities.md).

## CLI Reference

Run individual commands as needed. Host-specific examples use Codex.

| Purpose | Terminal command |
|---|---|
| List commands | `spec-first --help` |
| Check the environment and managed files | `spec-first doctor` with optional `--json` for scripts |
| Preview changes for one host | `spec-first init --codex --dry-run` |
| Initialize two hosts | `spec-first init --claude --codex` |
| List plans marked complete | `spec-first plans audit --status completed --json` |
| Preview an upgrade and its refresh scope | `spec-first update --dry-run` |
| Upgrade a verified global npm installation | `spec-first update` |
| Preview cleanup | `spec-first clean --codex --dry-run` |
| Remove managed files for this host in the current project | `spec-first clean --codex` |

`update` verifies the new version before refreshing hosts installed in the current target. Update plugins through the host's plugin channel. Local dependencies, `npx`, development links, and unknown installation sources receive guidance only. After updating the original copy, run `init` from that copy and review the preview. `clean` leaves the installed package and plugins in place.

## Development & Contributing

Install dependencies in the source repository, then select checks appropriate to your change.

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

`npm run build` previews the package. Use `npm pack --dry-run --loglevel=notice` to inspect the file list and checksums. Run `npm pack` to create a `.tgz` archive.

Change behavior in `skills/`, `templates/`, or `src/cli/`. Use `spec-first init` to regenerate managed copies when hosts need the update. See the [source/runtime boundary](docs/contracts/source-runtime-customization-boundary.md), [project role contract (Chinese)](docs/methodology/结构化项目角色契约.md), [verification summary](docs/contracts/verification/verification-run-summary.md), and [closeout checks](docs/contracts/workflows/honest-closeout.md).

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [GitHub Issues](https://github.com/leo-kuang-ai/spec-first/issues) · [MIT license](LICENSE)

## Documentation

The npm package includes only some of the documentation. See the [online guide](https://spec-first.cn/guide/getting-started) or the [full manual on GitHub](https://github.com/leo-kuang-ai/spec-first/blob/master/docs/user-guide/README.md). The guides below are in Chinese.

- [User manual](docs/user-guide/README.md) · [FAQ](docs/user-guide/04-常见问题.md) · [Skill catalog](docs/user-guide/24-公开入口与Skill目录.md) · [spec-harden guide](docs/user-guide/25-spec-harden使用指南.md)
- [Getting started](https://spec-first.cn/guide/getting-started) · [Installation](https://spec-first.cn/guide/installation) · [First workflow](https://spec-first.cn/guide/first-workflow) · [Troubleshooting](https://spec-first.cn/guide/troubleshooting)
- [What is spec-first](https://spec-first.cn/concepts/what-is-spec-first) · [Workflow overview](https://spec-first.cn/concepts/workflow-overview) · [Workflow commands](https://spec-first.cn/guide/workflow-commands) · [CLI reference](https://spec-first.cn/guide/cli-reference)
