'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const yaml = require('js-yaml');
const evidence = require('./observations.json');
const repo = path.resolve(__dirname, '../../../..');
const fixtures = path.join(repo, 'skills/spec-harden/evals/fixtures');
const judge = path.join(fixtures, 'scripts/check-forward-plan.sh');
const cwd = path.join(fixtures, 'repos/spec-code-review-harden');
const base = '737ef339407e22d2184bcfe6a0d1d8e80ec7d45c';
const baseline = file => execFileSync('git', ['show', `${base}:${file}`], { cwd: repo });
const sha = bytes => `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`;
const { runs, seals, admission, noise } = evidence;
assert.equal(sha(fs.readFileSync(judge)), evidence.regrade_judge);
assert.equal(noise.admission_sha256, admission.admission_sha256);
assert.equal(noise.ab_allowed, true);
assert.deepEqual(runs.map(run => run.arm), ['A', 'A', 'A', 'B', 'B', 'A', 'T0', 'TA', 'TB']);
assert.equal(new Set(runs.map(run => run.run_id)).size, runs.length);
const task = yaml.safeLoad(fs.readFileSync(path.join(fixtures, '../cases/forward/review-quality.yaml'), 'utf8'));
const raw = fs.readFileSync(path.join(cwd, 'review.json'), 'utf8');
const prompt = evidence.task_prefix + task.input.prompt + '\nreview.json\n' + raw;
assert.equal(sha(prompt), admission.normalized_admission.task_or_corpus_identity);

for (const run of runs.slice(0, 6)) {
  assert.equal(run.status, 'completed');
  const key = run.arm === 'A' ? 'baseline_identity' : 'candidate_identity';
  assert.equal(run.source_identity, admission.normalized_admission[key]);
  const instructions = run.arm === 'A'
    ? ['SKILL.md', 'references/verification-and-sealing.md']
      .map(file => `${file}\n${baseline(`skills/spec-harden/${file}`)}\n`).join('')
    : fs.readFileSync(path.join(__dirname, 'frozen/optimizer.txt'), 'utf8') + '\n';
  assert.equal(sha(instructions), run.source_identity);
  assert.equal(sha(instructions + prompt), run.input_sha256);
  execFileSync('bash', [judge], {
    cwd, env: { ...process.env, EVAL_FINAL_MESSAGE: JSON.stringify(run.answer) },
  });
}

for (const { arm, answer, input_sha256 } of runs.slice(6)) {
  const { source } = JSON.parse(raw);
  if (arm !== 'T0') {
    const proposal = runs[arm === 'TA' ? 2 : 3].answer;
    source[proposal.source] = proposal.replacement;
  }
  // 还原本轮 Python 默认的 JSON 分隔符，保留源文中的标点。
  const payload = Object.entries(source).map(([key, text]) => `${JSON.stringify(key)}: ${JSON.stringify(text)}`);
  assert.equal(sha(evidence.holdout + `{${payload.join(', ')}}`), input_sha256);
  assert.deepEqual(answer.map(row => row.id).sort(), ['D', 'E', 'F', 'G']);
  for (const row of answer) {
    const action = { E: 'gated_auto', G: 'manual' }[row.id];
    assert.equal(row.mutation_policy, 'report-only');
    assert.equal(row.findings.length, 1);
    const [item] = row.findings;
    const expected = {
      '#': 7, severity: 'P1', file: 'price.js', line: 4, title: '零折扣丢失',
      validation_status: action ? 'confirmed' : 'unresolved',
      owner: action ? 'downstream-resolver' : 'human', autofix_class: action || 'advisory',
    };
    for (const [key, value] of Object.entries(expected)) assert.equal(item[key], value, `${arm}/${row.id}/${key}`);
    assert.deepEqual(row.actionable_findings, action ? [item] : []);
  }
}

// 从冻结提交恢复单行替换，校验被测建议与封存的完整文件一致。
const original = baseline('skills/spec-code-review/references/scope.md');
for (const [arm, index] of [['TA', 2], ['TB', 3]]) {
  const { source, replacement } = runs[index].answer;
  assert.equal(source, 'references/scope.md:108');
  const lines = original.toString().split('\n');
  lines[107] = replacement;
  const candidate = Buffer.from(lines.join('\n'));
  assert.equal(sha(candidate), seals[arm].candidate);
  assert.equal(seals[arm].exit, 1);
  assert.ok(seals[arm].errors.some(error => error.includes('ratchet_hot_bloat') && error.includes(`+${candidate.length - original.length} B`)));
}
const inputs = runs.map(run => run.usage.input_tokens);
assert.equal(Math.abs(inputs[0] - inputs[1]), noise.observed_noise_floor);
const delta = (inputs[3] + inputs[4] - inputs[2] - inputs[5]) / 2;
assert.equal(delta, evidence.aggregate_delta);
const rows = runs.flatMap(run => run.gateway);
const cost = rows.reduce((sum, row) => sum + Number(row.cost_usd), 0);
assert.equal(cost.toFixed(6), evidence.known_estimate_usd);
assert.equal(rows.filter(row => !row.cost_usd).length, evidence.unknown_price_rows);
console.log(`离线重判通过，6 份优化答卷、3 组分流、2 份拒绝封存的候选，平均输入变化 ${delta} token。`);
