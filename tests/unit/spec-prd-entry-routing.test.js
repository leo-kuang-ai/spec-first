'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-prd');
const skillMdPath = path.join(skillDir, 'SKILL.md');
const phase1RefPath = path.join(skillDir, 'references/phase1-analysis-and-closure.md');
const protocolsRefPath = path.join(skillDir, 'references/execution-protocols.md');
const readinessLensPath = path.join(skillDir, 'references/prd-readiness-lens.md');

describe('spec-prd entry slimming and one-hop reference routing', () => {
  const skillMd = fs.readFileSync(skillMdPath, 'utf8');

  test('SKILL.md stays within the 36,000-byte single-read ceiling', () => {
    const byteLength = Buffer.byteLength(skillMd, 'utf8');
    expect(byteLength).toBeLessThanOrEqual(36000);
  });

  test('SKILL.md routes Phase 1 analysis/closure and execution protocols in one hop', () => {
    expect(skillMd).toContain('references/phase1-analysis-and-closure.md');
    expect(skillMd).toContain('references/execution-protocols.md');
  });

  test('split reference files exist on disk', () => {
    expect(fs.existsSync(phase1RefPath)).toBe(true);
    expect(fs.existsSync(protocolsRefPath)).toBe(true);

  });

  test('prd-readiness-lens.md is not bloated by entry slimming', () => {
    const lensBytes = Buffer.byteLength(fs.readFileSync(readinessLensPath, 'utf8'), 'utf8');
    expect(lensBytes).toBeLessThanOrEqual(35000);
  });
});
