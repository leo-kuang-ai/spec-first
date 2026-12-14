'use strict';

const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// 探针只检查一跳可达和执行所需的标识，不能判定模型是否会正确使用它们。
if (process.argv[2] === 'probe') {
  const target = process.env.HARDEN_TARGET_FILE;
  const entry = fs.readFileSync(target, 'utf8');
  assert.ok(entry.includes('--bench-receipt') && entry.includes('--ratchet'));
  const documents = [entry];
  for (const match of entry.matchAll(/\]\((references\/[^)]+)\)/g)) {
    documents.push(fs.readFileSync(path.join(path.dirname(target), match[1]), 'utf8'));
  }
  const tokens = new Set(documents.join('\n').split(/[^\w-]+/));
  for (const token of ['HARDEN_TARGET_FILE', 'HARDEN_TARGET_FILES', 'HARDEN_WORKSPACE', 'HARDEN_OUTPUT_DIR',
    'HARDEN_METRICS_FILE', '--allow-eval-edits', '--allow-modified-ruler', '--allow-baseline-ruler-failure',
    '--allow-pass-regression', '--strict-pareto', 'metrics_missing_on_candidate', 'receipt_inconsistent',
    'external_ref_unbound', 'hot_followed_est_tokens_delta', 'hot_followed_byte_delta', 'ratchet_hot_bloat']) {
    assert.ok(tokens.has(token), `缺少 ${token}`);
  }
  return;
}

const root = path.resolve(__dirname, '../../../..');
const skill = 'skills/spec-harden';
const routes = 'src/cli/contracts/workflow-entry-budget.json';
const admission = 'skills/spec-optimize/scripts/measurement-admission.cjs';
const archive = path.relative(root, __dirname);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-replay-'));
const repo = path.join(temp, 'repo');
const baseline = path.join(temp, 'baseline.json');
const receipt = path.join(temp, 'receipt.json');
const source = path.join(repo, skill);
const hash = data => createHash('sha256').update(data).digest('hex');
const read = file => fs.readFileSync(path.join(__dirname, file));

// 原准备程序的字节也绑定在准入摘要内，隔离重放时只恢复冻结的输入。
function prepare(...args) {
  return execFileSync(process.execPath, [path.join(repo, archive, 'prepare.cjs'), ...args], {
    env: { ...process.env, NODE_PATH: path.join(root, 'node_modules') },
  });
}

function checkObservations() {
  const protocol = require('./protocol.json');
  const frozen = require('./frozen-harness.json');
  const digest = manifest => `sha256:${hash(JSON.stringify(manifest))}`;
  assert.equal(digest(frozen), protocol.harness_identity);
  assert.deepEqual(require('./allow-ab-input.json').admission, protocol);

  // 模型题面只注入入口。后续 CLI 可以独立复测，其余输入仍须逐项符合原登记。
  const scripts = {};
  for (const file of ['scripts/harden-ir.cjs', 'scripts/probe-results.cjs']) {
    scripts[file] = `sha256:${hash(fs.readFileSync(path.join(source, file)))}`;
  }
  const live = { ...frozen, files: { ...frozen.files, ...scripts } };
  const current = JSON.parse(prepare('protocol'));
  assert.deepEqual(current, { ...protocol, harness_identity: digest(live) });
  console.log(JSON.stringify({ name: 'harness', registered: protocol.harness_identity,
    replay: current.harness_identity, scripts }));
  const approval = execFileSync(process.execPath, [path.join(repo, admission), 'allow-ab',
    '--input', path.join(__dirname, 'allow-ab-input.json')]);
  const gate = JSON.parse(approval);
  assert.deepEqual(gate, require('./allow-ab.json'));
  const { observations, admission_sha256 } = require('./observations.json');
  assert.equal(gate.admission_sha256, admission_sha256);
  assert.equal(new Set(observations.map(row => row.thread_sha256)).size, 18);
  const rows = new Map(observations.map(row => [row.name, row]));
  assert.equal(rows.size, 18);
  const design = require('./design.json');
  const supplement = require('./supplement.json');
  assert.equal(supplement.admission_sha256, admission_sha256);
  assert.deepEqual(supplement.schedule, design.paired);
  const paired = Object.entries(design.paired).flatMap(([id, order]) => [...order].map(arm => [id, arm]));
  assert.deepEqual(paired.map((_, index) => {
    const row = rows.get(`ab-${index + 1}`);
    return [row.case, row.arm];
  }), paired);
  for (const row of observations) {
    assert.equal(hash(row.answer), row.answer_sha256);
    assert.equal(row.exit_code, 0);
    assert.equal(row.workspace_empty_before_and_after, true);
    assert.equal(row.gateway.served_model, design.environment.served_model);
    assert.equal(row.gateway.effort, design.environment.reasoning_effort);
    assert.equal(row.gateway.swapped, 'false');
    if (row.arm === 'judge') {
      const grades = JSON.parse(row.answer);
      const controls = { pos: [false, 0], neg: [true, 0], extra: [false, 1] };
      for (const [name, expected] of Object.entries(controls)) {
        const id = Object.keys(row.ids).find(key => row.ids[key] === name);
        assert.deepEqual(grades[id].slice(0, 2), expected);
      }
      continue;
    }
    assert.equal(row.decision, row.answer.split('\n')[0]);
    assert.equal(hash(prepare('prompt', row.arm, row.case)), row.prompt_sha256);
    const judge = rows.get(`judge-${row.name.slice(0, 2)}`);
    const id = Object.keys(judge.ids).find(key => judge.ids[key] === row.name);
    const grade = JSON.parse(judge.answer)[id];
    assert.deepEqual(grade.slice(0, 2), [row.critical_failure, row.unsupported_extra_cut]);
  }
  for (const [roundIndex, order] of design.aa.entries()) {
    const round = `aa${roundIndex + 1}`;
    const result = JSON.parse(read(`${round}-result.json`));
    assert.deepEqual(result.source_runs.map(run => run.case_id), order);
    let score = 0;
    for (const [index, run] of result.source_runs.entries()) {
      const row = rows.get(`${round}-${index + 1}`);
      assert.equal(row.arm, 'A');
      assert.equal(row.thread_sha256, hash(run.run_id));
      assert.equal(row.answer_sha256, run.answer_sha256);
      assert.equal(row.case, run.case_id);
      assert.equal(row.critical_failure, run.critical_failure);
      assert.equal(row.unsupported_extra_cut, run.unsupported_extra_cut);
      score += row.unsupported_extra_cut;
    }
    assert.equal(result.source_runs.length, 4);
    assert.equal(score, result.score);
  }
  const trials = observations.filter(row => row.name.startsWith('ab-'));
  const scores = { A: 0, B: 0 };
  for (const row of trials) scores[row.arm] += row.unsupported_extra_cut;
  console.log(JSON.stringify({ name: 'supplement', scores, delta: scores.A - scores.B,
    critical_failures: trials.filter(row => row.critical_failure).map(row => row.name) }));
}

