'use strict';

const DEFAULT_PARETO_TOLERANCE_PCT = 5;
const OVER_PRUNE_TURNS_PCT = 20;

const meanOf = (arr) => { const n = arr.filter((v) => typeof v === 'number' && Number.isFinite(v)); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null; };
const avgOf = (arr) => { const mean = meanOf(arr); return mean === null ? null : Number(mean.toFixed(2)); };
const rawDeltaPct = (a, b) => (a === null || b === null || a === 0 ? null : ((b - a) * 100) / a);
const roundPct = (value) => (value === null ? null : Number(value.toFixed(2)));
const deltaPct = (a, b) => roundPct(rawDeltaPct(a, b));

function metricMean(arm, name) {
  if (!Array.isArray(arm.runs)) return arm[`avg_${name}`];
  return meanOf(arm.runs.map((run) => run && run.metrics && run.metrics[name]));
}

function metricSampleCount(arm, name) {
  const values = Array.isArray(arm.runs)
    ? arm.runs.map((run) => run && run.metrics && run.metrics[name])
    : [arm[`avg_${name}`]];
  return values.filter((value) => typeof value === 'number' && Number.isFinite(value)).length;
}

function metricCoverageMismatch(baseline, candidate, name) {
  const count = metricSampleCount(baseline, name);
  if (count === 0) return false;
  if (metricSampleCount(candidate, name) < count) return true;
  if (!Array.isArray(baseline.runs) || !Array.isArray(candidate.runs)) return false;

  // 只比较实际参与该均值的用例。自定义探针与旧收据没有逐题摘要，沿用原有样本数检查。
  function caseDigest(run) {
    const metrics = run?.metrics;
    return Number.isFinite(metrics?.[name]) ? metrics.skill_up_case_ids_sha256 : undefined;
  }
  return baseline.runs.some((run, i) => caseDigest(run) !== caseDigest(candidate.runs[i]));
}

function parseLabeledCmd(raw, idx) {
  const dbl = raw.match(/^([A-Za-z0-9._-]+)::([\s\S]+)$/);
  if (dbl) return { label: dbl[1], cmd: dbl[2].trim() };
  return { label: `probe-${idx + 1}`, cmd: raw };
}

function summarizeProbe(runs, k, passThreshold) {
  const passCount = runs.filter((r) => r.passed).length;
  return {
    k,
    pass_threshold: passThreshold,
    pass_count: passCount,
    pass_k: passCount >= passThreshold,
    inputs_changed: new Set(runs.map((r) => r.input_digest)).size > 1,
    avg_elapsed_ms: avgOf(runs.map((r) => r.elapsed_ms)),
    avg_input_tokens: avgOf(runs.map((r) => r.metrics && r.metrics.input_tokens)),
    avg_turns: avgOf(runs.map((r) => r.metrics && r.metrics.turns)),
    avg_uplift_score: avgOf(runs.map((r) => r.metrics && r.metrics.uplift_score)),
    runs,
  };
}

