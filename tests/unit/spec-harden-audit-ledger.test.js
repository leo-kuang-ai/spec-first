'use strict';

const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const script = path.join(repoRoot, 'skills/spec-harden/scripts/harden-ir.cjs');

test('audit-gen covers every source file and leaves disposition to evidence review', () => {
  const output = execFileSync(process.execPath, [
    script, 'audit-gen', '--repo', repoRoot, '--scope', 'skills/spec-harden',
  ], { cwd: repoRoot, encoding: 'utf8' });
  const result = JSON.parse(output);
  expect(result.total_files).toBe(result.coverage_ledger.length);
  expect(result.coverage_ledger).toEqual(expect.arrayContaining([
    expect.objectContaining({ path: 'skills/spec-harden/SKILL.md', surface: 'entry', disposition: 'evidence_missing' }),
    expect.objectContaining({ path: 'skills/spec-harden/scripts/harden-ir.cjs', surface: 'script', disposition: 'evidence_missing' }),
    expect.objectContaining({ path: 'skills/spec-harden/THIRD_PARTY_NOTICES.md', surface: 'notice_or_docs', disposition: 'evidence_missing' }),
  ]));
  expect(result.coverage_ledger.every((row) => row.evidence_tier === '[BLIND]')).toBe(true);
});

test('audit-seal blocks unresolved rows and seals a complete full-package ledger', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-harden-ledger-'));
  const auditPath = path.join(tmp, 'audit.json');
  const generated = execFileSync(process.execPath, [
    script, 'audit-gen', '--repo', repoRoot, '--scope', 'skills/spec-harden', '--json',
  ], { cwd: repoRoot, encoding: 'utf8' });
  const audit = JSON.parse(generated);
  fs.writeFileSync(auditPath, JSON.stringify(audit, null, 2));

  const incomplete = spawnSync(process.execPath, [
    script, 'audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json',
  ], { cwd: repoRoot, encoding: 'utf8' });
  expect(incomplete.status).toBe(1);
  expect(JSON.parse(incomplete.stdout).unresolved.some((item) => item.startsWith('ledger_evidence_missing:'))).toBe(true);

  audit.coverage_ledger[0] = {
    ...audit.coverage_ledger[0],
    evidence_tier: '[BLIND]',
    disposition: 'delete_candidate',
    owner: 'test-owner',
    source_ref: 'test-source',
    next_action: 'run probes',
    reason: 'legacy prose candidate',
  };
  fs.writeFileSync(auditPath, JSON.stringify(audit, null, 2));
  const blindDelete = spawnSync(process.execPath, [
    script, 'audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json',
  ], { cwd: repoRoot, encoding: 'utf8' });
  expect(blindDelete.status).toBe(1);
  expect(JSON.parse(blindDelete.stdout).unresolved.some((item) => item.startsWith('blind_delete_probe_missing:'))).toBe(true);

  audit.coverage_ledger = audit.coverage_ledger.map((row) => ({
    ...row,
    evidence_tier: '[CODE]',
    disposition: 'retain',
  }));
  fs.writeFileSync(auditPath, JSON.stringify(audit, null, 2));
  const sealed = spawnSync(process.execPath, [
    script, 'audit-seal', '--repo', repoRoot, '--audit', auditPath, '--json',
  ], { cwd: repoRoot, encoding: 'utf8' });
  expect(sealed.status).toBe(0);
  expect(JSON.parse(sealed.stdout)).toMatchObject({ status: 'sealed', evidence_status: 'complete', total_files: audit.total_files });
});
