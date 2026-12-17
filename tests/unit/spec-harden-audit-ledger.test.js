'use strict';

const { execFileSync } = require('node:child_process');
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
});
