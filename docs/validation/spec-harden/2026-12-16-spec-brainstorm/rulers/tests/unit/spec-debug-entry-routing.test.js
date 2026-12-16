'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-debug');
const skillMdPath = path.join(skillDir, 'SKILL.md');
const triageRefPath = path.join(skillDir, 'references/triage-and-escalation-details.md');
const closeoutRefPath = path.join(skillDir, 'references/post-fix-closeout.md');

describe('spec-debug entry slimming and one-hop reference routing', () => {
  const skillMd = fs.readFileSync(skillMdPath, 'utf8');

  test('SKILL.md stays within the 21,466-byte entry budget', () => {
    const byteLength = Buffer.byteLength(skillMd, 'utf8');
    expect(byteLength).toBeLessThanOrEqual(21466);
  });

  test('SKILL.md routes triage/escalation and post-fix closeout details in one hop', () => {
    expect(skillMd).toContain('references/triage-and-escalation-details.md');
    expect(skillMd).toContain('references/post-fix-closeout.md');
  });


  test('诊断、已授权修复和流水线返回各自保留授权边界', () => {
    expect(skillMd).toContain('For diagnosis or explanation only, deliver the diagnosis and finish');
    expect(skillMd).toContain('continue to Phase 3 in the same turn');
    expect(skillMd).toContain('references/pipeline-return.md');
    expect(skillMd).toContain('Without a red-capable loop');
  });

  test('extracted on_demand references exist on disk', () => {
    expect(fs.existsSync(triageRefPath)).toBe(true);
    expect(fs.existsSync(closeoutRefPath)).toBe(true);

  });
});