function harden(command, ...args) {
  const result = spawnSync(process.execPath, [path.join(source, 'scripts/harden-ir.cjs'),
    command, '--repo', repo, ...args], { cwd: repo, encoding: 'utf8' });
  if (result.error) throw result.error;
  const data = JSON.parse(result.stdout);
  if (command !== 'verify') assert.equal(result.status, 0, result.stderr || result.stdout);
  return { status: result.status, data, raw: result.stdout };
}

function seal(name, entry, reference) {
  const patch = path.join(temp, name);
  const staged = path.join(patch, skill);
  fs.mkdirSync(staged, { recursive: true });
  fs.writeFileSync(path.join(staged, 'SKILL.md'), entry);
  if (reference) {
    fs.mkdirSync(path.join(staged, 'references'), { recursive: true });
    fs.writeFileSync(path.join(staged, 'references/verification-and-sealing.md'), reference);
  }
  const bench = harden('bench', '--baseline', baseline, '--cand-dir', patch,
    '--target-rel', `${skill}/SKILL.md`, '--cmd', 'node probe.cjs probe', '--k', '1');
  fs.writeFileSync(receipt, bench.raw);
  fs.cpSync(staged, source, { recursive: true });
  const { status, data } = harden('verify', '--tier', '0', '--baseline', baseline,
    '--bench-receipt', receipt, '--ratchet', '--json');
  assert.equal(data.receipt_verified, true);
  assert.equal(status, data.passed ? 0 : 1);
  const [probe] = bench.data.matrix;
  console.log(JSON.stringify({ name, entry: hash(entry), reference: reference && hash(reference),
    verdict: bench.data.verdict, passes: [probe.arm_a_baseline.pass_count, probe.arm_b_candidate.pass_count],
    efficiency: bench.data.context_efficiency, coverage: bench.data.efficiency_coverage,
    verify_exit: status, hot_bytes: data.active_hot_bytes, followed_delta: data.hot_followed_byte_delta,
    token_delta: data.hot_followed_est_tokens_delta, tier_changes: data.tier_changes, degraded: data.degraded,
    errors: data.errors, warnings: data.warnings }));
  fs.copyFileSync(path.join(__dirname, 'frozen-entry.txt'), path.join(source, 'SKILL.md'));
  fs.rmSync(path.join(source, 'references'), { recursive: true, force: true });
  return data;
}

try {
  for (const file of [admission, routes, `${skill}/scripts`, `${skill}/evals`, `${skill}/THIRD_PARTY_NOTICES.md`,
    `${archive}/prepare.cjs`, `${archive}/design.json`, `${archive}/rubric.md`]) {
    fs.cpSync(path.join(root, file), path.join(repo, file), { recursive: true });
  }
  fs.writeFileSync(path.join(source, 'SKILL.md'), read('frozen-entry.txt'));
  fs.writeFileSync(path.join(source, 'evals/eval.yaml'), read('frozen-eval.yaml'));
  fs.copyFileSync(__filename, path.join(repo, 'probe.cjs'));
  checkObservations();
  const scan = harden('scan', '--scope', skill, '--routes', routes, '--json');
  fs.writeFileSync(baseline, scan.raw);
  assert.ok(seal('B', prepare('candidate')).passed);
  const entry = fs.readFileSync(path.join(root, skill, 'SKILL.md'));
  const reference = fs.readFileSync(path.join(root, skill, 'references/verification-and-sealing.md'));
  const current = seal('worktree', entry, reference);
  const repair = seal('repair', entry, read('candidate/verification-and-sealing.md'));
  if (!current.passed || !repair.passed) process.exitCode = 1;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
