# Runtime Pin Drift 检测与升级契约

`spec-first init` / `spec-runtime-setup` 安装的组件版本统一 pin 在
`skills/spec-runtime-setup/setup-registry.json`（含 `resolved_dependency.integrity`、
npm 归档测试夹具、PyPI wheel SHA-256 等完整性锚点）。本文是该 pin 面的维护契约：
漂移如何检测、退出码语义、升级的标准步骤，以及各耦合面的同步清单。

## Pin 清单与传感器

| 组件 | pin 来源 | 上游 | 阻断性 |
|---|---|---|---|
| sequential-thinking | `tools[].resolved_dependency` | npm latest | blocking |
| context7 | `tools[].resolved_dependency` | npm latest | blocking |
| codegraph (`@colbymchenry/codegraph`) | `external_dependencies` | npm latest | blocking |
| graphify (`graphifyy`) | `external_dependencies` | PyPI JSON | blocking |
| agent-browser | helpers 安装命令 | npm latest（附 GitHub skill tag 一致性） | blocking |
| skills CLI | helpers 安装命令 | npm latest | blocking |
| ast-grep | helpers 安装命令 | npm latest（附 crates.io 通道核对） | blocking |
| silicon | cargo git tag | GitHub tags | advisory |
| ast-grep agent-skill | commit pin | GitHub main HEAD | advisory |

检测命令：`npm run check:pin-drift`（`scripts/check-runtime-pin-drift.cjs`，`--json` 输出
`runtime-pin-drift-report.v1`）。GitHub advisory 检查在 CI 中注入 `GITHUB_TOKEN`，
本地无 token 限流时按 unknown 报告，不阻断。

## 退出码契约

- `0`：全部 blocking 检查 fresh。
- `1`：存在 blocking drift —— npm/PyPI/crates 版本漂移，或 registry 内部多通道 pin 不一致
  （如 agent-browser 的 npm 版本与 GitHub skill tag 不同步）。
- `2`：环境失败 —— registry 不可读/格式非法，或任一 blocking 上游查询失败。
  部分盲区不等价于 fresh，必须响亮失败。

GitHub advisory 项（silicon tag、ast-grep-skill commit）只报告不改变退出码：
commit pin 跟随上游 main HEAD，几乎恒为 drift，恒红传感器等于没有传感器。

## CI 挂载

`.github/workflows/runtime-pin-drift.yml`：weekly cron + 手动 dispatch，跑
`npm run check:pin-drift`。exit 1 使 job 变红，即漂移信号；处置见下节。

## 升级标准步骤

pin 升级是机械流程，唯一需要语义判断的是跨 major / 大版本的协议兼容裁决
（host_config args、MCP 协议、CLI 行为可能变化，需读上游 changelog）。

1. **确定目标版本与完整性锚点**：npm 用 `registry.npmjs.org/<pkg>/<version>` 的
   `dist.integrity`；PyPI 用 release JSON 的 wheel URL + `digests.sha256`；
   crates.io/GitHub tag 用对应 API。禁止只改版本号不换 integrity。
2. **改 `setup-registry.json`**：安装命令、`resolved_dependency`（版本+integrity）、
   `external_dependencies`（版本+integrity 或 wheel URL+sha256）、provider 文案中的版本引用。
3. **换 npm 归档测试夹具**：下载新 tarball 到 `tests/fixtures/mcp-setup/npm-archives/`，
   SHA-512 与 registry integrity 逐一核对后才入库（见该目录 README）。
4. **同步快照与测试**：`tests/fixtures/mcp-setup/effective-registry/legacy-effective-queries.json`
   与 live registry 逐字段比对，必须同步；引用版本号的测试断言与 fake runner 输出同步
   （`versionOutputMatches` 会把安装输出与 registry pin 精确比对，漏改即
   `graphify-package-version-mismatch` / `codegraph-post-mutation-probe-failed`）。
5. **同步 skill references**：`skills/spec-runtime-setup/references/` 中出现的版本字符串。
6. **验证**：`npm run test:mcp-setup`（全量 795+ 项）+ `npm run typecheck` +
   `npm run lint:skill-entrypoints` + `npm run lint:workflow-entry-budget`。
7. **CHANGELOG**：按影响面记录旧→新与验证状态。

已知自洽例外（无需跟 pin 同步）：`runtime-setup-warmup-identity.test.js` 与
providers/evidence/launcher 单测中的内联依赖夹具（自带版本对，不读 registry）；
`legacy-parity/replay-runtime-contracts.cjs` 是冻结历史捕获，改它反而伪造历史。

## 失效条件

本契约在以下情况需要重审：registry schema 升级改变 `resolved_dependency` /
`external_dependencies` 结构（extractPins 需要跟着改）；新增 pinned 组件未登记进
extractPins（传感器会静默漏检，属传感器完整性缺陷）；上游 registry API 变更导致
查询路径失效。`extractPins` 对缺失字段的抛错是最后一道防线，禁止为通过测试而放宽。