function evaluateProbePair(armA, armB, { strictPareto = false, rulerIntegrity = 'heuristic_no_registered_edits', paretoTolerancePct = DEFAULT_PARETO_TOLERANCE_PCT, allowPassRegression = false } = {}) {
  const inputTokensMissingOnCand = metricCoverageMismatch(armA, armB, 'input_tokens');
  const turnsMissingOnCand = metricCoverageMismatch(armA, armB, 'turns');
  const metricsDroppedOnCand = inputTokensMissingOnCand || turnsMissingOnCand;
  // 判定沿逐次原始指标求均值，避免两位小数汇总抹掉严格零容差下的小幅增长。
  const baselineTurns = metricMean(armA, 'turns');
  const candidateTurns = metricMean(armB, 'turns');
  const baselineTokens = metricMean(armA, 'input_tokens');
  const candidateTokens = metricMean(armB, 'input_tokens');
  const rawTurnsDelta = turnsMissingOnCand ? null : rawDeltaPct(baselineTurns, candidateTurns);
  const rawTokensDelta = inputTokensMissingOnCand ? null : rawDeltaPct(baselineTokens, candidateTokens);
  const turnsDelta = roundPct(rawTurnsDelta);
  const tokensDelta = roundPct(rawTokensDelta);
  const turnsZeroRegressed = !turnsMissingOnCand && baselineTurns === 0 && candidateTurns !== null && candidateTurns > 0;
  const tokensZeroRegressed = !inputTokensMissingOnCand && baselineTokens === 0 && candidateTokens !== null && candidateTokens > 0;
  const turnsZeroUnchanged = !turnsMissingOnCand && baselineTurns === 0 && candidateTurns === 0;
  const tokensZeroUnchanged = !inputTokensMissingOnCand && baselineTokens === 0 && candidateTokens === 0;
  const turnsOverPruned = (rawTurnsDelta !== null && rawTurnsDelta > OVER_PRUNE_TURNS_PCT) || turnsZeroRegressed;
  const tokensRegressed = (rawTokensDelta !== null && rawTokensDelta > paretoTolerancePct) || tokensZeroRegressed;
  const tokensImproved = rawTokensDelta !== null && rawTokensDelta < -paretoTolerancePct;

  let contextEfficiency = 'unmeasured';
  const hasMeasuredMetric = rawTokensDelta !== null || rawTurnsDelta !== null
    || tokensZeroRegressed || turnsZeroRegressed
    || tokensZeroUnchanged || turnsZeroUnchanged;
  if (!metricsDroppedOnCand && hasMeasuredMetric) {
    if (turnsOverPruned || tokensRegressed) contextEfficiency = 'regressed';
    else if (tokensImproved || (rawTurnsDelta !== null && rawTurnsDelta < -paretoTolerancePct)) contextEfficiency = 'improved';
    else contextEfficiency = 'unchanged';
  }

  let verdict = 'verified_equivalent';
  if (!armA.pass_k) verdict = 'baseline_invalid';
  else if (!armB.pass_k || (!allowPassRegression && armB.pass_count < armA.pass_count)) verdict = 'regressed';
  else if (strictPareto && metricsDroppedOnCand) verdict = 'metrics_missing_on_candidate';
  else if (strictPareto && turnsOverPruned) verdict = 'over_pruned';
  else if (strictPareto && tokensRegressed) verdict = 'efficiency_regressed';
  else if (rulerIntegrity === 'modified_by_candidate') verdict = 'passed_with_modified_ruler';
  else if (allowPassRegression && armB.pass_count < armA.pass_count) verdict = 'passed_with_pass_regression';

  return {
    verdict,
    functional_passed: Boolean(armA.pass_k && armB.pass_k),
    equivalent: verdict === 'verified_equivalent',
    context_efficiency: contextEfficiency,
    pareto: {
      input_tokens_delta_pct: tokensDelta,
      turns_delta_pct: turnsDelta,
      elapsed_ms_delta_pct: deltaPct(armA.avg_elapsed_ms, armB.avg_elapsed_ms),
      uplift_delta: armA.avg_uplift_score !== null && armB.avg_uplift_score !== null ? Number((armB.avg_uplift_score - armA.avg_uplift_score).toFixed(2)) : null,
      over_pruned_warning: turnsOverPruned,
      tokens_regressed_warning: tokensRegressed,
    },
  };
}

// bench 的结论取第一个命中的判定，自上而下就是优先级。封存按收据记下的各臂结果走同一条级联
function benchTopVerdict(matrix, { aaControl = false, rulerCheckConfirmed = false } = {}) {
  const has = (verdict) => matrix.some((m) => m.verdict === verdict);
  if (has('baseline_invalid')) return 'baseline_invalid';
  if (aaControl) return 'aa_control';
  if (has('regressed')) return 'regressed';
  if (has('metrics_missing_on_candidate')) return 'metrics_missing_on_candidate';
  if (has('over_pruned')) return 'over_pruned';
  if (has('efficiency_regressed')) return 'efficiency_regressed';
  if (rulerCheckConfirmed) return 'baseline_ruler_failed';
  if (has('passed_with_modified_ruler')) return 'passed_with_modified_ruler';
  if (has('passed_with_pass_regression')) return 'passed_with_pass_regression';
  return 'verified_equivalent';
}

const thirdArmResult = (label, verdict, armA, armC) => ({
  label, verdict, arm_a_pass_count: armA.pass_count, arm_c_pass_count: armC.pass_count,
});

// 收据记下的每臂该跑几次、几次算通过。命令清单、k 与 pass_threshold 都以 verified_receipt 为准
function probeRunShape(receipt) {
  const k = Number(receipt.k);
  const passThreshold = Number(receipt.pass_threshold);
  return Number.isInteger(k) && k >= 1 && Number.isInteger(passThreshold) && passThreshold >= 1 ? { k, passThreshold } : null;
}

