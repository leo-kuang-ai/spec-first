#!/usr/bin/env node
'use strict';

/**
 * 离线复验脚本：复核 2026-12-15 spec-harden 首轮执行报告的全部确定性证据
 * 覆盖：
 *   1. work-recap-scout 候选身份核对、scan --prompt、preflight、bench --k 3、坏变体拒绝、
 *      隔离副本 verify --tier 0 --ratchet 与并发漂移 receipt_hash_mismatch 拒绝
 *   2. 三方哈希并发检测、删除后重建冲突、中途写失败选择性回滚与重入幂等演练（F1–F4）
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '../../../..');
const harden = path.join(repoRoot, 'skills/spec-harden/scripts/harden-ir.cjs');
const targetRel = 'skills/spec-explain/references/agents/work-recap-scout.md';
const origFile = path.join(repoRoot, targetRel);
const candFile = path.join(__dirname, 'candidate-work-recap-scout.md');
const BASE_COMMIT = '737ef3394';

const shaFile = (p) => fs.existsSync(p)
  ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
  : null;

function mustParseJson(proc, label) {
  try {
    return JSON.parse(proc.stdout);
  } catch (err) {
    throw new Error(`${label} failed to output JSON (exit=${proc.status}): ${proc.stderr || proc.stdout}`);
  }
}

function runRecoveryDrill() {
  function safeDeliver(dir, plan) {
    const conflicts = [];
    const skipped = [];
    const toApply = [];
    for (const item of plan) {
      const abs = path.join(dir, item.rel);
      const curHash = shaFile(abs);
      const candHash = item.isDelete ? null : crypto.createHash('sha256').update(item.candContent, 'utf8').digest('hex');
      if (curHash === candHash) { skipped.push(item.rel); continue; }
      if (curHash !== item.origHash) { conflicts.push(item.rel); continue; }
      toApply.push({ ...item, abs, candHash });
    }
    if (conflicts.length) return { ok: false, reason: 'concurrent_conflict', conflicts };
    const applied = [];
    try {
      for (const item of toApply) {
        if (item.injectFail) throw new Error('simulated_mid_write_io_error');
        const prev = fs.existsSync(item.abs) ? fs.readFileSync(item.abs) : null;
        if (item.isDelete) fs.unlinkSync(item.abs);
        else fs.writeFileSync(item.abs, item.candContent, 'utf8');
        applied.push({ ...item, prev });
      }
      return { ok: true, applied: applied.map((a) => a.rel), skipped };
    } catch (err) {
      const restored = [];
      for (const a of applied.reverse()) {
        if (shaFile(a.abs) === a.candHash) {
          if (a.prev === null) fs.rmSync(a.abs, { force: true });
          else fs.writeFileSync(a.abs, a.prev);
          restored.push(a.rel);
        }
      }
      return { ok: false, reason: err.message, restored };
    }
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-replay-recovery-'));
  try {
    const fA = path.join(tmp, 'a.md');
    const fB = path.join(tmp, 'b.md');
    const fDel = path.join(tmp, 'del.md');
    fs.writeFileSync(fA, 'orig-A');
    fs.writeFileSync(fB, 'orig-B');
    fs.writeFileSync(fDel, 'orig-DEL');
    const hA = shaFile(fA);
    const hB = shaFile(fB);
    const hDel = shaFile(fDel);

    fs.writeFileSync(fA, 'external-edit-A');
    const r1 = safeDeliver(tmp, [
      { rel: 'a.md', origHash: hA, candContent: 'cand-A', isDelete: false },
      { rel: 'b.md', origHash: hB, candContent: 'cand-B', isDelete: false },
    ]);
    const f1 = !r1.ok && r1.reason === 'concurrent_conflict' && fs.readFileSync(fA, 'utf8') === 'external-edit-A' && fs.readFileSync(fB, 'utf8') === 'orig-B';

    fs.writeFileSync(fA, 'orig-A');
    fs.writeFileSync(fDel, 'rebuilt-by-user');
    const r2 = safeDeliver(tmp, [{ rel: 'del.md', origHash: hDel, candContent: null, isDelete: true }]);
    const f2 = !r2.ok && r2.reason === 'concurrent_conflict' && fs.readFileSync(fDel, 'utf8') === 'rebuilt-by-user';

    const r3 = safeDeliver(tmp, [
      { rel: 'a.md', origHash: hA, candContent: 'cand-A', isDelete: false },
      { rel: 'b.md', origHash: hB, candContent: 'cand-B', isDelete: false, injectFail: true },
    ]);
    const f3 = !r3.ok && r3.restored.includes('a.md') && fs.readFileSync(fA, 'utf8') === 'orig-A' && fs.readFileSync(fB, 'utf8') === 'orig-B' && fs.readFileSync(fDel, 'utf8') === 'rebuilt-by-user';

    fs.writeFileSync(fA, 'cand-A');
    const r4 = safeDeliver(tmp, [
      { rel: 'a.md', origHash: hA, candContent: 'cand-A', isDelete: false },
      { rel: 'b.md', origHash: hB, candContent: 'cand-B', isDelete: false },
    ]);
    const f4 = r4.ok && r4.skipped.includes('a.md') && r4.applied.includes('b.md') && fs.readFileSync(fB, 'utf8') === 'cand-B';

    return { F1_concurrent_edit: f1, F2_delete_rebuilt: f2, F3_mid_write_selective_rollback: f3, F4_reentry_idempotent: f4, passed: f1 && f2 && f3 && f4 };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-replay-20261215-'));
  const origRepo = path.join(workDir, 'orig-repo');
  const stageRepo = path.join(workDir, 'stage-repo');
  try {
    // 1. Prepare clean original repo snapshot at BASE_COMMIT for target file so replay remains valid after delivery
    const cpOrig = spawnSync('rsync', [
      '-a', '--exclude', '.git', '--exclude', 'node_modules',
      '--exclude', '.spec-first', '--exclude', 'graphify-out', '--exclude', '.codegraph',
      `${repoRoot}/`, `${origRepo}/`,
    ], { encoding: 'utf8' });
    if (cpOrig.status !== 0) throw new Error(`rsync orig failed: ${cpOrig.stderr}`);
    const gitOrig = spawnSync('git', ['-C', repoRoot, 'show', `${BASE_COMMIT}:${targetRel}`], { encoding: 'utf8' });
    if (gitOrig.status !== 0) throw new Error(`git show ${BASE_COMMIT}:${targetRel} failed: ${gitOrig.stderr}`);
    const frozenOrigFile = path.join(origRepo, targetRel);
    fs.writeFileSync(frozenOrigFile, gitOrig.stdout, 'utf8');

    const scanProc = spawnSync('node', [harden, 'scan', '--repo', origRepo, '--prompt', targetRel, '--json'], { encoding: 'utf8' });
    if (scanProc.status !== 0) throw new Error(`scan failed: ${scanProc.stderr}`);
    const baselinePath = path.join(workDir, 'baseline.json');
    fs.writeFileSync(baselinePath, scanProc.stdout);

    // 2. Stage isolated candidate repo copy from origRepo
    fs.cpSync(origRepo, stageRepo, { recursive: true });
    fs.copyFileSync(candFile, path.join(stageRepo, targetRel));

    // 3. Preflight
    const preflightProc = spawnSync('node', [harden, 'preflight', '--repo', stageRepo, '--baseline', baselinePath, '--json'], { encoding: 'utf8' });
    const preflightDoc = mustParseJson(preflightProc, 'preflight');

    // 4. Protection probe + bench --k 3 + bad variant
    const probeScript = path.join(workDir, 'probe.cjs');
    fs.writeFileSync(probeScript, `'use strict';
const fs = require('node:fs');
const txt = fs.readFileSync(process.env.HARDEN_TARGET_FILE, 'utf8');
const req = [/extract and quote/i, /PR evidence unavailable/, /recap-evidence\\.md/, /120 lines/i, /housekeeping/i, /empty/i, /3-5 line/i, /absolute path/i];
process.exit(req.every((r) => r.test(txt)) ? 0 : 1);
`);
    const benchProc = spawnSync('node', [
      harden, 'bench', '--repo', origRepo, '--target-rel', targetRel,
      '--orig', frozenOrigFile, '--cand', candFile, '--baseline', baselinePath,
      '--k', '3', '--cmd', `scout-protect::node "${probeScript}"`,
    ], { encoding: 'utf8' });
    const benchPath = path.join(workDir, 'bench.json');
    fs.writeFileSync(benchPath, benchProc.stdout);
    const benchDoc = mustParseJson(benchProc, 'bench');

    const badCand = path.join(workDir, 'bad-scout.md');
    fs.writeFileSync(badCand, fs.readFileSync(candFile, 'utf8').replace(/PR evidence unavailable/g, 'no PRs'));
    const badBenchProc = spawnSync('node', [
      harden, 'bench', '--repo', origRepo, '--target-rel', targetRel,
      '--orig', frozenOrigFile, '--cand', badCand, '--baseline', baselinePath,
      '--k', '1', '--cmd', `scout-protect::node "${probeScript}"`,
    ], { encoding: 'utf8' });
    const badBenchDoc = mustParseJson(badBenchProc, 'bad-bench');

    // 5. Verify sealing + post-verify drift rejection
    const verifyProc = spawnSync('node', [
      harden, 'verify', '--tier', '0', '--repo', stageRepo,
      '--baseline', baselinePath, '--bench-receipt', benchPath, '--ratchet', '--json',
    ], { encoding: 'utf8' });
    const verifyDoc = mustParseJson(verifyProc, 'verify');

    fs.appendFileSync(path.join(stageRepo, targetRel), '\n<!-- drift -->\n');
    const driftProc = spawnSync('node', [
      harden, 'verify', '--tier', '0', '--repo', stageRepo,
      '--baseline', baselinePath, '--bench-receipt', benchPath, '--ratchet', '--json',
    ], { encoding: 'utf8' });
    const driftDoc = mustParseJson(driftProc, 'verify-drift');

    // 6. Recovery drill
    const recovery = runRecoveryDrill();

    const summary = {
      orig_sha256: shaFile(frozenOrigFile),
      cand_sha256: shaFile(candFile),
      delivered_matches_candidate: shaFile(origFile) === shaFile(candFile),
      preflight: {
        exit: preflightProc.status,
        static_ok: preflightDoc.static_ok,
        hot_followed_byte_delta: preflightDoc.hot_followed_byte_delta,
        hot_followed_est_tokens_delta: preflightDoc.hot_followed_est_tokens_delta,
      },
      bench: { exit: benchProc.status, verdict: benchDoc.verdict },
      bad_variant: { exit: badBenchProc.status, verdict: badBenchDoc.verdict },
      verify_ok: {
        exit: verifyProc.status,
        passed: verifyDoc.passed,
        receipt_verified: verifyDoc.receipt_verified,
        degraded: verifyDoc.degraded,
        tier_changes: verifyDoc.tier_changes,
      },
      verify_drift: {
        exit: driftProc.status,
        passed: driftDoc.passed,
        errors: driftDoc.errors,
      },
      recovery,
    };

    const allOk = summary.preflight.exit === 0
      && summary.preflight.static_ok === true
      && summary.preflight.hot_followed_byte_delta < 0
      && summary.bench.exit === 0
      && summary.bench.verdict === 'verified_equivalent'
      && summary.bad_variant.exit === 1
      && summary.bad_variant.verdict === 'regressed'
      && summary.verify_ok.exit === 0
      && summary.verify_ok.passed === true
      && summary.verify_ok.receipt_verified === true
      && summary.verify_ok.degraded.length === 0
      && summary.verify_drift.exit === 1
      && summary.verify_drift.passed === false
      && summary.recovery.passed === true;

    console.log(JSON.stringify({ all_ok: allOk, ...summary }, null, 2));
    process.exit(allOk ? 0 : 1);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main();
