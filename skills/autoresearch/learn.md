---
name: autoresearch:learn
description: "Scout codebase and auto-generate docs — or a navigable wiki knowledge base — with validation-fix loop"
argument-hint: "[Mode: <init|update|check|summarize|wiki>] [Scope: <glob>] [Iterations: N] [--depth <level>] [--modules <list>] [--force] [--evals]"
---

# Autoresearch Learn Protocol

**Args (`$ARGUMENTS`):** `Mode:`/`--mode` (`init|update|check|summarize|wiki`), `Scope:`/`--scope`, `Depth:`/`--depth` (`overview|standard|comprehensive`), `--file`, `--scan`, `--topics`, `--modules`, `--force`, `--no-fix`, `--format` (`markdown|json|rst`), `Iterations:` (def `10`), `--evals`, `--chain`.

If `Mode`/`Scope` missing, confirm mode, scope, depth, and topics via `request_user_input`. Scout tree/imports/doc gaps into `autoresearch/learn-{YYMMDD}-{HHMM}/` with TSV header:
`# metric_direction: higher_is_better`
`iteration\ttimestamp\tfile_documented\tvalidation_status\tissues_found\tissues_fixed\tdescription` (metric = documented files).

## Non-Loop & Read-Only Modes

- **`check` / `--no-fix`:** Strictly read-only validation; compare pre/post document bytes and index state, never create/modify/stage/commit docs (runs ahead of `wiki` too if `--no-fix` is set).
- **`summarize`:** One-shot scout into `summary.md`, skipping iteration loop.
- **`wiki`:** Metric = `pages_generated / pages_planned * 100` (~300 lines/page).
  - **Discovery (<=10 modules):** `--modules` (in-root validated) -> monorepo workspaces -> per-dir project files -> dirs with 3+ source code files.
  - **Write-ahead plan:** Create `wiki/modules/`, add `wiki-manifest.json` to `.gitignore`, write manifest + `[pending]` stub `wiki/index.md` upfront (`--force` resets; invalid JSON/schema without `--force` errors).
  - **Generate (`generated_by: autoresearch` frontmatter, <=15 Mermaid nodes, <=10 forward cross-links):** `architecture.md` (<=5 diagrams in `graph TD`/`sequenceDiagram`/`classDiagram` only) -> alphabetical modules -> `glossary.md` (~60–80 domain terms) -> `onboarding.md` -> final `wiki/index.md`. Enforce secret-name-only prompting, post-gen secret regex grep warning, and frontmatter ownership check before overwriting user pages. Flip manifest entries incrementally and validate `wiki/` paths.

## Init / Update Loop & Handoff

Iterate per gap (`missing -> outdated -> incomplete`): generate/update one file, validate code accuracy/links/linters, fix issues (commit only via owning workflow + `spec-git-landing` `mode:commit-only` when authorized), log `learn-results.tsv` + `validation-report.md` + `summary.md`, emit `--evals` checkpoints, and write `handoff.json` (`source: "learn"`) before `--chain`.
