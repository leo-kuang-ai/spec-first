# spec-harden 全包优化机制验证

本轮目标是让 `spec-harden` 优化存量 Skill 时覆盖整个受管源包，适配强模型减少通用自律提示、保留不变量与工具/预言机合同，并把缺证据的文件显式留在未完成状态。

## 已实施

- `audit-gen --scope <skill-dir>` 为每个输入文件生成 `coverage_ledger` 行，包含 `surface`、`runtime_tier`、原始哈希、`evidence_tier`、`disposition`、`owner`、`source_ref`、`next_action` 与静态证据原因。静态盘点默认标为 `[BLIND]` 和 `evidence_missing`，不会伪造行为证据。
- 新增 `audit-seal --audit <audit-gen.json>`。它重新盘点当前源树，校验包清单、哈希和行级字段，拒绝缺证据、源漂移、重复/遗漏行，以及没有正向和对抗探针引用的 `[BLIND]` 删除候选。
- `spec-harden` 入口明确全包审计默认值，详细流程放在按需的 `references/full-package-optimization.md`。入口压缩到 61 行、7,214 字节，低于本轮前的 7,233 字节预算。
- 全包参考把入口、热引用、条件引用/agent、script/contract、eval/test、notice/docs 分波处理，并要求分别报告 hot-context delta、total-package delta、行为/成本/现场证据和强模型脚手架消融结果。

## 验证

- `npx jest --runInBand tests/unit/spec-harden-*.test.js`：7 个测试套件、368 个测试通过。
- `npm run lint:workflow-entry-budget`：36 个 Skill、17 条路线，0 failures。
- `npm run lint:skill-entrypoints`：扫描 433 个文件通过。
- `npm run typecheck`：225 个 JavaScript 文件通过。
- `spec-harden preflight --check-projections`：Claude、Codex、Cursor、Kiro、Qoder、OpenCode、ZCode、Pi、agy 共 9 个宿主通过。基线中已有的 `tests/conftest.cjs` unresolved directive 仍作为 warning 保留。
- `audit-seal` 在当前 `skills/spec-harden` 包的 10 个文件上完成一次通过演示。

`fresh_source_eval`：`not_run`。本轮没有启动新的 helper reviewer，按项目 fallback 以当前磁盘源码、聚焦合同测试和入口/投射门禁完成只读复核，因此不把当前会话的读取或测试冒称为独立模型语义评测。

## 证据边界

本轮验证证明了静态全包盘点、封存门禁、入口预算和项目回归。没有运行真实 Claude、OpenAI 或其他厂商模型的 A/B 任务，也没有得到现场质量、token 成本或跨模型泛化结果，这些层级保持 `unmeasured`。
