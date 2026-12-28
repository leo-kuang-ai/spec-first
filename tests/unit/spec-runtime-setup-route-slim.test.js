'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skill = fs.readFileSync(path.join(repoRoot, 'skills/spec-runtime-setup/SKILL.md'), 'utf8');
const budget = require(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'));

describe('spec-runtime-setup entry slimming', () => {
  test('SKILL.md stays within the tightened 7,565-byte ceiling', () => {
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(7565);
    expect(budget.skills['spec-runtime-setup'].skill_md_max_bytes).toBe(7565);
    expect(budget.routes['spec-runtime-setup']['default-entry'].max_bytes).toBe(7565);
  });

  test('all six references remain one-hop routed', () => {
    for (const ref of [
      'references/project-config.md',
      'references/provider-readiness.md',
      'references/supported-mcp-tools.md',
      'references/provider-and-host-modes.md',
      'references/workspace-graph-multi-repo.md',
      'references/output-and-boundaries.md',
    ]) {
      expect(skill).toContain(ref);
    }
  });

  test('authorization, host authority, and local config invariants survive dedupe', () => {
    for (const token of [
      'Read-only requests do not grant `--verify-only`',
      'Skill loaded does not equal user request to install',
      'MCP_SETUP_HOST=claude|codex|cursor|kiro|opencode|qoder|zcode|pi|agy',
      'Never append or run `--refresh` solely because the status is unknown',
      'Missing local config is not a blocker',
      'spec-plan=md',
      'spec-brainstorm=md',
      'spec-ideate=html',
      'each consumer decides pipeline override independently',
      'generated runtime, not a second source',
    ]) {
      expect(skill).toContain(token);
    }
  });
});
