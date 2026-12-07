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

  test('SKILL.md stays within the 28,000-byte single-read ceiling', () => {
    const byteLength = Buffer.byteLength(skillMd, 'utf8');
    expect(byteLength).toBeLessThanOrEqual(28000);
  });

  test('SKILL.md routes triage/escalation and post-fix closeout details in one hop', () => {
    expect(skillMd).toContain('references/triage-and-escalation-details.md');
    expect(skillMd).toContain('references/post-fix-closeout.md');
    expect(skillMd).toContain('## Debug Summary');
    expect(skillMd).toContain('## Post-Fix Quality');
    expect(skillMd).toContain('commit_authorization');
    expect(skillMd).toContain('landing_authorization');
  });

  test('extracted on_demand references exist and retain their contracts', () => {
    expect(fs.existsSync(triageRefPath)).toBe(true);
    expect(fs.existsSync(closeoutRefPath)).toBe(true);

    const triage = fs.readFileSync(triageRefPath, 'utf8');
    const closeout = fs.readFileSync(closeoutRefPath, 'utf8');

    expect(triage).toContain('## Issue Tracker Fetch Details (Phase 0)');
    expect(triage).toContain('## Smart Escalation Table (Phase 2)');
    expect(closeout).toContain('## Structured Verification Closeout Commands');
    expect(closeout).toContain('## Learning Capture Checkpoint');
  });
});
