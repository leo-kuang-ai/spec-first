'use strict';

const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const script = path.join(repoRoot, 'skills/spec-harden/scripts/harden-ir.cjs');
const hardenOps = require(path.join(repoRoot, 'skills/spec-harden/scripts/harden-ops.cjs'));
const hardenEvolve = require(path.join(repoRoot, 'skills/spec-harden/scripts/harden-evolve.cjs'));
const hardenAudit = require(path.join(repoRoot, 'skills/spec-harden/scripts/harden-audit.cjs'));

function runCli(args, cwd = repoRoot) {
  const res = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  let json = null;
  try { json = JSON.parse(res.stdout || res.stderr || '{}'); } catch {}
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, json };
}

function writeText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function makeTempSkillRepo() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-harden-fullpkg-'));
  writeText(path.join(tmp, 'skills/demo/SKILL.md'), [
    '---',
    'name: demo',
    'description: "Audit demo tasks and verify outputs. For unrelated fixes, use spec-debug."',
    'argument-hint: "[mode:plan | scope:<paths>]"',
    '---',
    '',
    '# Demo Skill',
    '',
    'Invocation: `[mode:plan | scope:<paths>]`',
    '',
    'See [guide](references/guide.md) and [helper](references/agents/helper.md).',
    'This is filler prose to allow safe slimming during full-package tests.',
    '',
    '## Core Boundary',
    'Keep source-of-truth intact.',
  ].join('\n') + '\n');
  writeText(path.join(tmp, 'skills/demo/references/guide.md'), [
    '# Guide',
    '',
    '<!-- harden-rule: class=compensating added_for=old-model-1 -->',
    'Always remember to follow every step in exact order.',
    '',
    'Check whether business code calls `Date.now()` or `Math.random()` without deterministic seeds.',
    '',
    '```json',
    ...Array.from({ length: 32 }, (_, idx) => `  "field_${idx}": "example value"`),
    '```',
  ].join('\n') + '\n');
  writeText(path.join(tmp, 'skills/demo/references/agents/helper.md'), [
    '---',
    'name: demo-helper',
    'description: "Helper agent for demo."',
    '---',
    '',
    '# Helper',
    '',
    'Read only the target file and report facts.',
  ].join('\n') + '\n');
  writeText(path.join(tmp, 'skills/demo/scripts/check.cjs'), 'console.log("ok");\n');
  writeText(path.join(tmp, 'skills/demo/THIRD_PARTY_NOTICES.md'), '# Notices\n\nMIT\n');
  return tmp;
}

test('audit-gen covers every source file with waves, strong-model signals, and package_summary', () => {
  const output = execFileSync(process.execPath, [
    script, 'audit-gen', '--repo', repoRoot, '--scope', 'skills/spec-harden',
  ], { cwd: repoRoot, encoding: 'utf8' });
  const result = JSON.parse(output);
  expect(result.total_files).toBe(result.coverage_ledger.length);
  expect(result.package_summary).toMatchObject({
    total_files: result.total_files,
  });
  expect(result.package_summary.total_bytes).toBeGreaterThan(0);
  expect(result.package_summary.by_surface.entry.files).toBe(1);
  expect(result.package_summary.by_wave.wave1_entry_and_discovery.files).toBe(1);
  expect(result.coverage_ledger).toEqual(expect.arrayContaining([
    expect.objectContaining({
      path: 'skills/spec-harden/SKILL.md',
      surface: 'entry',
      wave: 1,
      wave_name: 'entry_and_discovery',
      disposition: 'evidence_missing',
      signals: expect.objectContaining({ compensating_rules_count: expect.any(Number) }),
    }),
    expect.objectContaining({
      path: 'skills/spec-harden/scripts/harden-ir.cjs',
      surface: 'script',
      wave: 4,
      wave_name: 'scripts_and_contracts',
      disposition: 'evidence_missing',
    }),
    expect.objectContaining({
      path: 'skills/spec-harden/THIRD_PARTY_NOTICES.md',
      surface: 'notice_or_docs',
      wave: 6,
      wave_name: 'notices_and_docs',
      disposition: 'evidence_missing',
    }),
  ]));
  expect(result.coverage_ledger.every((row) => row.evidence_tier === '[BLIND]')).toBe(true);
});

