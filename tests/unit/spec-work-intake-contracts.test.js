'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

describe('spec-work task-pack intake contracts', () => {
  const evals = JSON.parse(read('skills/spec-work/evals/examples.json'));

  test('source-only evals cover valid, stale, review-blocked, and non-trigger paths', () => {
    expect(evals.schema_version).toBe('spec-first.spec-work.examples/v1');
    const ids = evals.cases.map((entry) => entry.id);
    expect(ids).toEqual(expect.arrayContaining([
      'valid-task-pack-intake',
      'stale-task-pack-rejected',
      'metadata-only-source-plan-drift',
      'required-review-p1-block',
      'direct-plan-does-not-trigger-task-pack-intake',
    ]));
  });
});
