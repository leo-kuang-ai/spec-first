'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-debug');
const skillMdPath = path.join(skillDir, 'SKILL.md');
const triageRefPath = path.join(skillDir, 'references/triage-and-escalation-details.md');
const closeoutRefPath = path.join(skillDir, 'references/post-fix-closeout.md');
const techniquesRefPath = path.join(skillDir, 'references/investigation-techniques.md');

describe('spec-debug entry slimming and one-hop reference routing', () => {
  const skillMd = fs.readFileSync(skillMdPath, 'utf8');
  const triageRef = fs.readFileSync(triageRefPath, 'utf8');
  const closeoutRef = fs.readFileSync(closeoutRefPath, 'utf8');
  const techniquesRef = fs.readFileSync(techniquesRefPath, 'utf8');

  test('SKILL.md stays within the tightened 4,969-byte entry budget', () => {
    const byteLength = Buffer.byteLength(skillMd, 'utf8');
    expect(byteLength).toBeLessThanOrEqual(4969);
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

  test('SKILL.md routes supported-host mirror exclusions cleanly without leaving non-target runtime paths in SKILL.md', () => {
    expect(skillMd).toContain('generated host mirrors across all supported platforms (`references/triage-and-escalation-details.md`) are never source');
    for (const mirror of [
      '.claude/',
      '.codex/',
      '.agents/skills/',
      '.agents/spec-first/agy/',
      '.cursor/',
      '.kiro/',
      '.qoder/',
      '.opencode/',
      '.zcode/',
      '.pi/',
      '.dsh/',
    ]) {
      expect(triageRef).toContain(mirror);
    }
  });

  test('SKILL.md keeps browser delegation and missing-origin fail-closed guards inline', () => {
    expect(skillMd).toContain('spec-test-browser current target-origin:<exact-loopback-origin>');
    expect(skillMd).toContain('agent-browser');
    expect(skillMd).toContain('.env');
    expect(skillMd).toContain('3000');
    expect(skillMd).toContain('not-run`/`not-supported');
  });

  test('extracted on_demand references exist with clean heading and output-block contracts', () => {
    expect(fs.existsSync(triageRefPath)).toBe(true);
    expect(fs.existsSync(closeoutRefPath)).toBe(true);
    expect(techniquesRef).toMatch(/^# Investigation Techniques\n/);
    for (const field of [
      '**Problem**:',
      '**Root Cause**:',
      '**Target Repo / Scenario**:',
      '**Recommended Tests**:',
      '**Fix**:',
      '**Prevention**:',
      '**Scope**:',
      '**Simplify**:',
      '**Review**:',
      '**Residuals**:',
      '**Re-verification**:',
      '**Commit / Landing**:',
    ]) {
      expect(closeoutRef).toContain(field);
    }
  });
});
