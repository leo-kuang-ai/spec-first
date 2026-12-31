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

  test('SKILL.md stays within the tightened 5,533-byte entry budget', () => {
    const byteLength = Buffer.byteLength(skillMd, 'utf8');
    expect(byteLength).toBeLessThanOrEqual(5533);
  });

  test('SKILL.md routes Phase 1 analysis/closure and execution protocols in one hop', () => {
    expect(skillMd).toContain('references/phase1-analysis-and-closure.md');
    expect(skillMd).toContain('references/execution-protocols.md');
  });

  test('split reference files exist on disk', () => {
    expect(fs.existsSync(phase1RefPath)).toBe(true);
    expect(fs.existsSync(protocolsRefPath)).toBe(true);

  });

  test('prd-readiness-lens.md stays within the tightened 9,500-byte ceiling', () => {
    const lensBytes = Buffer.byteLength(fs.readFileSync(readinessLensPath, 'utf8'), 'utf8');
    expect(lensBytes).toBeLessThanOrEqual(9500);
  });

  test('locks Wave 2b defect fixes: zero local path leaks, supported-host mirrors, Cursor arg mirror, SKILL_DIR script paths, and stop-point separation', () => {
    const body = skillMd.replace(/^---[\s\S]*?---/, '');
    const descMatch = skillMd.match(/^description:\s*"([^"]+)"/m);
    const protocols = fs.readFileSync(protocolsRefPath, 'utf8');
    const phase1 = fs.readFileSync(phase1RefPath, 'utf8');
    const grill = fs.readFileSync(path.join(skillDir, 'references/grill-with-docs-integration.md'), 'utf8');
    const outputTemplate = fs.readFileSync(path.join(skillDir, 'references/prd-output-template.md'), 'utf8');
    const readiness = fs.readFileSync(readinessLensPath, 'utf8');
    const cliTemplate = fs.readFileSync(path.join(skillDir, 'assets/templates/50-cli-devtool.md'), 'utf8');

    expect(descMatch).not.toBeNull();
    expect(descMatch[1].length).toBeLessThanOrEqual(280);
    expect(body).toContain('[<requirement-description> | <existing-requirements-path>]');
    expect(body).toContain('exit without naming a dedicated workflow');
    expect(grill).not.toContain('/Users/');

    for (const mirror of ['.claude/', '.codex/', '.agents/skills/', '.agents/spec-first/agy/', '.cursor/', '.kiro/', '.qoder/', '.opencode/', '.zcode/', '.pi/', '.dsh/']) {
      expect(protocols).toContain(mirror);
      expect(grill).toContain(mirror);
    }
    expect(skillMd).toContain('OpenCode');
    expect(skillMd).toContain('AGY');
    expect(skillMd).toMatch(/^Codex degraded enforcement boundary:/m);
    expect(cliTemplate).toContain('Google Antigravity CLI');
    expect(outputTemplate).not.toContain('skills/spec-prd/scripts/');
    expect(readiness).not.toContain('skills/spec-prd/scripts/');
    expect(outputTemplate).toContain('SKILL_DIR');
    expect(readiness).toContain('SKILL_DIR');
    expect(phase1).toContain('Canonical stop point (`SKILL.md`: `leaf`/`closed`, `source-resolved`, `owner-capped`, `how-pushdown`/`route-out`)');
  });
});
