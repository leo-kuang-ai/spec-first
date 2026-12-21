'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skill = fs.readFileSync(path.join(repoRoot, 'skills/spec-worktree/SKILL.md'), 'utf8');

describe('spec-worktree entry slimming', () => {
  test('SKILL.md stays within the tightened 14,897-byte ceiling', () => {
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(14897);
  });

  test('detection and refusal contracts survive the explanation dedupe', () => {
    for (const token of [
      'spec-worktree-detect.v1',
      'already_checked_out branch=<name> path=<path>',
      'Never force a duplicate branch checkout',
      'do not fall back to raw `git worktree add`',
      'state=unknown',
      'output-contract-failed',
    ]) {
      expect(skill).toContain(token);
    }
  });

  test('all command examples keep the bash -c wrapper and CLAUDE_SKILL_DIR resolution', () => {
    expect(skill).toContain('exec bash ...worktree-manager.sh');
    expect(skill).toContain('`${CLAUDE_SKILL_DIR}` resolves to the skill runtime directory on Claude Code');
    const wrapperCount = (skill.match(/exec bash "\$CLAUDE_SKILL_DIR\/scripts\/worktree-manager\.sh"/g) || []).length;
    expect(wrapperCount).toBeGreaterThanOrEqual(8);
  });
});
