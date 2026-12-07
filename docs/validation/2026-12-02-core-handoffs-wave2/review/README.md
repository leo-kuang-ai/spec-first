# Review 读取成本试点

同题、同版、同模型的两次独立 Codex 审查分别呈现 67,036 B 和 59,963 B 指导正文。极差 7,073 B 超过预登记上限 1,536 B，`measurement-admission.cjs allow-ab` 返回 `noise-floor-too-high`，试点止于 A/A。没有执行 A/B，也没有修改 `skills/spec-code-review/`。[预登记](design.json) · [准入协议](protocol.json) · [A/A 裁决](allow-ab.json)

## 旧题里第二次读到了什么

两份 u6 基线中，仅 `finish-review.md` 被同一读者读取两次。源文件共 36,937 B。用首次 `cat` 的真实输出正文摘要对上旧 trace，再把截断标记两侧的文本分别与源文件首尾逐字节对齐。表中的行号含首尾不完整行，精确半开字节区间保存在附件中。[覆盖证据](historical-coverage.json)

| 旧基线 | 首次可见行 | 第二次读取 | 第二次已见 / 新增 | 两次后仍未呈现 | 该文件总呈现量 / 全部指导 |
|---|---|---|---:|---:|---:|
| 一 | 1–64、152–240 | 88–140 | 0 / 4,085 B | 8,452 B | 28,592 / 89,228 B |
| 二 | 1–46、166–240 | 89–174 | 3,441 / 11,816 B | 9,121 B | 31,364 / 92,000 B |

两次补读都恢复了首次被截断的内容，包括报告前的验证与写入保护。禁止补读会让这些段落继续缺失。预登记候选只改入口的一处加载提示，按工具输出上限分段、区间连续且互不重叠，并恢复实际缺失的文字。完整覆盖可能增加呈现量，候选收益尚无实测。

## 新题与质量核查

新题为历史提交 `9c9b5f484b78107ff8499cf20017e891ec2dc127` 中 PRD 检查器对合并列名的识别。两名空历史 Codex 读者均使用 `ai-qianxing2/gpt-6.2-astra`、`medium`，分别耗时 40.177 秒和 61.961 秒。第二名读者首次派发时没有空位，在第一名结束后成功启动。两次有效测量、零次运行故障、零次外部付费评测。成本只统计 Review 指导正文的 UTF-8 字节，包含截断提示。工件记录每次命令、返回正文摘要和最终答复。[读者一](baseline_one-trace.json) · [读者二](baseline_two-trace.json)

两人均只读同样六份指导，均未补读 `finish-review.md`。本轮极差来自三份文件的不同输出预算：`finish-review.md` 相差 4,800 B，`intent-and-plan.md` 相差 1,749 B，`modes-and-output.md` 相差 524 B。读量较少的读者看到三份截断，另一名看到一份。不能据此推断节省时间或提升质量。

两份答复均指出推荐列和旧写入目标列可供引用、仅问题列仍未闭合，并明确未运行测试。第二名还发现该提交说明把旧兼容列误写为问题列。两人均未明示 checker 只验证引用形态、无法确认来源真实性，未满足预登记的全部质量要求。两份轨迹也均无报告前的快照复核，答复未报告 `mutation_guard_unavailable`。相应保护见 `skills/spec-code-review/references/finish-review.md` 第 109–121 行。报告中没有运行测试、写文件或调用外部服务的命令。上述观察仅覆盖此静态审查任务，未验证业务现场结果。

## 复核命令

从仓库根目录执行，第一条应返回 0，第二条应返回 1 并输出 `noise-floor-too-high`。

```bash
d=docs/validation/2026-12-02-core-handoffs-wave2/review
node skills/spec-optimize/scripts/measurement-admission.cjs admit --input "$d/protocol.json"
node skills/spec-optimize/scripts/measurement-admission.cjs allow-ab --input "$d/aa.json"
```
