# 验证与封存

缺本页时只读。权限见入口，参数、排除项与错误码查 `scripts/harden-ir.cjs`。

## 基线

仅 `scan --json` 传 `--routes <contract.json>`。`must_read` 计热、`on_demand` 计冷。封存核对合同哈希，首次链接的按需文件计热。目录不展开，`outside_repo` 只记路径。先修复 `unreadable_inputs`。遇旧格式或 `baseline_route_measurement_stale`，保留旧产物，按原合同重扫原版并重测。

## 对照

```bash
node "$HARDEN_IR" bench --repo <dir> --target-rel <rel> --cand-dir <patch> \
  --baseline <baseline.json> --cmd '<label>::<cmd>' > <receipt.json>
```

- A 须匹配 `--baseline` 清单，含仍引用的范围外文件和仓内外身份。补丁仅放改动文件和可选 `.harden-deleted.json`（仓库相对文件路径数组）。目标用真实路径，避开符号链接。单文件用 `--orig <orig.md> --cand <candidate.md>` 替换 `--cand-dir`。
- 只跑可信命令。隔离副本继承环境，`--repo` 链接 `node_modules`。读 `HARDEN_TARGET_FILE`、以平台路径分隔符连接的 `HARDEN_TARGET_FILES`、`HARDEN_WORKSPACE`、`HARDEN_OUTPUT_DIR`。可向 `HARDEN_METRICS_FILE` 写 `{"input_tokens":100,"turns":1}`。退出 0 通过，A 退出 126 或 127 为 `probe_not_runnable`。
- 已配置时用 `--cmd 'skill-up run <config> --output-dir "$HARDEN_OUTPUT_DIR"'`，失败用例须返回非零。缺工具按入口回退并报告缺测。`result.json` 只取指标，每项须在全部 `case_results` 中为有限非负数。逐次比对 `case_id` 及重复次数，缺编号时另核对题面。
- `--cmd` 可重复，标签忽略大小写仍须唯一。每臂默认 `--k 3`，昂贵评测可先 `--k 1`（无跨次输入校验）。两臂均须达到 `--pass-threshold`（默认 k），B 通过次数须 ≥ A。`aa_control` 只测同版噪声。`--overlay-exclude` 禁止遮住标尺。

## 修复与例外

模型或多文件失败查 `--keep-outputs-dir <dir>` 或 `skill-up compare`，至多修复一次。确定性单文件用原命令和 k 值二分，分段筛查各一次。`candidate_passed_on_retry` 仍须报告波动。

```bash
node "$HARDEN_IR" bisect --repo <dir> --target-rel <rel> --orig <orig.md> --cand <candidate.md> \
  --baseline <baseline.json> --cmd '<label>::<cmd>' --out <repaired.md> > <bisect.json>
```

- 二分成功后应用 `--out` 修复稿，封存传 `--bench-receipt <bisect.json>`。
- 例外须审阅反例并获授权。改删评测、测试、判分脚本或受影响 Skill 的 `assets/*.json` 须 `--allow-eval-edits`，最多为 `passed_with_modified_ruler`。混合改动以原标尺测非标尺改动，要求 C 通过数 ≥ A。封存须 `--allow-modified-ruler`，`baseline_ruler_failed` 还须 `--allow-baseline-ruler-failure`。
- 放宽通过次数须 `bench` 和封存均传 `--allow-pass-regression`，`bisect` 禁用。例外均不能绕过 `--strict-pareto`。

## 封存

按入口运行 `verify`。显式比例传 `--target <pct>`，未达即失败才加 `--enforce-target`。

- 本次原始收据须覆盖全部改删，含标尺和仍引用的范围外变动。封存从逐次记录复算各臂和结论，不重跑或认证来源。`receipt_inconsistent` 查 `passed`、`exit_code`、`spawn_error`、布尔 `strict_pareto` 和有限非负 `pareto_tolerance_pct`。旧二分收据缺 `baseline_suite` 须重跑。
- 严格模式下 B 缺 token 或轮次样本、用例覆盖不符均触发 `metrics_missing_on_candidate`，对应增量置空，效率记 `unmeasured`。零基线上升也算回退，百分比为空。
- 热区比例用估算 token，基线为零才用字节。两侧各计所链接的仓内范围外文件。`hot_followed_est_tokens_delta` 或 `hot_followed_byte_delta` 为正即 `ratchet_hot_bloat`。`hot_byte_delta` 仅含范围内。读完整 `tier_changes`，警告只列前十项。
- 逐项报告 `degraded` 中的例外、`receipt_baseline_unbound`、`overlay_excluded` 和 `external_ref_unbound`。未绑定内容不能计作节省。改链仓内普通文件，用补丁交付漏项后重测。
