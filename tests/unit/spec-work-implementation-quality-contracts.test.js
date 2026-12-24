'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

test('test discovery reverse-looks-up contract suites by asserted target', () => {
  const feedback = read('skills/spec-work/references/feedback-and-tests.md');
  const shipping = read('skills/spec-work/references/shipping-workflow.md');
  expect(feedback).toContain('Reverse-lookup by assertion target');
  expect(feedback).toContain('governance, byte-budget, ordering, and projection contracts typically do not import the target files');
  expect(feedback).toContain('test suites that match are included in the current check selection');
  expect(shipping).toContain('reverse-tracing touched paths in the test directory');
  expect(shipping).toContain('release governance suite');
  expect(shipping).toContain('test:release:governance');
});
