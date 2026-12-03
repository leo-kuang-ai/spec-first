# 核心研发 Skill 交接 · Wave 1 执行记录

本次修改了代码审查报告模板中机器格式的定义地址，并增加一条防回归断言。独立源码复核确认：目标章节存在，JSON 附录前的人读模板逐字节相同。修前聚焦套件 1 项失败、5 项通过；修后模板与两个消费者套件共 52 项通过。

| 单元 | 观察与处置 |
|---|---|
| U1-a | 五组隔离消费回放完成，三组阻断的生命周期及交付调用均为零。页面和 Work 使用替身，清理路径使用生产函数。真实 UI 留待 U1-b。[逐组调用](browser.md) |
| U3 | 固定排名下只比较未交接；选第二名时接收方保全方向、原因及待证假设。样本为有提示的合成抽查。[双方原答](ideate.md) |
| U4 | 两份草稿各满足五项。真实 agy 首次文审发现三个缺口；额外读者在当前入口回放中保住两项服务要求，漏报一个零写入场景。所选原稿的服务数正确，本轮保留现行读序。现场首次起草使用 Brainstorm。[观察及来源](prd.md) |
| U6 | 引用修复采纳。自然轨迹证实 JSON 附录全段送达，A/A 噪声超过上限。保留原附录。[校准轨迹](u6-calibration.json) · [准入结果](u6-allow-ab.json) |

## U6 实测与复核

校准使用提交 `930c5692a` 的监看说明差异，当前源模板中 3,074 字节的附录全部出现在该读者收到的输出中。正式比较另取同一提交的 `validate-frontmatter.py` 非空差异。两名空历史读者在同一 Codex 宿主使用 `ai-qianxing2/gpt-6.2-astra`、`medium`，各自阅读指导、核对实际代码并交出本地报告。两者均识别以工单号起始的合法块文本被误拒。只在独立的 `spec-code-review` 指导读取上按工具实际输出正文计字节，包含重复读取和宿主截断提示；未将 diff、测试代码及工具包装头计入指导读量。[预登记](u6-design.json) · [协议](u6-protocol.json)

| 运行 | 实际指导读量 | 用时 | 成果 |
|---|---:|---:|---|
| A1 | 89,228 B | 173.4 秒 | [逐次读取](u6-baseline_one-trace.json) · [结果](u6-baseline_one-result.json) |
| A2 | 92,000 B | 148.3 秒 | [逐次读取](u6-baseline_two-trace.json) · [结果](u6-baseline_two-result.json) |

两次均在 300 秒内交卷。`admit` 接受协议，`allow-ab` 复核两个结果文件后返回 `noise-floor-too-high`。极差 2,772 B，预登记上限 1,536 B。按计划结束此候选。B 未运行，三例候选质量回归未触发；读量下降、成本下降及跨宿主收益均无比较结果。可在仓库根目录运行下列命令复算，第二条预期返回退出码 1。

```sh
node skills/spec-optimize/scripts/measurement-admission.cjs admit --input docs/validation/2026-12-02-core-handoffs/u6-protocol.json
node skills/spec-optimize/scripts/measurement-admission.cjs allow-ab --input docs/validation/2026-12-02-core-handoffs/u6-aa.json
```

取样任务另留下两个维护线索：监看首次轮询失败后下一次取得 `first-observation`，文案可限定已有持久观测的情形；`stale-write` 的块标量和续行解析在源提交上有误收、误拒样例。两项均来自取样时的源版本，由各自模块复核，不计入本次修复。
