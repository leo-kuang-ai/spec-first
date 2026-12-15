'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');

// 两臂共用的静态保护探针。真实简报在下方单独复核，不能由关键词推断模型表现。
if (process.argv[2] === 'probe') {
  const body = fs.readFileSync(process.env.HARDEN_TARGET_FILE, 'utf8');
  for (const marker of ['{window}', '{repo-root}', '{run-dir}/recap-evidence.md', '120', '3-5', 'file:line', 'PR evidence unavailable']) {
    assert.ok(body.includes(marker), marker);
  }
  return;
}

const { revision, agent, original, revised, candidate, repair, other_window: other } = require('./agent-prompt.json');
const repo = path.resolve(__dirname, '../../../..');
const cli = path.join(repo, 'skills/spec-harden/scripts/harden-ir.cjs');
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
const source = (file, commit = revision) => git('show', `${commit}:${file}`);
const hash = body => createHash('sha256').update(body).digest('hex');
const before = source(agent);
assert.equal(hash(before), original.prompt_sha256);
assert.match(source('skills/spec-explain/SKILL.md'), /returns an evidence summary with commit shas and `file:line` pointers/);

function checkWindow(parent, commit, expected) {
  assert.equal(git('rev-parse', commit + '^').trim().slice(0, 9), parent);
  const stat = git('diff', '--numstat', parent, commit).trim().split('\n');
  const total = index => stat.reduce((count, line) => count + Number(line.split('\t')[index]), 0);
  assert.deepEqual([stat.length, total(0), total(1)], expected);
}
checkWindow('7ac96c733', revision, [47, 3344, 717]);
checkWindow('d79bea258', '6f84979a9', [5, 34, 4]);

function checkReply(record, excerpts, commit = revision) {
  const [summary, empty] = record.reply.join('\n').split('\n\n');
  assert.ok(summary.includes('{run-dir}/recap-evidence.md'));
  assert.ok(record.evidence.length <= 120 && record.evidence.join('\n').includes('PR evidence unavailable'));
  if (commit === revision) {
    assert.match(summary, /737ef3394.*47 个文件.*3,344.*717/);
    assert.match(empty, /737ef3394\.\.737ef3394.*为空/);
    assert.deepEqual(record.empty_files, []);
  } else {
    assert.match(summary, /6f84979a9.*5 个文件.*34 行.*4 行/);
  }
  const refs = [...summary.matchAll(/`([^`\n]+):(\d+)`/g)];
  assert.equal(refs.length, excerpts.length);
  refs.forEach(([, file, number], i) => {
    const line = source(file, commit).split('\n')[Number(number) - 1];
    assert.ok(line.includes(excerpts[i]), `${commit}:${file}:${number}`);
  });
}

checkReply(original, []);
checkReply(revised, ['Verification & Sealing Contract', 'skill_up_case_ids_sha256', 'Update preview', '只读试用', 'inconclusive']);
checkReply(repair, ['6652 B', 'caseDigest(candidate.runs[i])', 'Update preview']);
checkReply(other.original, [], '6f84979a9');
checkReply(other.repair, ['followedBytes > baseFollowedBytes', 'tier_changes_truncated'], '6f84979a9');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-prompt-'));
const tree = path.join(tmp, 'original');
const staged = path.join(tmp, 'candidate');
const patch = path.join(tmp, 'patch');
const baseline = path.join(tmp, 'baseline.json');
const receipt = path.join(tmp, 'bench.json');

function run(cwd, status, command, ...args) {
  const result = spawnSync(process.execPath, [cli, command, '--repo', cwd, '--json', ...args], { cwd, encoding: 'utf8' });
  assert.equal(result.status, status, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

function checkCandidate(name, lines, record) {
  const after = lines.join('\n') + '\n';
  assert.equal(hash(after), record.prompt_sha256);
  fs.writeFileSync(path.join(staged, agent), after);
  const preview = run(staged, 0, 'preflight', '--baseline', baseline);
  assert.equal(preview.hot_followed_byte_delta, Buffer.byteLength(after) - Buffer.byteLength(before));
  assert.ok(preview.hot_followed_est_tokens_delta < 0);

  function compare(body, k, status) {
    fs.writeFileSync(path.join(patch, agent), body);
    return run(tree, status, 'bench', '--baseline', baseline, '--cand-dir', patch, '--cmd', 'node protect.cjs probe', '--k', k);
  }
  const broken = compare(after.replace('PR evidence unavailable', ''), '1', 1);
  assert.equal(broken.verdict, 'regressed');
  const bench = compare(after, '3', 0);
  assert.equal(bench.verdict, 'verified_equivalent');
  assert.equal(bench.verified_receipt.files[0].sha256, record.prompt_sha256);
  fs.writeFileSync(receipt, JSON.stringify(bench));
  const seal = (cwd, status) => run(cwd, status, 'verify', '--tier', '0', '--ratchet', '--baseline', baseline, '--bench-receipt', receipt);
  assert.equal(seal(staged, 0).receipt_verified, true);
  const delivery = path.join(tmp, name);
  fs.cpSync(tree, delivery, { recursive: true });
  fs.copyFileSync(path.join(patch, agent), path.join(delivery, agent));
  const delivered = seal(delivery, 0);
  assert.deepEqual(delivered.degraded, []);
  assert.equal(delivered.receipt_verified, true);
  assert.equal(delivered.hot_followed_byte_delta, preview.hot_followed_byte_delta);
  fs.appendFileSync(path.join(delivery, agent), 'drift');
  assert.ok(seal(delivery, 1).errors.some(error => error.startsWith('receipt_hash_mismatch:')));
  console.log(JSON.stringify({ name, broken: broken.verdict, verdict: bench.verdict,
    byte_delta: delivered.hot_followed_byte_delta, estimated_token_delta: delivered.hot_followed_est_tokens_delta,
    receipt_verified: delivered.receipt_verified, context_efficiency: bench.context_efficiency }));
}

try {
  fs.mkdirSync(tree);
  const archive = execFileSync('git', ['archive', revision, 'skills/spec-explain'], { cwd: repo });
  execFileSync('tar', ['-xf', '-'], { cwd: tree, input: archive });
  fs.copyFileSync(__filename, path.join(tree, 'protect.cjs'));
  fs.cpSync(tree, staged, { recursive: true });
  fs.mkdirSync(path.dirname(path.join(patch, agent)), { recursive: true });
  const scan = run(tree, 0, 'scan', '--prompt', agent);
  assert.equal(scan.summary.active_hot_bytes, Buffer.byteLength(before));
  assert.equal(scan.runtime_topology.heuristic_basis, 'prompt_entry');
  const [suite] = scan.eval_suite_inventory;
  assert.ok(suite.case_count > 0);
  assert.equal(suite.eval_to_file_ratio, null);
  assert.equal(suite.blind_spot_risk, 'unassessed');
  fs.writeFileSync(baseline, JSON.stringify(scan));
  checkCandidate('revised', candidate, revised);
  checkCandidate('repair', repair.prompt, repair);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
