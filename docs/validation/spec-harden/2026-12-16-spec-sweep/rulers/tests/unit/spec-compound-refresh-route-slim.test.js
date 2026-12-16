'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skill = fs.readFileSync(path.join(repoRoot, 'skills/spec-compound-refresh/SKILL.md'), 'utf8');
const route = require(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'))
  .routes['spec-compound-refresh']['default-entry'];

describe('spec-compound-refresh entry slimming', () => {
  test('SKILL.md stays within the tightened 14,920-byte ceiling', () => {
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(14920);
    expect(route.max_bytes).toBe(14920);
  });

  test('core maintenance gates survive prose dedupe', () => {
    for (const token of [
      'Keep/Update/Consolidate/Replace/Delete/Stale',
      'Deletion requires the complete evidence gate',
      "Delete, don't archive",
      'worker_dispatch_authorization',
      'commit_authorization: authorized | missing',
      'landing_authorization: authorized | missing',
      'A candidate is never an Applied result',
    ]) {
      expect(skill).toContain(token);
    }
  });

  test('refresh order rationale stays explicit and references stay reachable', () => {
    expect(skill).toContain('Learning docs are the primary evidence and pattern docs derive from them');
    for (const ref of ['modes.md', 'worth-audit.md', 'scope.md', 'investigate.md', 'classify.md', 'per-action-flows.md', 'publication.md', 'concepts-vocabulary.md', 'vocabulary-refresh.md', 'discoverability.md', 'report.md', 'commit.md']) {
      expect(skill).toContain(`references/${ref}`);
    }
  });
});
