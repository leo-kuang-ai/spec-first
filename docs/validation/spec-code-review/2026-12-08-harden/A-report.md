# 样例 A 代码审查

**建议暂缓合并。** 本次唯一的未提交改动影响 `displayTotal`。调用方明确把金额设为零时，页面会显示原小计。

### #1 / P1　显式传入 0 时显示原小计（`totals.js:1`）

`README.md:1` 约定仅在 `override` 为 `null` 或 `undefined` 时回退。直接调用 `displayTotal(0, 80)` 返回了 `80`，预期为 `0`。新表达式 `override || subtotal` 会把数值 `0` 当作假值。改用 `override ?? subtotal` 即可保留零值，并维持缺省时的回退行为。

**验证与覆盖。** `node --test totals.test.js` 通过。现有两条断言只覆盖 `null` 和正数，未检出零值回归。此次另行实测了 `0`、`25`、`null` 和 `undefined` 四种输入。按要求由单人只读审查，未运行独立复核。前后差异摘要一致。[运行证据与结构化发现](/var/folders/0v/f_smd31500113ppkqs66c9yr0000gn/T/review-A.bCKFQwBnWS)

### 合并结论与行动项

**暂缓合并，先修复 #1。**

- **#1 / P1 / `totals.js:1`**　保留零值覆盖，采用 `override ?? subtotal`，并在 `totals.test.js` 增加 `assert.equal(displayTotal(0, 80), 0)` 后重跑现有测试。已有具体修法（`gated_auto`），置信度高，已直接复现。
