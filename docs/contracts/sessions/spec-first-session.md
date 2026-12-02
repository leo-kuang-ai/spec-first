# spec-first-session.v1 合同

## 定位

`spec-first-session.v1` 是 multi-actor worktree 治理（plan
`2026-05-14-002`）的 **opt-in advisory** schema。它用于让多个并行的
agent session 在共用同一仓库 worktree 时**互相感知**，但不强制 lock、
不阻塞、不做中心化协调。脚本只输出可观测事实，是否避让由 LLM 判断。

未启用时（`.spec-first/sessions/` 不存在或为空）所有现有 spec-first
skill 行为完全不变。

## 存放位置

每个 active session 写一个独立 advisory 文件：

```
<repo>/.spec-first/sessions/<session-id>.json
```

`.spec-first/sessions/` 已被仓库根目录 `.gitignore` 排除，是 generated
runtime state，不入 git。

## 字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `schema_version` | const `"spec-first-session.v1"` | 是 | 版本标识 |
| `session_id` | string | 是 | 仅 `[A-Za-z0-9._-]`，最长 128；建议 UUID |
| `agent_kind` | enum `claude-code` / `codex` / `other` | 是 | 调用方 agent 类型 |
| `started_at` | ISO8601 UTC | 是 | session 注册时间 |
| `last_heartbeat_at` | ISO8601 UTC | 是 | 最近一次心跳时间 |
| `host_marker_path` | string \| null | 否 | 当前宿主 readiness ledger 路径（来自 `runtime-capabilities.json`）；必须是精确 repo-relative path |
| `scope_hint` | string \| null | 否 | 自由文本，建议放 task code 或工作主题，最长 512；拒绝绝对路径、Windows drive、parent traversal、反斜杠和控制字符 |
| `pid` | integer \| null | 否 | 调用方提供的进程号，供人工排查。CLI 按最近心跳计算 `stale` |

## CLI 入口

由 `spec-first session` 子命令提供：

```bash
spec-first session register   [--id <id>] [--agent-kind <kind>] [--scope-hint <text>] [--host-marker <path>] [--pid <pid>] [--json]
spec-first session heartbeat  --id <id> [--json]
spec-first session unregister --id <id> [--json]
spec-first session list       [--json] [--include-stale]
```

`session list` 默认隐藏 stale（`last_heartbeat_at` 距今 > 24h）记录；
`--include-stale` 输出全部并标注 `stale: true`。

## Stale 判定

`last_heartbeat_at` 距系统当前时间 > 24h 视为 stale。CLI 不自动删除
stale 文件——清理由 LLM advisory 提示用户进行，避免脚本越过语义边界。

## Consumer 协议

用户或 agent 可按需运行 `session list --json` 查询同一工作树的登记。`active_count` 只统计结构有效且心跳未过期的记录。主题可能重叠时，先核对当前任务、改动文件与实际写入方，再决定如何协作。`session list --include-stale` 可用于排查过期登记。

会话目录属于本地运行状态。普通上下文会排除该目录，场景指纹也会把其中的路径排除在影响源码的改动之外。跨会话接手时，从选定的项目产物核对目标、已定行为、证据和剩余工作，按当前用户授权决定下一步。`scope_hint` 与心跳只能提供并行活动线索。

## 失败模式

| reason_code | 触发 | 处理 |
|---|---|---|
| `session-already-registered` | 同 `session_id` 重复 register | CLI exit 1，由调用方决定换 id 或 unregister 旧记录 |
| `session-field-invalid` | advisory 字段不满足轻量边界，例如 `host_marker_path` 不是 repo-relative path，或 `scope_hint` 包含路径逃逸信号 | CLI exit 1，由调用方改用安全字段或省略该字段 |
| `session-not-found` | unregister/heartbeat 找不到对应 id | CLI exit 1，提示先 register |
| `session-schema-invalid` | JSON 可读但内容不符 schema | `list` 将该条目标为 `invalid` 并排除出 `active_count`，原文件保留 |

## 与角色契约的对齐

项目角色契约在 §2 界定写入授权，在 §3.1–3.3 区分轻量契约、语义判断与出口约束。这里的 CLI 负责记录与计数，模型解释可能的工作冲突，写入与清理仍服从受影响工作树的授权。[项目角色契约](../../methodology/结构化项目角色契约.md)

会话记录的字段与版本以源码中的 schema 为准。[spec-first-session.schema.json](../../../src/cli/contracts/session/spec-first-session.schema.json)
