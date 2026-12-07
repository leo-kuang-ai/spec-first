# `spec-debug` 入口瘦身与一跳引用重构验证记录（2026-12-04）

关联实施计划：[2026-12-04-004-refactor-spec-debug-entry-slim-plan.md](../../plans/2026-12-04-004-refactor-spec-debug-entry-slim-plan.md)

## 1. 结论摘要

- **消除全仓最后一个单入口截断风险（已确认 / `confirmed`）**：`skills/spec-debug/SKILL.md` 从 `372` 行 / `38,554 B`（`cat -n` 带行号 `41,158 B`，超过 Codex `40,108 B` 首读截断线）压降至 **`268` 行 / `27,070 B`**（`cat -n` 带行号 **`28,946 B`**，低于截断线 `11,162 B`）。至此，全仓 35/35 个 Skill 的单入口 `SKILL.md` 均已低于 `28 KB`，带行号单次读取 100% 无截断。
- **必读路线同步减负（已确认 / `confirmed`）**：`spec-debug.local-diagnose-and-repair` 必读路线从 `551` 行 / `58,192 B` 降至 **`447` 行 / `46,280 B`**（`-20.5%`）。
- **两处按需分支一跳抽离（已确认 / `confirmed`）**：
  - 新增 `skills/spec-debug/references/triage-and-escalation-details.md`（`4,100 B`）
  - 新增 `skills/spec-debug/references/post-fix-closeout.md`（`5,002 B`）
- **自动化验证（已确认 / `confirmed`）**：9 组关联测试（`96/96` 用例全绿，含 `spec-debug-contracts`、`spec-debug-fix-reference-contracts`、`dispatch-authorization-matrix`、`anti-rationalization`、`workflow-entry-budget`、`plugin-modules` 及新增 `spec-debug-entry-routing.test.js`）、`lint:workflow-entry-budget`（`35 skills, 6 routes, 0 failures`）、`lint:skill-entrypoints`（`499 files scanned`）、`test:release:governance`、8 宿主 `spec-first init` 与 `doctor --codex --claude` 全部通过。
- **独立只读 Codex 新会话实测（已确认 / `confirmed`）**：`diagnosis-only` 场景全程 `0` 截断、**0 加载** `post-fix-closeout.md` 与 `triage-and-escalation-details.md`，准确输出 `Debug Summary` 与 `verification_run_summary_ref: null` / `honest_closeout_verdict: not-run` / `claim_limitations: diagnosis-only-no-post-fix-verification`。

## 2. 体量与基线对比

| 指标 | 瘦身前基线 | 2026-12-04 瘦身后 | 变化 / 余量 |
| --- | ---: | ---: | --- |
| `skills/spec-debug/SKILL.md` 行数 | 372 行 | 268 行 | -28.0% |
| `skills/spec-debug/SKILL.md` 字节数 | 38,554 B | 27,070 B | -29.8% |
| `cat -n .agents/skills/spec-debug/SKILL.md` | 41,158 B（超 40,108 B 截断线） | 28,946 B（0 截断、0 恢复读） | 低于截断线 11,162 B |
| `local-diagnose-and-repair` 必读路线 | 551 行 / 58,192 B | 447 行 / 46,280 B | -104 行 / -11,912 B（-20.5%） |