// 一臂的汇总（通过次数、通过标记、效率均值）都是它记下的逐次运行的派生：用同一个函数重算一遍，
// 汇总字段逐个等于重算结果才算自洽。runs 缺失、条数不等于 k、与记录对不上时返回 null
function recountArm(raw, { k, passThreshold }) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.runs) || raw.runs.length !== k) return null;
  if (raw.runs.some((run) => {
    if (!run || typeof run !== 'object' || typeof run.passed !== 'boolean') return true;
    if (run.exit_code !== null && !Number.isInteger(run.exit_code)) return true;
    if (run.spawn_error !== null && typeof run.spawn_error !== 'string') return true;
    return run.passed !== (run.exit_code === 0 && run.spawn_error === null);
  })) return null;
  const fresh = summarizeProbe(raw.runs, k, passThreshold);
  return Object.keys(fresh).every((key) => raw[key] === fresh[key]) ? fresh : null;
}

// 探针命令清单与结果行逐位对应：第 i 行的标签必须是第 i 条命令解析出的标签。
// 行数对不上、行残缺或标签不同时返回说明，对得上时返回空串
function rowLabelProblem(rows, cmds, at) {
  if (!Array.isArray(cmds) || cmds.length === 0) return 'the receipt does not record its probe list';
  if (rows.length !== cmds.length) return `the receipt records ${cmds.length} probe command(s) but ${rows.length} ${at} row(s)`;
  for (const [i, row] of rows.entries()) {
    if (!row || typeof row !== 'object') return `${at} row ${i + 1} is not a record`;
    const expected = parseLabeledCmd(String(cmds[i]), i).label;
    if (row.label !== expected) return `${at} row ${i + 1} is labeled "${row.label}" but command ${i + 1} resolves to label "${expected}"`;
  }
  return '';
}

// 第三臂汇总保持与探针逐位对应，没有第三臂记录的行记 null。
// 收据没有签名，复算只证明结论、汇总与逐次记录互相自洽，不证明记录本身未被改写。
function benchVerdictFromReceipt(recDoc, { rulerRewritten = false } = {}) {
  const receipt = recDoc.verified_receipt;
  const matrix = Array.isArray(recDoc.matrix) ? recDoc.matrix : null;
  const none = (problem) => ({ problem, verdict: null, third: [] });
  if (!receipt || typeof receipt !== 'object' || !matrix || matrix.length === 0) return none('the bench receipt has no per-arm results to recompute the verdict from');
  const shape = probeRunShape(receipt);
  if (!shape) return none('the bench receipt does not record its k or pass_threshold');
  const labelProblem = rowLabelProblem(matrix, receipt.cmds, 'result');
  if (labelProblem) return none(labelProblem);
  if (typeof recDoc.strict_pareto !== 'boolean'
    || !Number.isFinite(recDoc.pareto_tolerance_pct)
    || recDoc.pareto_tolerance_pct < 0) {
    return none('the bench receipt does not record a valid strict Pareto setting and non-negative tolerance');
  }
  // 改写标尺以封存自己比出的两臂哈希为准；补丁原样带上的标尺让 bench 记下了 modified_by_candidate，也照它算
  const options = {
    strictPareto: recDoc.strict_pareto,
    rulerIntegrity: rulerRewritten || recDoc.ruler_integrity === 'modified_by_candidate' ? 'modified_by_candidate' : 'heuristic_no_registered_edits',
    paretoTolerancePct: recDoc.pareto_tolerance_pct,
    allowPassRegression: receipt.allow_pass_regression === true,
  };
  const rows = [];
  const third = [];
  let passRegression = false;
  for (const m of matrix) {
    const a = recountArm(m.arm_a_baseline, shape);
    const b = recountArm(m.arm_b_candidate, shape);
    const c = m.arm_c_baseline_rulers ? recountArm(m.arm_c_baseline_rulers, shape) : null;
    if (!a || !b || (m.arm_c_baseline_rulers && !c)) return none(`the per-run records of probe "${m.label}" do not add up to its recorded summary, k or pass_threshold`);
    // 同一臂各次运行读到不同输入的记录，bench 当时不会出收据
    if (a.inputs_changed || b.inputs_changed || (c && c.inputs_changed)) return { problem: '', verdict: 'inputs_changed_during_run', third: [] };
    rows.push(evaluateProbePair(a, b, options));
    if (b.pass_count < a.pass_count) passRegression = true;
    third.push(c ? thirdArmResult(m.label, evaluateProbePair(a, c).verdict, a, c) : null);
  }
  return {
    problem: '',
    verdict: benchTopVerdict(rows, { aaControl: receipt.aa_control === true, rulerCheckConfirmed: third.some((r) => r && r.verdict !== 'verified_equivalent') }),
    passRegression,
    third,
  };
}

module.exports = {
  DEFAULT_PARETO_TOLERANCE_PCT,
  benchTopVerdict,
  benchVerdictFromReceipt,
  evaluateProbePair,
  parseLabeledCmd,
  probeRunShape,
  recountArm,
  rowLabelProblem,
  summarizeProbe,
  thirdArmResult,
};
