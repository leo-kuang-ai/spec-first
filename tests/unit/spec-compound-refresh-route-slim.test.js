'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-compound');
const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
const route = require(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'))
  .routes['spec-compound']['default-capture'];

describe('spec-compound mode:refresh consolidation', () => {
  test('SKILL.md stays within consolidated ceiling and preserves mode:refresh route', () => {
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(4629);
    expect(route.max_bytes).toBeLessThanOrEqual(30534);
  });

  test('core maintenance gates survive consolidation into spec-compound mode:refresh', () => {
    for (const token of [
      'Keep/Update/Consolidate/Replace/Delete/Stale',
      'Deletion requires the complete evidence gate',
      "Delete, don't archive",
      'commit_authorization: authorized | missing',
      'landing_authorization: authorized | missing',
      'A candidate is never an Applied result',
    ]) {
      expect(skill).toContain(token);
    }
    expect(fs.readFileSync(path.join(skillDir, 'references/refresh-modes.md'), 'utf8'))
      .toContain('CONCEPTS.md');
    expect(fs.readFileSync(path.join(skillDir, 'references/refresh-investigate.md'), 'utf8'))
      .toContain('worker_dispatch_authorization');
  });

  test('refresh references stay reachable inside spec-compound', () => {
    for (const ref of [
      'refresh-modes.md',
      'refresh-worth-audit.md',
      'refresh-scope.md',
      'refresh-investigate.md',
      'refresh-classify.md',
      'refresh-per-action-flows.md',
      'refresh-publication.md',
      'concepts-vocabulary.md',
      'refresh-vocabulary.md',
      'refresh-discoverability.md',
      'refresh-report.md',
      'refresh-commit.md',
    ]) {
      expect(skill).toContain(`references/${ref}`);
      expect(fs.existsSync(path.join(skillDir, 'references', ref))).toBe(true);
    }
  });
});