test('audit-seal blocks unresolved rows, hash omission bypasses, rubber-stamp [CODE] claims, and unprobed blind deletes', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-harden-ledger-'));
  try {
    const auditPath = path.join(tmp, 'audit.json');
    const generated = execFileSync(process.execPath, [
      script, 'audit-gen', '--repo', repoRoot, '--scope', 'skills/spec-harden', '--json',
    ], { cwd: repoRoot, encoding: 'utf8' });
    const audit = JSON.parse(generated);
    fs.writeFileSync(auditPath, JSON.stringify(audit, null, 2));

    // 1. Default unresolved ledger must fail
    const incomplete = runCli(['audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json']);
    expect(incomplete.status).toBe(1);
    expect(incomplete.json.unresolved.some((item) => item.startsWith('ledger_evidence_missing:'))).toBe(true);

    // 2. Stripping source_inventory_digest or row.sha256 must NOT bypass drift checks
    const stripped = JSON.parse(JSON.stringify(audit));
    delete stripped.source_inventory_digest;
    delete stripped.coverage_ledger[0].sha256;
    fs.writeFileSync(auditPath, JSON.stringify(stripped, null, 2));
    const hashBypass = runCli(['audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json']);
    expect(hashBypass.status).toBe(1);
    expect(hashBypass.json.unresolved.some((item) => item.startsWith('audit_inventory_digest_missing:'))).toBe(true);
    expect(hashBypass.json.unresolved.some((item) => item.startsWith('ledger_sha256_missing:'))).toBe(true);

    // 3. Rubber-stamping [CODE] without source_ref or with static_inventory_only basis must fail
    const rubberStamp = JSON.parse(JSON.stringify(audit));
    rubberStamp.coverage_ledger = rubberStamp.coverage_ledger.map((row) => ({
      ...row,
      evidence_tier: '[CODE]',
      disposition: 'retain',
    }));
    fs.writeFileSync(auditPath, JSON.stringify(rubberStamp, null, 2));
    const stamped = runCli(['audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json']);
    expect(stamped.status).toBe(1);
    expect(stamped.json.unresolved.some((item) => item.startsWith('ledger_evidence_source_ref_missing:'))).toBe(true);
    expect(stamped.json.unresolved.some((item) => item.startsWith('ledger_evidence_basis_unreviewed:'))).toBe(true);

    // 3b. Rubber-stamping [BLIND] by only flipping disposition to retain/protect while leaving stock basis/reason must fail
    const blindRubberStamp = JSON.parse(JSON.stringify(audit));
    blindRubberStamp.coverage_ledger = blindRubberStamp.coverage_ledger.map((row) => ({
      ...row,
      disposition: 'retain',
    }));
    fs.writeFileSync(auditPath, JSON.stringify(blindRubberStamp, null, 2));
    const blindStamped = runCli(['audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json']);
    expect(blindStamped.status).toBe(1);
    expect(blindStamped.json.unresolved.some((item) => item.startsWith('ledger_evidence_basis_unreviewed:'))).toBe(true);
    expect(blindStamped.json.unresolved.some((item) => item.startsWith('ledger_blind_reason_missing:'))).toBe(true);

    // 4. [BLIND] delete_candidate without distinct positive + adversarial probe refs must fail
    const blindDel = JSON.parse(JSON.stringify(audit));
    blindDel.coverage_ledger[0] = {
      ...blindDel.coverage_ledger[0],
      evidence_tier: '[BLIND]',
      disposition: 'delete_candidate',
      owner: 'test-owner',
      source_ref: 'test-source',
      next_action: 'run probes',
      reason: 'legacy prose candidate',
      positive_probe_ref: 'same-probe',
      adversarial_probe_ref: 'same-probe',
    };
    fs.writeFileSync(auditPath, JSON.stringify(blindDel, null, 2));
    const blindDelete = runCli(['audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json']);
    expect(blindDelete.status).toBe(1);
    expect(blindDelete.json.unresolved.some((item) => item.startsWith('blind_delete_probe_missing:'))).toBe(true);

    // 5. Missing routes_source during refresh returns structured exit 2 instead of crashing
    const badRoutes = JSON.parse(JSON.stringify(audit));
    badRoutes.routes_source = { path: 'does/not/exist/routes.json', sha256: '0'.repeat(64) };
    fs.writeFileSync(auditPath, JSON.stringify(badRoutes, null, 2));
    const refreshErr = runCli(['audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json']);
    expect(refreshErr.status).toBe(2);
    expect(refreshErr.json.error).toMatch(/^audit_refresh_failed:/);

    // 6. Complete, properly sourced ledger seals cleanly
    const complete = JSON.parse(JSON.stringify(audit));
    complete.coverage_ledger = complete.coverage_ledger.map((row) => ({
      ...row,
      evidence_tier: '[CODE]',
      evidence_basis: 'unit_and_contract_tests',
      source_ref: 'tests/unit/spec-harden-audit-ledger.test.js',
      disposition: 'retain',
    }));
    fs.writeFileSync(auditPath, JSON.stringify(complete, null, 2));
    const sealed = runCli(['audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json']);
    expect(sealed.status).toBe(0);
    expect(sealed.json).toMatchObject({
      status: 'sealed',
      evidence_status: 'complete',
      total_files: audit.total_files,
      evidence_tier_counts: { '[CODE]': audit.total_files, '[EVAL]': 0, '[BLIND]': 0 },
    });
    expect(sealed.json.ledger_sha256).toMatch(/^[a-f0-9]{64}$/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('audit-gen --carry-over preserves unchanged rows, invalidates edited rows, and tracks added files', () => {
  const tmp = makeTempSkillRepo();
  const artifacts = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-harden-carry-'));
  try {
    const v1Path = path.join(artifacts, 'audit-v1.json');
    const v2Path = path.join(artifacts, 'audit-v2.json');

    const v1 = runCli(['audit-gen', '--repo', tmp, '--scope', 'skills/demo', '--target-model', 'gpt-6.3', '--json']);
    expect(v1.status).toBe(0);
    expect(v1.json.ablation_candidates).toHaveLength(1);
    expect(v1.json.ablation_candidates[0].model_changed).toBe(true);
    const guideRow = v1.json.coverage_ledger.find((r) => r.path === 'skills/demo/references/guide.md');
    expect(guideRow.signals.compensating_rules_count).toBe(1);
    expect(guideRow.signals.prompt_hygiene_count).toBe(1);
    expect(guideRow.signals.large_fenced_blocks_count).toBe(1);
    expect(v1.json.package_summary.large_fenced_blocks_total).toBe(1);
    expect(v1.json.optimization_backlog).toEqual(expect.arrayContaining([
      expect.objectContaining({
        path: 'skills/demo/references/guide.md',
        reasons: expect.arrayContaining(['compensating_rule_ablation', 'prompt_hygiene_finding', 'large_fenced_template_bloat']),
      }),
    ]));

    // Resolve all rows in v1
    v1.json.coverage_ledger = v1.json.coverage_ledger.map((row) => ({
      ...row,
      evidence_tier: '[CODE]',
      evidence_basis: 'verified_by_script',
      source_ref: 'skills/demo/scripts/check.cjs',
      disposition: 'retain',
    }));
    fs.writeFileSync(v1Path, JSON.stringify(v1.json, null, 2));
    expect(runCli(['audit-seal', '--repo', tmp, '--audit', v1Path, '--json']).status).toBe(0);

    // Wave edit: slim guide.md and add a new cold reference
    writeText(path.join(tmp, 'skills/demo/references/guide.md'), '# Guide\n\nCheck business code for non-deterministic clocks.\n');
    writeText(path.join(tmp, 'skills/demo/references/cold-edge.md'), '# Cold Edge\n\nRare branch.\n');

    const v2 = runCli(['audit-gen', '--repo', tmp, '--scope', 'skills/demo', '--carry-over', v1Path, '--json']);
    expect(v2.status).toBe(0);
    expect(v2.json.carry_over_summary).toMatchObject({
      carried_unchanged: 4,
      invalidated_changed: 1,
      added_files: ['skills/demo/references/cold-edge.md'],
      removed_files: [],
    });

    const editedGuide = v2.json.coverage_ledger.find((r) => r.path === 'skills/demo/references/guide.md');
    expect(editedGuide).toMatchObject({
      evidence_tier: '[BLIND]',
      evidence_basis: 'stale_after_source_edit',
      disposition: 'evidence_missing',
      stale_due_to_edit: true,
      prior_disposition: 'retain',
    });
    const unchangedEntry = v2.json.coverage_ledger.find((r) => r.path === 'skills/demo/SKILL.md');
    expect(unchangedEntry).toMatchObject({
      evidence_tier: '[CODE]',
      disposition: 'retain',
      source_ref: 'skills/demo/scripts/check.cjs',
    });

    // Sealing stale carry-over ledger must fail until edited & added files are re-verified
    fs.writeFileSync(v2Path, JSON.stringify(v2.json, null, 2));
    const staleSeal = runCli(['audit-seal', '--repo', tmp, '--audit', v2Path, '--json']);
    expect(staleSeal.status).toBe(1);
    expect(staleSeal.json.unresolved.some((u) => u.startsWith('ledger_row_stale_after_edit:'))).toBe(true);

    // Running --carry-over again must NOT launder stale_due_to_edit even if disposition was changed without clearing the flag
    const launderAttempt = JSON.parse(JSON.stringify(v2.json));
    launderAttempt.coverage_ledger = launderAttempt.coverage_ledger.map((row) => (
      row.path === 'skills/demo/references/guide.md' ? { ...row, disposition: 'retain', evidence_basis: 'fake' } : row
    ));
    const launderPath = path.join(artifacts, 'audit-launder.json');
    fs.writeFileSync(launderPath, JSON.stringify(launderAttempt, null, 2));
    const v2b = runCli(['audit-gen', '--repo', tmp, '--scope', 'skills/demo', '--carry-over', launderPath, '--json']);
    expect(v2b.status).toBe(0);
    expect(v2b.json.carry_over_summary.carried_stale_unresolved).toBe(1);
    expect(v2b.json.coverage_ledger.find((r) => r.path === 'skills/demo/references/guide.md')).toMatchObject({
      stale_due_to_edit: true,
      disposition: 'evidence_missing',
      evidence_basis: 'stale_after_source_edit',
    });

    // audit-seal resolves relative routes_source.path against --repo (not process.cwd()) and detects routes contract drift
    const routesRel = 'contracts/routes.json';
    writeText(path.join(tmp, routesRel), JSON.stringify({
      routes: {
        demo: {
          default: {
            must_read: ['SKILL.md', 'references/guide.md'],
            on_demand: ['references/agents/helper.md', 'references/cold-edge.md'],
          },
        },
      },
    }, null, 2));
    const routedAudit = runCli(['audit-gen', '--repo', tmp, '--scope', 'skills/demo', '--routes', routesRel, '--json']);
    expect(routedAudit.status).toBe(0);
    routedAudit.json.coverage_ledger = routedAudit.json.coverage_ledger.map((row) => ({
      ...row,
      evidence_tier: '[CODE]',
      evidence_basis: 'routed_check',
      source_ref: 'skills/demo/scripts/check.cjs',
      disposition: 'retain',
    }));
    const routedPath = path.join(artifacts, 'audit-routed.json');
    fs.writeFileSync(routedPath, JSON.stringify(routedAudit.json, null, 2));
    // cwd is repoRoot (different from tmp), yet relative routes_source.path resolves against --repo tmp
    expect(runCli(['audit-seal', '--repo', tmp, '--audit', routedPath, '--json'], repoRoot).status).toBe(0);
    // Mutate routes contract -> audit-seal must detect routes_source.sha256 drift
    writeText(path.join(tmp, routesRel), JSON.stringify({
      routes: {
        demo: {
          default: {
            must_read: ['SKILL.md'],
            on_demand: ['references/guide.md', 'references/agents/helper.md', 'references/cold-edge.md'],
          },
        },
      },
    }, null, 2));
    const driftedRoutes = runCli(['audit-seal', '--repo', tmp, '--audit', routedPath, '--json'], repoRoot);
    expect(driftedRoutes.status).toBe(1);
    expect(driftedRoutes.json.unresolved.some((u) => u.startsWith('audit_routes_contract_changed:'))).toBe(true);

    // Re-verify edited & added files and seal cleanly
    v2.json.coverage_ledger = v2.json.coverage_ledger.map((row) => {
      if (row.path === 'skills/demo/references/guide.md') {
        const { stale_due_to_edit, ...rest } = row;
        return {
          ...rest,
          evidence_tier: '[EVAL]',
          evidence_basis: 'red_to_green_probe',
          disposition: 'modify',
          owner: 'demo-owner',
          source_ref: 'bench:receipt.json',
          next_action: 'sealed_after_probe',
        };
      }
      if (row.path === 'skills/demo/references/cold-edge.md') {
        return {
          ...row,
          evidence_tier: '[BLIND]',
          evidence_basis: 'manual_boundary_review',
          disposition: 'protect',
          reason: 'Cold rare branch retained until live probe exists',
        };
      }
      return row;
    });
    fs.writeFileSync(v2Path, JSON.stringify(v2.json, null, 2));
    const finalSeal = runCli(['audit-seal', '--repo', tmp, '--audit', v2Path, '--json']);
    expect(finalSeal.status).toBe(0);
    expect(finalSeal.json.status).toBe('sealed');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(artifacts, { recursive: true, force: true });
  }
});

test('preflight enforces --ratchet-on both, checks non-entry projections, and verify --audit-ledger seals end-to-end', () => {
  const tmp = makeTempSkillRepo();
  const artifacts = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-harden-e2e-'));
  try {
    const baselinePath = path.join(artifacts, 'baseline.json');
    const candCopy = path.join(artifacts, 'cand-copy');
    const patchDir = path.join(artifacts, 'patch');
    const receiptPath = path.join(artifacts, 'receipt.json');
    const auditPath = path.join(artifacts, 'audit.json');

    const scanRes = runCli(['scan', '--repo', tmp, '--scope', 'skills/demo', '--goal', 'slimming', '--json']);
    expect(scanRes.status).toBe(0);
    fs.writeFileSync(baselinePath, JSON.stringify(scanRes.json, null, 2));

    // Candidate 1: unresolved <this-skill-dir>/ inside fenced bash block in references/guide.md + cold file bloat
    fs.cpSync(tmp, candCopy, { recursive: true });
    writeText(path.join(candCopy, 'skills/demo/references/guide.md'), [
      '# Guide',
      '',
      '```bash',
      'node <this-skill-dir>/scripts/check.cjs',
      '```',
    ].join('\n') + '\n');
    writeText(path.join(candCopy, 'skills/demo/references/cold-bloat.md'), '# Bloat\n\n' + 'x'.repeat(2000) + '\n');

    const badPre = runCli([
      'preflight', '--repo', candCopy, '--baseline', baselinePath,
      '--ratchet-on', 'both', '--check-projections', '--json',
    ]);
    expect(badPre.status).toBe(1);
    expect(badPre.json.projection_check.files_checked).toBeGreaterThanOrEqual(3);
    expect(badPre.json.projection_check.issues.some((i) => i.path === 'skills/demo/references/guide.md' && i.code === 'projection_unresolved_skill_dir')).toBe(true);
    expect(badPre.json.errors.some((e) => e.startsWith('ratchet_total_bloat:'))).toBe(true);
    expect(badPre.json.total_package_byte_delta).toBeGreaterThan(0);
    expect(badPre.json.per_surface_deltas.reference.byte_delta).toBeGreaterThan(0);

    // Candidate 2: clean full-package slimming (entry + reference)
    fs.rmSync(path.join(candCopy, 'skills/demo/references/cold-bloat.md'), { force: true });
    writeText(path.join(candCopy, 'skills/demo/SKILL.md'), [
      '---',
      'name: demo',
      'description: "Audit demo tasks and verify outputs. For unrelated fixes, use spec-debug."',
      'argument-hint: "[mode:plan | scope:<paths>]"',
      '---',
      '',
      '# Demo Skill',
      '',
      'Invocation: `[mode:plan | scope:<paths>]`',
      '',
      'See [guide](references/guide.md) and [helper](references/agents/helper.md).',
      '',
      '## Core Boundary',
      'Keep source-of-truth intact.',
    ].join('\n') + '\n');
    writeText(path.join(candCopy, 'skills/demo/references/guide.md'), '# Guide\n\nCheck business code for deterministic clocks.\n');

    const goodPre = runCli([
      'preflight', '--repo', candCopy, '--baseline', baselinePath,
      '--ratchet-on', 'both', '--check-projections', '--json',
    ]);
    expect(goodPre.status).toBe(0);
    expect(goodPre.json.static_ok).toBe(true);
    expect(goodPre.json.total_package_byte_delta).toBeLessThan(0);
    expect(goodPre.json.per_surface_deltas.entry.byte_delta).toBeLessThan(0);
    expect(goodPre.json.per_surface_deltas.reference.byte_delta).toBeLessThan(0);

    const staged = runCli(['stage-patch', '--repo', tmp, '--staged', candCopy, '--baseline', baselinePath, '--out-dir', patchDir, '--json']);
    expect(staged.status).toBe(0);

    const bench = runCli([
      'bench', '--repo', tmp, '--cand-dir', patchDir, '--baseline', baselinePath,
      '--cmd', 'protect::node skills/demo/scripts/check.cjs', '--k', '1', '--json',
    ]);
    expect(bench.status).toBe(0);
    fs.writeFileSync(receiptPath, JSON.stringify(bench.json, null, 2));

    // Apply candidate to tmp repo
    const journalPath = path.join(artifacts, 'journal.json');
    const applied = runCli(['apply', '--repo', tmp, '--cand-dir', patchDir, '--baseline', baselinePath, '--journal', journalPath, '--json']);
    expect(applied.status).toBe(0);

    // Unresolved audit ledger blocks verify --audit-ledger
    const rawAudit = runCli(['audit-gen', '--repo', tmp, '--scope', 'skills/demo', '--json']);
    expect(rawAudit.status).toBe(0);
    fs.writeFileSync(auditPath, JSON.stringify(rawAudit.json, null, 2));
    const blockedVerify = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath, '--audit-ledger', auditPath,
      '--goal', 'slimming', '--ratchet', '--ratchet-on', 'both', '--json',
    ]);
    expect(blockedVerify.status).toBe(1);
    expect(blockedVerify.json.errors.some((e) => e.startsWith('audit_ledger_incomplete:'))).toBe(true);

    // Resolve all rows and seal together with verify --audit-ledger
    rawAudit.json.coverage_ledger = rawAudit.json.coverage_ledger.map((row) => ({
      ...row,
      evidence_tier: '[CODE]',
      evidence_basis: 'bench_protect_and_projection_checks',
      source_ref: 'skills/demo/scripts/check.cjs',
      disposition: row.path.endsWith('SKILL.md') || row.path.endsWith('guide.md') ? 'modify' : 'retain',
      owner: 'demo-owner',
      next_action: 'sealed',
    }));
    fs.writeFileSync(auditPath, JSON.stringify(rawAudit.json, null, 2));
    const sealedVerify = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath, '--audit-ledger', auditPath,
      '--goal', 'slimming', '--ratchet', '--ratchet-on', 'both', '--json',
    ]);
    expect(sealedVerify.status).toBe(0);
    expect(sealedVerify.json).toMatchObject({
      passed: true,
      receipt_verified: true,
      audit_ledger: expect.objectContaining({ status: 'sealed', total_files: 5, unresolved_count: 0 }),
    });
    expect(sealedVerify.json.total_package_byte_delta).toBeLessThan(0);
    expect(sealedVerify.json.per_surface_deltas.entry.byte_delta).toBeLessThan(0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(artifacts, { recursive: true, force: true });
  }
});

