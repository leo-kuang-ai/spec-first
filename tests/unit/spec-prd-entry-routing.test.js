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
    expect(skillMd).toContain('## Reference Trigger Map');
    expect(skillMd).toContain('Pre-Write Closure Gate');
    expect(skillMd).toContain('Phase 4 Mandatory Gate');
    expect(skillMd).toContain('The current dialog\'s user is the sole human product reviewer');
    expect(skillMd).toContain('canonical source-of-truth path `skills/spec-prd/**`');
  });

  test('split reference files exist and retain their extracted contracts', () => {
    expect(fs.existsSync(phase1RefPath)).toBe(true);
    expect(fs.existsSync(protocolsRefPath)).toBe(true);

    const phase1Ref = fs.readFileSync(phase1RefPath, 'utf8');
    const protocolsRef = fs.readFileSync(protocolsRefPath, 'utf8');

    expect(phase1Ref).toContain('## Requirement Analysis Gate');
    expect(phase1Ref).toContain('## Closure-Disposition Razor And Owner Decision Binding');
    expect(phase1Ref).toContain('## Push-Right Owner Checkpoint (Brief) And Owner-Answer Fidelity');

    expect(protocolsRef).toContain('## User-Visible Execution UX Protocol');
    expect(protocolsRef).toContain('## Run-Local Decision Card');
    expect(protocolsRef).toContain('## Failure-Mode Blacklist');
    expect(protocolsRef).toContain('## Phase 4 Closeout And Doc-Review Triggers');
  });

  test('prd-readiness-lens.md is not bloated by entry slimming', () => {
    const lensBytes = Buffer.byteLength(fs.readFileSync(readinessLensPath, 'utf8'), 'utf8');
    expect(lensBytes).toBeLessThanOrEqual(35000);
  });
});
