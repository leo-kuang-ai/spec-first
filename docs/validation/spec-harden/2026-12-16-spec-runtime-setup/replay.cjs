#!/usr/bin/env node
'use strict';

// 离线复验：从基线提交重建原版树，注入基线期路线合同、基线快照（并发未提交的 reference/script 状态）、
// 候选与 ruler 快照，复核 preflight / verify --tier 0 --ratchet 的确定性结果。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '../../../..');
const BASE_COMMIT = '82d33d57247728642ff8aaf2cf42cd41908d2fb6';
const harden = path.join(repoRoot, 'skills/spec-harden/scripts/harden-ir.cjs');
const scope = 'skills/spec-runtime-setup';
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'replay-spec-runtime-setup-'));

function run(args, opts = {}) {
  const res = spawnSync(process.execPath, [harden, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  let json = null;
  try { json = JSON.parse(res.stdout); } catch { /* keep null */ }
  return { status: res.status, json, stderr: res.stderr };
}

function fail(msg) {
  console.error(`REPLAY FAILED: ${msg}`);
  process.exit(1);
}

try {
  const baseRepo = path.join(work, 'base');
  const candRepo = path.join(work, 'cand');
  fs.mkdirSync(baseRepo);
  execSync(`git -C "${repoRoot}" archive ${BASE_COMMIT} | tar -x -C "${baseRepo}"`, { stdio: 'pipe' });
  fs.copyFileSync(path.join(__dirname, 'routes-contract.json'), path.join(baseRepo, 'src/cli/contracts/workflow-entry-budget.json'));
  const snapshotDir = path.join(__dirname, 'baseline-snapshot');
  if (fs.existsSync(snapshotDir)) execSync(`cp -R "${snapshotDir}/." "${baseRepo}/"`);

  const baseScan = run(['scan', '--repo', baseRepo, '--scope', scope, '--routes', 'src/cli/contracts/workflow-entry-budget.json', '--json'], { cwd: baseRepo });
  if (baseScan.status !== 0 || !baseScan.json) fail('baseline scan failed');
  const archived = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline/baseline.json'), 'utf8'));
  if (baseScan.json.summary.active_hot_bytes !== archived.summary.active_hot_bytes) fail('baseline hot bytes mismatch');
  if (baseScan.json.routes_source.sha256 !== archived.routes_source.sha256) fail('routes contract hash mismatch');

  execSync(`cp -R "${baseRepo}" "${candRepo}"`);
  fs.copyFileSync(path.join(__dirname, 'SKILL.md'), path.join(candRepo, 'skills/spec-runtime-setup/SKILL.md'));
  const rulersDir = path.join(__dirname, 'rulers');
  if (fs.existsSync(rulersDir)) execSync(`cp -R "${rulersDir}/." "${candRepo}/"`);

  const pre = run(['preflight', '--repo', candRepo, '--baseline', path.join(__dirname, 'baseline/baseline.json'), '--json']);
  if (pre.status !== 0 || !pre.json || pre.json.static_ok !== true) fail('preflight static_ok failed');
  if (pre.json.hot_followed_byte_delta >= 0 || pre.json.hot_followed_est_tokens_delta >= 0) fail('preflight hot ratchet not negative');

  const ver = run(['verify', '--tier', '0', '--repo', candRepo, '--baseline', path.join(__dirname, 'baseline/baseline.json'), '--bench-receipt', path.join(__dirname, 'bench.json'), '--ratchet', '--json']);
  if (ver.status !== 0 || !ver.json) fail(`verify exit=${ver.status} ${ver.stderr}`);
  if (ver.json.passed !== true || ver.json.receipt_verified !== true) fail('verify not passed/receipt_verified');
  if ((ver.json.degraded || []).length !== 0) fail(`degraded not empty: ${JSON.stringify(ver.json.degraded)}`);
  if (!(ver.json.hot_followed_byte_delta < 0)) fail('hot_followed_byte_delta not negative');

  console.log(JSON.stringify({
    ok: true,
    baseline_hot_bytes: baseScan.json.summary.active_hot_bytes,
    preflight: { static_ok: pre.json.static_ok, hot_followed_byte_delta: pre.json.hot_followed_byte_delta, hot_followed_est_tokens_delta: pre.json.hot_followed_est_tokens_delta },
    verify: { passed: ver.json.passed, receipt_verified: ver.json.receipt_verified, hot_followed_byte_delta: ver.json.hot_followed_byte_delta, hot_followed_est_tokens_delta: ver.json.hot_followed_est_tokens_delta, degraded: ver.json.degraded },
  }, null, 2));
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