test('discovery, surface classification, and strong-model hygiene sensors handle edge cases accurately', () => {
  expect(hardenOps.hasExclusionCue('For feedback already left on a PR, use spec-resolve-pr-feedback.', 'spec-code-review')).toBe(true);
  expect(hardenOps.hasExclusionCue('Use spec-debug for known failures and spec-resolve-pr-feedback for PR comments.', 'spec-code-review')).toBe(true);
  expect(hardenOps.hasExclusionCue('不负责普通云盘文件上传，请改用 lark-drive。', 'lark-doc')).toBe(true);
  expect(hardenOps.hasExclusionCue('Audit pull request security vulnerabilities automatically.', 'spec-code-review')).toBe(false);
  expect(hardenOps.hasExclusionCue('Use this skill for automated security reviews.', 'spec-demo')).toBe(false);
  expect(hardenOps.hasExclusionCue('For automated security reviews, use this skill.', 'spec-demo')).toBe(false);
  expect(hardenOps.hasExclusionCue('Use spec-demo for auditing APIs.', 'spec-demo')).toBe(false);

  // CJK bigram consistency: <=4 char and >4 char runs share bigrams cleanly
  const shortCjk = new Set(hardenOps.indexTokens('代码审查'));
  const longCjk = hardenOps.indexTokens('代码审查工具');
  expect(longCjk.filter((t) => shortCjk.has(t))).toEqual(expect.arrayContaining(['代码', '审查']));

  // Surface classification precedence: evals/* beats filename "contract", and *-schema.json beats /references/
  expect(hardenAudit.classifyPackageSurface('skills/spec-code-review/evals/cases/06-one-way-door-contract-break.yaml')).toBe('test_or_eval');
  expect(hardenAudit.classifyPackageSurface('skills/spec-code-review/references/findings-schema.json')).toBe('contract');

  const hygiene = hardenEvolve.scanPromptHygiene(new Map([
    ['skills/demo/references/reviewer.md', [
      '# Reviewer',
      'Flag business code calling `Date.now()` or `Math.random()` without deterministic injection.',
      'Always remember to follow every step in exact order.',
      'Make sure you never forget to check logs.',
      'Never skip any of these steps.',
    ].join('\n')],
    ['skills/demo/SKILL.md', [
      '# Entry',
      'Generated at {{timestamp}} for this turn.',
    ].join('\n')],
  ]));
  expect(hygiene.some((f) => f.path === 'skills/demo/references/reviewer.md' && f.code === 'cache_busting_static_prefix')).toBe(false);
  expect(hygiene.filter((f) => f.path === 'skills/demo/references/reviewer.md' && f.code === 'model_compensating_prose')).toHaveLength(3);
  expect(hygiene.some((f) => f.path === 'skills/demo/SKILL.md' && f.code === 'cache_busting_static_prefix')).toBe(true);
});

