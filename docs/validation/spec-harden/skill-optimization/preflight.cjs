'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { runs } = require('./observations.json');

const repo = path.resolve(__dirname, '../../../..');
const cli = path.join(repo, 'skills/spec-harden/scripts/harden-ir.cjs');
const revision = '737ef339407e22d2184bcfe6a0d1d8e80ec7d45c';
const target = 'skills/spec-code-review';
const routes = 'src/cli/contracts/workflow-entry-budget.json';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-replay-'));
const tree = path.join(tmp, 'project');
const baseline = path.join(tmp, 'baseline.json');

function invoke(cwd, status, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, status, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

try {
  const run = (status, ...args) => invoke(tree, status, ...args);
  fs.mkdirSync(tree);
  const archive = execFileSync('git', ['archive', revision, routes, target], { cwd: repo, maxBuffer: 16 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-'], { cwd: tree, input: archive });
  const scan = run(0, 'scan', '--scope', target, '--routes', routes);
  fs.writeFileSync(baseline, JSON.stringify(scan));
  const entry = path.join(tree, target, 'references/scope.md');
  const original = fs.readFileSync(entry, 'utf8');
  const snapshot = require('../../../../skills/spec-harden/evals/fixtures/repos/spec-code-review-harden/review.json');
  const preview = status => run(status, 'preflight', '--repo', tree, '--baseline', baseline);
  assert.equal(preview(0).hot_followed_byte_delta, 0);
  for (const { arm, run_id, answer } of runs.slice(0, 6)) {
    assert.equal(answer.source, 'references/scope.md:108');
    const lines = original.split('\n');
    assert.equal(lines[107], snapshot.source[answer.source]);
    lines[107] = answer.replacement;
    const candidate = lines.join('\n');
    fs.writeFileSync(entry, candidate);
    const report = preview(1);
    assert.equal(report.static_ok, false);
    assert.deepEqual(report.changed_files, [`${target}/references/scope.md`]);
    assert.deepEqual(report.errors.map(error => error.split(':')[0]), ['ratchet_hot_bloat']);
    assert.equal(report.hot_followed_byte_delta, Buffer.byteLength(candidate) - Buffer.byteLength(original));
    console.log(run_id, arm, report.hot_followed_byte_delta, report.hot_followed_est_tokens_delta);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// 从原始源码还原去重夹具。复核归档收据后，再用默认目标重跑，排除人为比例的影响。
const { protocol, records, probe, trials } = require('./followup.json');
const { createHash } = require('node:crypto');
const sha = content => createHash('sha256').update(content).digest('hex');
const debug = 'skills/spec-debug/SKILL.md';
const reference = 'skills/spec-debug/references/pipeline-return.md';
const lines = execFileSync('git', ['show', `${revision}:${debug}`], { cwd: repo, encoding: 'utf8' }).split('\n').slice(0, 35);
const delivered = `${lines.join('\n')}\n`;
lines.splice(27, 0, '', lines[26]);
const input = `${lines.join('\n')}\n`;
assert.equal(sha(input), protocol.pins[`project/${debug}`]);
assert.equal(sha(delivered), records.contract.delivered[debug]);
assert.deepEqual(records.contract.delivered, records.contract.candidate);
assert.equal(records.contract.exit_code, 0);
assert.equal(records['initial-target-error'].static_ok, false);
assert.equal(records.rehearsal.passed && records.final.passed, true);
assert.equal(records.final.hot_followed_byte_delta, -432);
assert.equal(records.final.hot_followed_est_tokens_delta, -108);
assert.deepEqual(trials.map(row => row.arm), protocol.order);
assert.equal(trials[2].answer[2].返回状态.fix.applied, false);
const applyRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-apply-'));
const project = path.join(applyRoot, 'project');
const patch = path.join(applyRoot, 'patch');
const localBase = path.join(applyRoot, 'baseline.json');
const receipt = path.join(applyRoot, 'receipt.json');
const file = path.join(project, debug);
const check = (status, ...args) => invoke(project, status, ...args, '--repo', project);
try {
  for (const [name, content] of [[debug, input], [reference, execFileSync('git', ['show', `${revision}:${reference}`], { cwd: repo })], ['tests/contract.cjs', probe]]) {
    assert.equal(sha(content), protocol.pins[`project/${name}`]);
    fs.mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
    fs.writeFileSync(path.join(project, name), content);
  }
  const seal = status => check(status, 'verify', '--tier', '0', '--baseline', localBase, '--bench-receipt', receipt, '--ratchet');
  fs.writeFileSync(localBase, JSON.stringify(records.baseline));
  fs.writeFileSync(receipt, JSON.stringify(records.bench));
  fs.writeFileSync(file, delivered);
  assert.equal(seal(0).receipt_verified, true);
  fs.writeFileSync(file, `${delivered}local edit\n`);
  assert.ok(seal(1).errors.some(error => error.startsWith('receipt_hash_mismatch:')));
  assert.equal(fs.readFileSync(file, 'utf8'), `${delivered}local edit\n`);
  fs.writeFileSync(file, input);
  fs.writeFileSync(localBase, JSON.stringify(check(0, 'scan', '--scope', debug)));
  fs.writeFileSync(file, delivered);
  const preview = check(0, 'preflight', '--baseline', localBase);
  assert.equal(preview.hot_followed_byte_delta, -432);
  assert.equal(preview.hot_followed_est_tokens_delta, -108);
  fs.writeFileSync(file, input);
  fs.mkdirSync(path.dirname(path.join(patch, debug)), { recursive: true });
  fs.writeFileSync(path.join(patch, debug), delivered);
  const bench = check(0, 'bench', '--baseline', localBase, '--cand-dir', patch, '--target-rel', debug, '--cmd', 'contract::node tests/contract.cjs');
  assert.equal(bench.verdict, 'verified_equivalent');
  assert.equal(fs.readFileSync(file, 'utf8'), input);
  fs.writeFileSync(receipt, JSON.stringify(bench));
  fs.writeFileSync(file, delivered);
  const result = seal(0);
  assert.equal(result.receipt_verified, true);
  assert.equal(result.meets_target, false);
  assert.equal(result.hot_compression_ratio_pct, 5.3);
  assert.equal(spawnSync(process.execPath, ['tests/contract.cjs'], { cwd: project }).status, 0);
  console.log('已核对归档收据、改动漂移拒绝及无显式比例的净缩减交付。');
} finally {
  fs.rmSync(applyRoot, { recursive: true, force: true });
}
