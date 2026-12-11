'use strict';

const DEFAULT_PARETO_TOLERANCE_PCT = 5;
const OVER_PRUNE_TURNS_PCT = 20;

const avgOf = (arr) => { const n = arr.filter((v) => typeof v === 'number' && Number.isFinite(v)); return n.length ? Number((n.reduce((a, b) => a + b, 0) / n.length).toFixed(2)) : null; };
const deltaPct = (a, b) => (a === null || b === null || a === 0 ? null : Number((((b - a) * 100) / a).toFixed(2)));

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
  const turnsDelta = deltaPct(armA.avg_turns, armB.avg_turns);
  const tokensDelta = deltaPct(armA.avg_input_tokens, armB.avg_input_tokens);
  const turnsOverPruned = turnsDelta !== null && turnsDelta > OVER_PRUNE_TURNS_PCT;
  const tokensRegressed = tokensDelta !== null && tokensDelta > paretoTolerancePct;
  const tokensImproved = tokensDelta !== null && tokensDelta < -paretoTolerancePct;
  const metricsDroppedOnCand = (armA.avg_input_tokens !== null && armB.avg_input_tokens === null) || (armA.avg_turns !== null && armB.avg_turns === null);

  let contextEfficiency = 'unmeasured';
  if (tokensDelta !== null || turnsDelta !== null) {
    if (turnsOverPruned || tokensRegressed) contextEfficiency = 'regressed';
    else if (tokensImproved || (turnsDelta !== null && turnsDelta < -paretoTolerancePct)) contextEfficiency = 'improved';
    else contextEfficiency = 'unchanged';
  }

  let verdict = 'verified_equivalent';
  if (!armA.pass_k) verdict = 'baseline_invalid';
  else if (!armB.pass_k || (!allowPassRegression && armB.pass_count < armA.pass_count)) verdict = 'regressed';
  else if (rulerIntegrity === 'modified_by_candidate') verdict = 'passed_with_modified_ruler';
  else if (allowPassRegression && armB.pass_count < armA.pass_count) verdict = 'passed_with_pass_regression';
  else if (strictPareto && metricsDroppedOnCand) verdict = 'metrics_missing_on_candidate';
  else if (strictPareto && turnsOverPruned) verdict = 'over_pruned';
  else if (strictPareto && tokensRegressed) verdict = 'efficiency_regressed';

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
  if (rulerCheckConfirmed) return 'baseline_ruler_failed';
  if (has('metrics_missing_on_candidate')) return 'metrics_missing_on_candidate';
  if (has('over_pruned')) return 'over_pruned';
  if (has('efficiency_regressed')) return 'efficiency_regressed';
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
  if (raw.runs.some((r) => !r || typeof r !== 'object')) return null;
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
  // 改写标尺以封存自己比出的两臂哈希为准；补丁原样带上的标尺让 bench 记下了 modified_by_candidate，也照它算
  const options = {
    strictPareto: recDoc.strict_pareto === true,
    rulerIntegrity: rulerRewritten || recDoc.ruler_integrity === 'modified_by_candidate' ? 'modified_by_candidate' : 'heuristic_no_registered_edits',
    paretoTolerancePct: Number.isFinite(recDoc.pareto_tolerance_pct) ? recDoc.pareto_tolerance_pct : DEFAULT_PARETO_TOLERANCE_PCT,
    allowPassRegression: receipt.allow_pass_regression === true,
  };
  const rows = [];
  const third = [];
  for (const m of matrix) {
    const a = recountArm(m.arm_a_baseline, shape);
    const b = recountArm(m.arm_b_candidate, shape);
    const c = m.arm_c_baseline_rulers ? recountArm(m.arm_c_baseline_rulers, shape) : null;
    if (!a || !b || (m.arm_c_baseline_rulers && !c)) return none(`the per-run records of probe "${m.label}" do not add up to its recorded summary, k or pass_threshold`);
    // 同一臂各次运行读到不同输入的记录，bench 当时不会出收据
    if (a.inputs_changed || b.inputs_changed || (c && c.inputs_changed)) return { problem: '', verdict: 'inputs_changed_during_run', third: [] };
    rows.push(evaluateProbePair(a, b, options));
    third.push(c ? thirdArmResult(m.label, evaluateProbePair(a, c).verdict, a, c) : null);
  }
  return {
    problem: '',
    verdict: benchTopVerdict(rows, { aaControl: receipt.aa_control === true, rulerCheckConfirmed: third.some((r) => r && r.verdict !== 'verified_equivalent') }),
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
