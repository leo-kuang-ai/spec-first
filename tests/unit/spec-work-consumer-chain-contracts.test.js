'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

describe('spec-work review consumer chain contracts', () => {
  const tracker = read('skills/spec-work/references/tracker-defer.md');
  const lfgTracker = read('skills/spec-lfg/references/tracker-defer.md');

  test('keeps package-local tracker-defer copies byte-identical', () => {
    expect(tracker).toBe(read('skills/_shared/references/tracker-defer.md'));
    expect(lfgTracker).toBe(tracker);
  });
});
