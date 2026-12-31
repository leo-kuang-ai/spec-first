'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-runtime-setup');
const skillMdPath = path.join(skillDir, 'SKILL.md');
const workspaceRefPath = path.join(skillDir, 'references/workspace-graph-multi-repo.md');
const modesRefPath = path.join(skillDir, 'references/provider-and-host-modes.md');
const outputRefPath = path.join(skillDir, 'references/output-and-boundaries.md');
const supportedMcpPath = path.join(skillDir, 'references/supported-mcp-tools.md');

describe('spec-runtime-setup entry slimming and one-hop reference routing', () => {
  const skillMd = fs.readFileSync(skillMdPath, 'utf8');

  test('SKILL.md stays within the 36,000-byte single-read ceiling', () => {
    const byteLength = Buffer.byteLength(skillMd, 'utf8');
    expect(byteLength).toBeLessThanOrEqual(36000);
  });

  test('SKILL.md routes all six reference files in one hop', () => {
    for (const ref of [
      'references/project-config.md',
      'references/provider-readiness.md',
      'references/supported-mcp-tools.md',
      'references/provider-and-host-modes.md',
      'references/workspace-graph-multi-repo.md',
      'references/output-and-boundaries.md',
    ]) {
      expect(skillMd).toContain(ref);
    }

  });

  test('split reference files exist on disk', () => {
    for (const filePath of [workspaceRefPath, modesRefPath, outputRefPath]) {
      expect(fs.existsSync(filePath)).toBe(true);
    }

  });

  test('existing supported-mcp-tools.md is not bloated by entry slimming', () => {
    const bytes = Buffer.byteLength(fs.readFileSync(supportedMcpPath, 'utf8'), 'utf8');
    expect(bytes).toBeLessThanOrEqual(21000);
  });
});