test('bench, stage-patch, apply, and rollback preserve POSIX executable mode bits on shell/node scripts', () => {
  if (process.platform === 'win32') return;
  const tmp = makeTempSkillRepo();
  const artifacts = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-harden-execmode-'));
  try {
    const shPath = path.join(tmp, 'skills/demo/scripts/run.sh');
    writeText(shPath, '#!/usr/bin/env bash\necho v1\n');
    fs.chmodSync(shPath, 0o755);

    const baselinePath = path.join(artifacts, 'baseline.json');
    const candCopy = path.join(artifacts, 'cand-copy');
    const patchDir = path.join(artifacts, 'patch');
    const journalPath = path.join(artifacts, 'journal.json');

    const scanRes = runCli(['scan', '--repo', tmp, '--scope', 'skills/demo', '--json']);
    expect(scanRes.status).toBe(0);
    fs.writeFileSync(baselinePath, JSON.stringify(scanRes.json, null, 2));

    fs.cpSync(tmp, candCopy, { recursive: true });
    writeText(path.join(candCopy, 'skills/demo/scripts/run.sh'), '#!/usr/bin/env bash\necho v2\n');
    fs.chmodSync(path.join(candCopy, 'skills/demo/scripts/run.sh'), 0o755);
    const addedExec = path.join(candCopy, 'skills/demo/scripts/added.cjs');
    writeText(addedExec, '#!/usr/bin/env node\nconsole.log("ok");\n');
    fs.chmodSync(addedExec, 0o755);

    const staged = runCli(['stage-patch', '--repo', tmp, '--staged', candCopy, '--baseline', baselinePath, '--out-dir', patchDir, '--json']);
    expect(staged.status).toBe(0);
    expect(fs.statSync(path.join(patchDir, 'skills/demo/scripts/run.sh')).mode & 0o111).toBeTruthy();
    expect(fs.statSync(path.join(patchDir, 'skills/demo/scripts/added.cjs')).mode & 0o111).toBeTruthy();

    // bench Arm B must preserve +x on both modified and newly added executable scripts
    const benchRes = runCli([
      'bench',
      '--repo', tmp,
      '--cand-dir', patchDir,
      '--goal', 'quality_repair',
      '--k', '1',
      '--cmd', `${process.execPath} -e "const fs=require('fs'); if ((fs.statSync('skills/demo/scripts/run.sh').mode & 0o111) === 0) process.exit(1)"`,
      '--defect-cmd', `${process.execPath} -e "const fs=require('fs'); if ((fs.statSync('skills/demo/scripts/added.cjs').mode & 0o111) === 0) process.exit(1)"`,
      '--json',
    ]);
    expect(benchRes.status).toBe(0);
    expect(benchRes.json.verdict).toBe('verified_equivalent');
    expect(benchRes.json.defect_fixes_verified).toBe(1);

    const applied = runCli(['apply', '--repo', tmp, '--cand-dir', patchDir, '--baseline', baselinePath, '--journal', journalPath, '--json']);
    expect(applied.status).toBe(0);
    expect(fs.statSync(shPath).mode & 0o777).toBe(0o755);
    expect(fs.statSync(path.join(tmp, 'skills/demo/scripts/added.cjs')).mode & 0o777).toBe(0o755);

    const rolled = runCli(['rollback', '--repo', tmp, '--journal', journalPath, '--json']);
    expect(rolled.status).toBe(0);
    expect(fs.statSync(shPath).mode & 0o777).toBe(0o755);
    expect(fs.existsSync(path.join(tmp, 'skills/demo/scripts/added.cjs'))).toBe(false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(artifacts, { recursive: true, force: true });
  }
});

test('review-record and verify --review-receipt bind delivered hashes, block stale/self/unresolved reviews, and allow honest not_run', () => {
  const tmp = makeTempSkillRepo();
  const artifacts = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-harden-review-'));
  try {
    // Add an unlinked obsolete reference so deletion does not break entry links
    writeText(path.join(tmp, 'skills/demo/references/obsolete.md'), '# Obsolete\n\nLegacy note.\n');

    const baselinePath = path.join(artifacts, 'baseline.json');
    const candCopy = path.join(artifacts, 'cand-copy');
    const patchDir = path.join(artifacts, 'patch');
    const receiptPath = path.join(artifacts, 'bench-receipt.json');
    const journalPath = path.join(artifacts, 'journal.json');
    const reviewPath = path.join(artifacts, 'review.json');
    const notRunReviewPath = path.join(artifacts, 'review-not-run.json');
    const concernsReviewPath = path.join(artifacts, 'review-concerns.json');

    const scanRes = runCli(['scan', '--repo', tmp, '--scope', 'skills/demo', '--goal', 'quality_repair', '--json']);
    expect(scanRes.status).toBe(0);
    fs.writeFileSync(baselinePath, JSON.stringify(scanRes.json, null, 2));

    // Stage a real candidate edit (modify guide.md + delete unlinked obsolete.md), bench, and apply
    fs.cpSync(tmp, candCopy, { recursive: true });
    writeText(path.join(candCopy, 'skills/demo/references/guide.md'), '# Guide\n\nUpdated concise guidance.\n');
    fs.rmSync(path.join(candCopy, 'skills/demo/references/obsolete.md'));

    expect(runCli(['stage-patch', '--repo', tmp, '--staged', candCopy, '--baseline', baselinePath, '--out-dir', patchDir, '--json']).status).toBe(0);
    const benchRes = runCli([
      'bench', '--repo', tmp, '--cand-dir', patchDir, '--baseline', baselinePath,
      '--goal', 'quality_repair', '--k', '1',
      '--cmd', `${process.execPath} -e "process.exit(0)"`,
      '--json',
    ]);
    expect(benchRes.status).toBe(0);
    fs.writeFileSync(receiptPath, JSON.stringify(benchRes.json, null, 2));
    expect(runCli(['apply', '--repo', tmp, '--cand-dir', patchDir, '--baseline', baselinePath, '--journal', journalPath, '--json']).status).toBe(0);

    // 1. Self-review cannot record status=passed
    const selfPass = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'passed', '--reviewer', 'self', '--fresh-source-eval', 'passed', '--json',
    ]);
    expect(selfPass.status).toBe(2);
    expect(String(selfPass.json?.error || '')).toMatch(/^review_not_independent:/);

    // 2. status=passed with unresolved P1 is rejected; status=not_run + fresh_source_eval=passed is rejected
    const inconsistentPass = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'passed', '--reviewer', 'spec-code-review', '--fresh-source-eval', 'passed',
      '--findings', '0,1,0,0', '--json',
    ]);
    expect(inconsistentPass.status).toBe(2);
    expect(String(inconsistentPass.json?.error || '')).toMatch(/^review_receipt_inconsistent:/);

    const inconsistentNotRun = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'not_run', '--reviewer', 'none', '--fresh-source-eval', 'passed',
      '--not-run-reason', 'dispatch unavailable', '--json',
    ]);
    expect(inconsistentNotRun.status).toBe(2);
    expect(String(inconsistentNotRun.json?.error || '')).toMatch(/^review_receipt_inconsistent:/);

    // 2b. --out inside repo cannot overwrite a baseline-tracked file; invalid --fresh-source-eval not_checked is rejected
    const overwriteSource = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'passed', '--reviewer', 'fresh_readonly_subagent', '--fresh-source-eval', 'passed',
      '--out', path.join(tmp, 'skills/demo/SKILL.md'), '--json',
    ]);
    expect(overwriteSource.status).toBe(2);
    expect(String(overwriteSource.json?.error || '')).toMatch(/^unsafe_out_path:/);

    const badFreshCli = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'passed', '--reviewer', 'fresh_readonly_subagent', '--fresh-source-eval', 'not_checked', '--json',
    ]);
    expect(badFreshCli.status).toBe(2);

    // 3. status=not_run without --not-run-reason is rejected
    const missingReason = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'not_run', '--reviewer', 'none', '--json',
    ]);
    expect(missingReason.status).toBe(2);
    expect(String(missingReason.json?.error || '')).toMatch(/^review_not_run_reason_missing:/);

    // 4. Valid independent review receipt passes verify --review-receipt --require-review
    const recOk = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'passed', '--reviewer', 'fresh_readonly_subagent', '--fresh-source-eval', 'passed',
      '--findings', 'p0=0,p1=0,p2=0,p3=1',
      '--summary', '0 P0-P2, 1 minor P3 noted',
      '--out', reviewPath, '--json',
    ]);
    expect(recOk.status).toBe(0);
    expect(recOk.json.reviewed_files['skills/demo/references/guide.md']).toMatch(/^[a-f0-9]{64}$/);
    expect(recOk.json.reviewed_files['skills/demo/references/obsolete.md']).toBe('DELETED');

    const verifyOk = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--review-receipt', reviewPath, '--require-review', '--json',
    ]);
    expect(verifyOk.status).toBe(0);
    expect(verifyOk.json.post_optimization_review).toMatchObject({
      status: 'passed',
      reviewer: 'fresh_readonly_subagent',
      fresh_source_eval: 'passed',
      findings: { p0: 0, p1: 0, p2: 0, p3: 1 },
    });

    // 4b. verify --review-receipt without --baseline is rejected (fail-closed)
    const verifyNoBaseline = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--scope', 'skills/demo',
      '--goal', 'quality_repair', '--review-receipt', reviewPath, '--require-review', '--json',
    ]);
    expect(verifyNoBaseline.status).toBe(2);
    expect(verifyNoBaseline.json.errors.some((e) => e.startsWith('review_receipt_requires_baseline:'))).toBe(true);

    // 4c. Tampered reviewed_files_digest is caught by verify
    const tamperedReviewPath = path.join(artifacts, 'review-tampered.json');
    const tamperedDoc = JSON.parse(fs.readFileSync(reviewPath, 'utf8'));
    tamperedDoc.reviewed_files_digest = '0'.repeat(64);
    fs.writeFileSync(tamperedReviewPath, JSON.stringify(tamperedDoc, null, 2));
    const verifyTampered = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--review-receipt', tamperedReviewPath, '--json',
    ]);
    expect(verifyTampered.status).toBe(1);
    expect(verifyTampered.json.errors.some((e) => e.startsWith('review_receipt_inconsistent:'))).toBe(true);

    // 4d. Prose changed with fresh_source_eval=not_run surfaces degraded + warning
    const freshNotRunPath = path.join(artifacts, 'review-fresh-not-run.json');
    expect(runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'passed', '--reviewer', 'spec-code-review', '--fresh-source-eval', 'not_run',
      '--not-run-reason', 'code-only reviewer used', '--out', freshNotRunPath, '--json',
    ]).status).toBe(0);
    const verifyFreshNotRun = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--review-receipt', freshNotRunPath, '--json',
    ]);
    expect(verifyFreshNotRun.status).toBe(0);
    expect(verifyFreshNotRun.json.degraded).toContain('fresh_source_eval_not_run');

    // 5. Concerns receipt blocks verify
    const recConcerns = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'concerns', '--reviewer', 'fresh_readonly_subagent', '--fresh-source-eval', 'concerns',
      '--findings', '0,0,2,0', '--out', concernsReviewPath, '--json',
    ]);
    expect(recConcerns.status).toBe(0);
    const verifyConcerns = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--review-receipt', concernsReviewPath, '--json',
    ]);
    expect(verifyConcerns.status).toBe(1);
    expect(verifyConcerns.json.errors.some((e) => e.startsWith('review_blocking_findings:'))).toBe(true);

    // 6. Honest not_run passes standard verify (recording degraded + warning) but blocks --require-review
    const recNotRun = runCli([
      'review-record', '--repo', tmp, '--baseline', baselinePath,
      '--status', 'not_run', '--reviewer', 'none',
      '--not-run-reason', 'host lacks subagent dispatch primitive',
      '--out', notRunReviewPath, '--json',
    ]);
    expect(recNotRun.status).toBe(0);
    const verifyNotRun = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--review-receipt', notRunReviewPath, '--json',
    ]);
    expect(verifyNotRun.status).toBe(0);
    expect(verifyNotRun.json.degraded).toContain('post_optimization_review_not_run');
    expect(verifyNotRun.json.warnings.some((w) => w.startsWith('post_optimization_review_not_run:'))).toBe(true);

    const verifyRequireBlocksNotRun = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--review-receipt', notRunReviewPath, '--require-review', '--json',
    ]);
    expect(verifyRequireBlocksNotRun.status).toBe(1);
    expect(verifyRequireBlocksNotRun.json.errors.some((e) => e.startsWith('review_receipt_required:'))).toBe(true);

    // 7. Post-review edit (stale), post-review added file (missing_file), and post-review deleted file (missing_deletion) are all caught
    writeText(path.join(tmp, 'skills/demo/references/guide.md'), '# Guide\n\nSneaky post-review edit.\n');
    writeText(path.join(tmp, 'skills/demo/references/sneaky.md'), '# Sneaky\n');
    fs.rmSync(path.join(tmp, 'skills/demo/THIRD_PARTY_NOTICES.md'));
    const verifyStale = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--review-receipt', reviewPath, '--json',
    ]);
    expect(verifyStale.status).toBe(1);
    expect(verifyStale.json.errors.some((e) => e.startsWith('review_receipt_stale: skills/demo/references/guide.md'))).toBe(true);
    expect(verifyStale.json.errors.some((e) => e.startsWith('review_receipt_missing_file: skills/demo/references/sneaky.md'))).toBe(true);
    expect(verifyStale.json.errors.some((e) => e.startsWith('review_receipt_missing_deletion: skills/demo/THIRD_PARTY_NOTICES.md'))).toBe(true);

    // 8. --require-review without --review-receipt blocks sealing
    const verifyMissingReceipt = runCli([
      'verify', '--tier', '0', '--repo', tmp, '--baseline', baselinePath,
      '--bench-receipt', receiptPath,
      '--goal', 'quality_repair', '--require-review', '--json',
    ]);
    expect(verifyMissingReceipt.status).toBe(1);
    expect(verifyMissingReceipt.json.errors.some((e) => e.startsWith('review_receipt_required:'))).toBe(true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(artifacts, { recursive: true, force: true });
  }
});
