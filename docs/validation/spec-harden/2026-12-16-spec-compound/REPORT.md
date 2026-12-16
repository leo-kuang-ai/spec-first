# spec-compound 存量 Skill 优化验收报告（2026-12-16）

- **目标**：`skills/spec-compound`（Wave 2 第 4 包）
- **基线提交**：`82d33d57247728642ff8aaf2cf42cd41908d2fb6`
- **工具**：`skills/spec-harden/scripts/harden-ir.cjs`（`harden-ir.v6.7`）
- **执行日期**：2026-12-16

## 结果

| 项 | 值 |
| :--- | :--- |
| 原版 `SKILL.md` | 61 行 / 6,887 B（未改） |
| 候选变更 | `references/modes.md` 6,224 → 5,829 B；`references/yaml-schema.md` 11,283 → 10,767 B（同步改共享源 `skills/_shared/references/yaml-schema.md` 并同步到 `spec-compound-refresh` 副本） |
| 基线热区（default-capture，7 文件） | 62,815 B / 15,741 tok |
| 候选热区 | 61,904 B / 15,512 tok |
| `preflight` | `exit 0`，`static_ok: true`，`hot_followed_byte_delta: -911`，`hot_followed_est_tokens_delta: -229`，`changed_files` 仅两个引用文件 |
| `bench --k 3` | `exit 0`，`verified_equivalent`（双臂 3/3）；保护探针 = `compound-template-category-contracts`、`frontmatter-validator-utf8`、`session-history-scripts` + 入口预算 lint + 入口治理 lint + 关键锚点 |
| 坏变体 | 删除 `modes.md` 的 `worker_dispatch_authorization` 字段后 `exit 1`，`regressed` |
| `verify --tier 0 --ratchet` | `exit 0`，`passed: true`，`receipt_verified: true`，`degraded: []` |
| 独立新鲜上下文盲审 | 正常捕获路径、知识晋升门禁、授权/写入边界、报告/模式一致性 4 项 PASS；第 5 项初判 FAIL（共享引用源/副本漂移），已修复后复测通过 |

## 改动摘要

- `references/modes.md`：合并 headless 段落、headless 执行说明与 session-history 授权探针的重复表述，保留 `mode:headless`、派发授权字段、缺失回退、restricted-read 授权与 `Documentation skipped` 等全部行为约束。
- `references/yaml-schema.md`（共享源）：删除与 `references/promotion.md` 重复的外部依赖失效段落，以及与 `references/assembly.md` 重复的 validator 说明，改为包中性指引（不在共享文件中引入 refresh 包不存在的 `references/promotion.md` 路径），保留 `source_refs`/`invalidation_condition`、单一失效字段与不批量迁移旧文档约定。
- 发现并修复共享引用漂移：通过 `skills/_shared/references/yaml-schema.md` 源修改 + `npm run sync:shared-references` 同步 `spec-compound` 与 `spec-compound-refresh` 两份副本；`check:shared-references` 与 `tests/unit/shared-reference-contracts.test.js` 通过。
- `verify` 通过后收紧 `workflow-entry-budget.json` 的 `default-capture` 为 `609/61904`，新增 `tests/unit/spec-compound-route-slim.test.js` 三例回归（热区字节硬顶、modes 边界、共享 yaml-schema 归属）。

## 盲审结论与残留

- 4 项核心 PASS：Full 流程与 Phase 2.47 前不动 `docs/solutions/**`、transcript 不是 outcome 证据、`source_refs`+`invalidation_condition`、overlap 更新/创建、vocabulary capture、派发/restricted-read/只写边界、headless/Lightweight 限制、报告终态与调用方返回均有逐行证据。
- 第 5 项初判 FAIL 已处理：共享 yaml-schema 副本漂移已通过改共享源并同步修复；并采用包中性措辞避免 refresh 包出现悬空引用。
- 盲审记录的既有轻微不一致（非本次引入，未扩范围）：`refresh-and-discoverability.md:83` 要求 headless 报告的 `Discoverability recommendation` 字段，但 `report.md:23-36` 的 headless 模板只有 `Instruction-file edit` 行；`yaml-schema.md:165` 指向根 `AGENTS.md` 的 “YAML Frontmatter” 小节当前不存在。

## 未测边界与残留

- 未做真实宿主模型激活验证（整轮收尾统一 `spec-first init` 与真机确认）。
- `bench` 保护探针只覆盖基线可通过的 3 套 compound 单测；依赖已移除 `evals/` 的既有测试失败属于基线已有。
- 共享 yaml-schema 修改同时影响 `spec-compound-refresh` 副本，已纳入本包归档并将在其后 Wave 3 包基线中体现。

## 离线复验

```bash
node docs/validation/spec-harden/2026-12-16-spec-compound/replay.cjs
```

已执行：`exit 0`，`ok: true`，`baseline_hot_bytes: 62815`，`hot_followed_byte_delta: -911`，`hot_followed_est_tokens_delta: -229`，`passed: true`，`receipt_verified: true`，`degraded: []`。

归档文件：`baseline.json`、`preflight.json`、`bench.json`、`bad-bench.json`、`verify.json`、`routes-contract.json`、`skills/spec-compound/references/modes.md`、`skills/spec-compound/references/yaml-schema.md`、`protect.cjs`、`rulers/`（bench 时相对 BASE 修改的测试快照）、`replay.cjs`。
